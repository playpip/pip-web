-- Players in the admin panel (/game/admin → Players; docs/admin.md → Players).
-- Team Pip only.
--
-- Until now reports were read in the SQL editor and a flagged profile was
-- cleared by hand. This puts that on the page:
--
--   admin_reports(resolved)      the reports, open or dealt with
--   admin_find_players(query)    look an account up by handle, name, email or id
--   admin_player(user)           one account: who they are, how much they play,
--                                their reports and blocks both ways, and what
--                                the team has done about them
--   admin_resolve_report(id, y)  close a report, or open it again
--   admin_names()                accounts whose name, handle or bio the word
--                                filter refuses, wherever it is held
--   admin_act(user, action, note) flag or unflag an account, clear a bio, reset
--                                a handle, close every report about them,
--                                suspend or restore the account
--   admin_actions                the record of every one of those
--
-- **A flagged account is hidden, not banned** (Will, 2026-12-16). It is
-- `player_profiles.flagged`, the flag three reports already set, and it now
-- means one thing everywhere: off the leaderboard, out of search, no profile
-- page, nothing in anybody's inbox, its tables left off the open tables list,
-- and "Player" for a name at any table (rooms/src/rating.ts). The player can
-- still sign in and play. Two triggers below keep the leaderboard in step with
-- it, so the rule does not depend on who set the flag.
--
-- Why it is needed: the word filter (`pip_text_ok`) guards the name on a
-- profile, but the leaderboard and the tables take the name the device syncs,
-- which nothing checks. `admin_names()` finds those.
--
-- Treat this as security-sensitive, more so than `admin_metrics`: these take
-- another player's id and read or change that player's rows with the definer's
-- rights. The `is_team()` check at the top of each is the only thing between
-- them and any signed-in player, so every one starts with it, and
-- tests/rlsPolicy.test.ts holds them to that.
--
-- Suspending an account sets `auth.users.banned_until`, which is what Supabase
-- Auth reads: no new sign-in and no refreshed session, so a signed-in device
-- is out within the hour, when its token runs out. It also flags the account.
-- Restoring lifts the ban only; the account stays flagged until somebody
-- unflags it.

create table if not exists public.admin_actions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- Null for the service role, or once the team member's account is gone.
  actor uuid references auth.users on delete set null,
  -- Deleting an account takes what was written about it too.
  target uuid not null references auth.users on delete cascade,
  action text not null check (char_length(action) <= 40),
  note text check (note is null or char_length(note) <= 500)
);

create index if not exists admin_actions_by_target on public.admin_actions (target, id desc);

-- No policies: read and written only by the functions below.
alter table public.admin_actions enable row level security;

create index if not exists player_reports_by_reported on public.player_reports (reported);
create index if not exists player_reports_by_reporter on public.player_reports (reporter);
create index if not exists player_blocks_by_blocked on public.player_blocks (blocked);

-- --- the flag reaches the leaderboard --------------------------------------

-- A profile that becomes flagged takes its rating off the leaderboard.
create or replace function public.pip_flag_rating()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.flagged then
    update public.ratings set flagged = true where user_id = new.user_id and not flagged;
  end if;
  return new;
end;
$$;

drop trigger if exists flag_rating on public.player_profiles;
create trigger flag_rating
  after insert or update of flagged on public.player_profiles
  for each row execute function public.pip_flag_rating();

-- And a rating written for a flagged account stays off it: `submit-rating`
-- keeps a flag it finds, but a first rating has no row to find it on.
create or replace function public.pip_rating_flagged()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.flagged and exists (
    select 1 from public.player_profiles p where p.user_id = new.user_id and p.flagged
  ) then
    new.flagged := true;
  end if;
  return new;
end;
$$;

drop trigger if exists rating_flagged on public.ratings;
create trigger rating_flagged
  before insert or update on public.ratings
  for each row execute function public.pip_rating_flagged();

