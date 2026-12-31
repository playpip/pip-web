-- Giving somebody a membership from the admin panel (/game/admin → Players →
-- an account; docs/admin.md → Giving a membership). Team Pip only.
--
-- Until now a gift was a `memberships` row written by hand in the SQL editor:
-- `source = 'stripe'` with no Stripe customer, the shape
-- 20261219120000_admin_members_paying.sql reads as "granted" and leaves out of
-- every member figure. These write that same shape:
--
--   admin_grant_membership(user, length, note)  a month, a year or for life
--   admin_end_grant(user, note)                 end one that was given
--
-- `memberships.granted` gives the shape a name, so the site can say a
-- membership was a gift and not send its holder to a Stripe portal they do not
-- have. It is generated from the two columns, so no writer has to know of it
-- and a paid webhook write clears it by itself.
--
-- **Nothing here touches a membership somebody is paying for**, or one whose
-- payment failed and is being retried: both are refused. Giving on top would
-- not stop the charge.
--
-- **A timed gift ends by its date.** No webhook will come to change its status,
-- so it is written with `cancel_at_period_end`, and every reader takes a
-- cancelled row past its date as over (src/lib/membership/entitlement.ts, the
-- `checkout` and `send-emails` functions). Deploy those functions with this.
--
-- Still no write policy on the table: these are definer functions, each behind
-- the `is_team()` check, held to it by tests/rlsPolicy.test.ts.

alter table public.memberships
  add column if not exists granted boolean
  generated always as (source = 'stripe' and stripe_customer_id is null) stored;

-- Give a membership. On top of one already given, a month or a year is added
-- to its end.
create or replace function public.admin_grant_membership(p_user uuid, p_length text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.memberships;
  life boolean := coalesce(p_length = 'life', false);
  starts timestamptz := now();
  ends timestamptz;
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  if p_length is null or p_length not in ('month', 'year', 'life') then
    raise exception 'length';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'not-found';
  end if;

  select * into m from public.memberships where user_id = p_user for update;
  if m.user_id is not null and not m.granted then
    if m.status in ('active', 'trialing') then
      raise exception 'paying';
    elsif m.status in ('past_due', 'unpaid', 'incomplete', 'paused') then
      raise exception 'payment-pending';
    end if;
  end if;
  if m.granted and m.status = 'active' then
    if m.lifetime then
      raise exception 'for-life';
    end if;
    starts := greatest(now(), coalesce(m.current_period_end, now()));
  end if;
  -- For life carries the date the Stripe webhook gives one (LIFETIME_UNTIL).
  ends := case p_length
    when 'month' then starts + interval '1 month'
    when 'year' then starts + interval '1 year'
    else '2099-12-31T23:59:59Z'::timestamptz
  end;

  -- An ended paid membership is written over. Why they joined and left stays.
  insert into public.memberships as t (
    user_id, source, status, lifetime, current_period_end, cancel_at_period_end
  )
  values (p_user, 'stripe', 'active', life, ends, not life)
  on conflict (user_id) do update set
    source = excluded.source,
    status = excluded.status,
    lifetime = excluded.lifetime,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    stripe_customer_id = null,
    stripe_subscription_id = null,
    price_id = null,
    updated_at = now()
  -- A purchase that landed since the check above wins.
  where t.granted or t.status not in
    ('active', 'trialing', 'past_due', 'unpaid', 'incomplete', 'paused');
  if not found then
    raise exception 'paying';
  end if;

  insert into public.admin_actions (actor, target, action, note)
  values ((select auth.uid()), p_user, 'grant-' || p_length,
    nullif(left(trim(coalesce(p_note, '')), 500), ''));
end;
$$;

-- End a membership that was given, now. Never one that is paid for.
create or replace function public.admin_end_grant(p_user uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  update public.memberships
  set status = 'canceled', lifetime = false, cancel_at_period_end = false,
    current_period_end = least(current_period_end, now()), updated_at = now()
  where user_id = p_user and granted and status in ('active', 'trialing');
  if not found then
    raise exception 'not-granted';
  end if;
  insert into public.admin_actions (actor, target, action, note)
  values ((select auth.uid()), p_user, 'end-grant',
    nullif(left(trim(coalesce(p_note, '')), 500), ''));
end;
$$;

-- Lifetime memberships sold, for the CMO's export: one given for life is not a
-- sale. Otherwise as 20261122090000_lifetime_count.sql has it.
create or replace function public.lifetime_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from public.memberships where lifetime and status = 'active' and not granted;
$$;

-- One account, whole. 20261216120000_admin_moderation.sql's body with one line
-- added, `granted` on the membership; a function cannot be patched in place.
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
        'granted', m.granted,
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
do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_player(uuid)',
    'admin_grant_membership(uuid, text, text)',
    'admin_end_grant(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;