revoke all on function public.pip_flag_rating() from public, anon, authenticated;
revoke all on function public.pip_rating_flagged() from public, anon, authenticated;

-- Profiles flagged before today: their ratings follow now.
update public.ratings r set flagged = true
from public.player_profiles p
where p.user_id = r.user_id and p.flagged and not r.flagged;

-- --- reading ----------------------------------------------------------------

-- The reports, newest first: open ones, or the ones already dealt with.
create or replace function public.admin_reports(p_resolved boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
    from (
      select r.id, r.created_at as at, r.reason, r.note, r.room_code as room, r.resolved,
        r.reporter as "reporterId", a.handle as reporter,
        r.reported as "reportedId", b.handle as reported, b.display_name as "reportedName",
        coalesce(b.flagged, false) as flagged,
        (select count(*) from public.player_reports o
          where o.reported = r.reported and not o.resolved) as "openAgainst"
      from public.player_reports r
      left join public.player_profiles a on a.user_id = r.reporter
      left join public.player_profiles b on b.user_id = r.reported
      where r.resolved = coalesce(p_resolved, false)
      order by r.created_at desc
      limit 200
    ) x
  );
end;
$$;

-- Accounts matching a handle, a name or an email (any part of it), or one
-- account by its id. The name is looked for in all three places one is held:
-- the profile, the leaderboard row and the synced profile the tables use.
-- At most 25.
create or replace function public.admin_find_players(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := ltrim(lower(trim(coalesce(p_query, ''))), '@');
  is_id boolean;
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  if char_length(q) < 2 then
    return '[]'::jsonb;
  end if;
  is_id := q ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  return (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.exact desc, x.starts desc, x.created desc),
      '[]'::jsonb)
    from (
      select u.id, u.email, u.created_at as created,
        p.handle,
        coalesce(s.state ->> 'name', b.display_name, p.display_name) as name,
        coalesce(p.avatar, b.avatar) as avatar, p.ring,
        coalesce(p.flagged, false) as flagged,
        coalesce(u.banned_until > now(), false) as suspended,
        (select count(*) from public.player_reports r
          where r.reported = u.id and not r.resolved) as "openReports",
        coalesce(p.handle = q or lower(u.email) = q, false) as exact,
        coalesce(position(q in p.handle) = 1, false) as starts
      from auth.users u
      left join public.player_profiles p on p.user_id = u.id
      left join public.ratings b on b.user_id = u.id
      left join public.profiles s on s.user_id = u.id
      where case when is_id then u.id = q::uuid else
        position(q in coalesce(p.handle, '')) > 0
        or position(q in lower(coalesce(p.display_name, ''))) > 0
        or position(q in lower(coalesce(b.display_name, ''))) > 0
        or position(q in lower(coalesce(s.state ->> 'name', ''))) > 0
        or position(q in lower(coalesce(u.email, ''))) > 0
      end
      order by exact desc, starts desc, u.created_at desc
      limit 25
    ) x
  );
end;
$$;

-- Accounts saying something the word filter refuses, in any of the places a
-- name is held, or in a handle or bio that got in before the filter knew the
-- word. Unflagged ones first. `said` is the text that failed.
create or replace function public.admin_names()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.flagged, x.created desc), '[]'::jsonb)
    from (
      select u.id, u.email, u.created_at as created,
        p.handle,
        coalesce(s.state ->> 'name', b.display_name, p.display_name) as name,
        coalesce(p.avatar, b.avatar) as avatar, p.ring,
        coalesce(p.flagged, false) as flagged,
        coalesce(u.banned_until > now(), false) as suspended,
        (select count(*) from public.player_reports r
          where r.reported = u.id and not r.resolved) as "openReports",
        t.said
      from auth.users u
      left join public.player_profiles p on p.user_id = u.id
      left join public.ratings b on b.user_id = u.id
      left join public.profiles s on s.user_id = u.id
      cross join lateral (
        select v.said from (values
          (left(s.state ->> 'name', 80)), (b.display_name), (p.display_name), (p.handle), (p.bio)
        ) v (said)
        where v.said is not null and not public.pip_text_ok(v.said)
        limit 1
      ) t
      order by coalesce(p.flagged, false), u.created_at desc
      limit 200
    ) x
  );
end;
$$;

-- One account, whole. Null when there is no such account.
create or replace function public.admin_player(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  u auth.users;
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  select * into u from auth.users where id = p_user;
  if u.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'providers', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb),
    'created', u.created_at,
    'lastSignIn', u.last_sign_in_at,
    'lastSeen', (select s.last_seen from public.admin_last_seen() s where s.id = u.id),
    'suspended', coalesce(u.banned_until > now(), false),
    'team', exists (
      select 1 from public.player_badges where user_id = u.id and badge = 'team'
    ),
    'flagged', coalesce((select p.flagged from public.player_profiles p
      where p.user_id = u.id), false),
    -- The name the device syncs: what the leaderboard and the tables show.
    'syncedName', (select left(s.state ->> 'name', 80) from public.profiles s
      where s.user_id = u.id),
    'profile', (
      select jsonb_build_object(
        'handle', p.handle, 'name', p.display_name, 'avatar', p.avatar, 'ring', p.ring,
        'bio', p.bio, 'searchable', p.searchable,
        'badges', to_jsonb(public.pip_badges(p.user_id)))
      from public.player_profiles p where p.user_id = u.id
    ),
    'membership', (
      select jsonb_build_object(
        'status', m.status, 'source', m.source, 'lifetime', m.lifetime,
        'until', m.current_period_end, 'cancelling', m.cancel_at_period_end,
        'live', m.status in ('active', 'trialing')
          and (m.lifetime or m.current_period_end > now()))
      from public.memberships m where m.user_id = u.id
    ),
    'rating', (
      select jsonb_build_object(
        'name', r.display_name,
        'rating', r.rating, 'peak', r.peak, 'decisions', r.rated_decisions,
        'hiddenByPlayer', r.hidden, 'flagged', r.flagged, 'updated', r.updated_at,
        'rejected', coalesce((select rs.rejected from public.rating_state rs
          where rs.user_id = u.id), 0))
      from public.ratings r where r.user_id = u.id
    ),
    'play', (
      select jsonb_build_object(
        'games', count(*),
        'hands', coalesce(sum(g.hands), 0),
        'last', max(greatest(g.started_at, coalesce(g.ended_at, g.started_at))),
        'multiplayer', count(*) filter (where g.kind in ('private', 'open', 'slow')))
      from public.games g where g.user_id = u.id
    ),
    'social', jsonb_build_object(
      'friends', (select count(*) from public.friendships f
        where u.id in (f.user_a, f.user_b) and f.status = 'friends'),
      'reportsAgainst', (select count(*) from public.player_reports r where r.reported = u.id),
      'openAgainst', (select count(*) from public.player_reports r
        where r.reported = u.id and not r.resolved),
      'reporters', (select count(distinct r.reporter) from public.player_reports r
        where r.reported = u.id),
      'reportsMade', (select count(*) from public.player_reports r where r.reporter = u.id),
      'blockedBy', (select count(*) from public.player_blocks b where b.blocked = u.id),
      'blocks', (select count(*) from public.player_blocks b where b.blocker = u.id)
    ),
    'reportsAgainst', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
      from (
        select r.id, r.created_at as at, r.reason, r.note, r.room_code as room, r.resolved,
          r.reporter as "otherId", p.handle as other
        from public.player_reports r
        left join public.player_profiles p on p.user_id = r.reporter
        where r.reported = u.id
        order by r.created_at desc limit 50
      ) x
    ),
    'reportsMade', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
      from (
        select r.id, r.created_at as at, r.reason, r.note, r.room_code as room, r.resolved,
          r.reported as "otherId", p.handle as other
        from public.player_reports r
        left join public.player_profiles p on p.user_id = r.reported
        where r.reporter = u.id
        order by r.created_at desc limit 50
      ) x
    ),
    'blockedBy', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
      from (
        select b.blocker as id, p.handle, b.created_at as at
        from public.player_blocks b
        left join public.player_profiles p on p.user_id = b.blocker
        where b.blocked = u.id
        order by b.created_at desc limit 50
      ) x
    ),
    'blocks', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
      from (
        select b.blocked as id, p.handle, b.created_at as at
        from public.player_blocks b
        left join public.player_profiles p on p.user_id = b.blocked
        where b.blocker = u.id
        order by b.created_at desc limit 50
      ) x
    ),
    'log', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.id desc), '[]'::jsonb)
      from (
        select a.id, a.created_at as at, a.action, a.note, p.handle as by
        from public.admin_actions a
        left join public.player_profiles p on p.user_id = a.actor
        where a.target = u.id
        order by a.id desc limit 50
      ) x
    )
  );
end;
$$;

-- --- acting -----------------------------------------------------------------

-- Close one report, or open it again.
create or replace function public.admin_resolve_report(p_id bigint, p_resolved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  them uuid;
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  update public.player_reports set resolved = coalesce(p_resolved, true)
  where id = p_id and resolved <> coalesce(p_resolved, true)
  returning reported into them;
  if them is null then
    return;
  end if;
  insert into public.admin_actions (actor, target, action, note)
  values (
    (select auth.uid()), them,
    case when coalesce(p_resolved, true) then 'resolve-report' else 'reopen-report' end,
    'Report ' || p_id
  );
end;
$$;

-- Flag an account. One that has not opened the app since profiles began has no
-- profile to hold the flag, so it is given one, as `ensure_player_profile`
-- would, already flagged. The trigger above takes the rating with it.
create or replace function public.admin_flag(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_profiles (user_id, handle, display_name, flagged)
  values (p_user, public.pip_free_handle('player'), 'Player', true)
  on conflict (user_id) do update set flagged = true;
end;
$$;

revoke all on function public.admin_flag(uuid) from public, anon, authenticated;

-- One thing done about an account, and the record of it.
create or replace function public.admin_act(p_user uuid, p_action text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'not-found';
  end if;

  if p_action = 'flag' then
    perform public.admin_flag(p_user);
  elsif p_action = 'unflag' then
    -- Both, so a rating the cheat check took off the leaderboard comes back
    -- too. If the record still looks impossible, the next submit flags it again.
    update public.player_profiles set flagged = false where user_id = p_user;
    update public.ratings set flagged = false where user_id = p_user;
  elsif p_action = 'clear-bio' then
    update public.player_profiles set bio = '', updated_at = now() where user_id = p_user;
  elsif p_action = 'reset-handle' then
    update public.player_profiles
    set handle = public.pip_free_handle('player'), updated_at = now()
    where user_id = p_user;
  elsif p_action = 'resolve-reports' then
    update public.player_reports set resolved = true where reported = p_user and not resolved;
  elsif p_action = 'suspend' then
    -- Never a way to lock the team, or yourself, out of this page.
    if p_user = me or exists (
      select 1 from public.player_badges where user_id = p_user and badge = 'team'
    ) then
      raise exception 'team-member';
    end if;
    update auth.users set banned_until = now() + interval '100 years' where id = p_user;
    perform public.admin_flag(p_user);
  elsif p_action = 'restore' then
    update auth.users set banned_until = null where id = p_user;
  else
    raise exception 'action';
  end if;

  insert into public.admin_actions (actor, target, action, note)
  values (me, p_user, p_action, nullif(left(trim(coalesce(p_note, '')), 500), ''));
end;
$$;

-- --- who may call what ------------------------------------------------------

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_reports(boolean)',
    'admin_find_players(text)',
    'admin_names()',
    'admin_player(uuid)',
    'admin_resolve_report(bigint, boolean)',
    'admin_act(uuid, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;
