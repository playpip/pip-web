-- The admin page counted every live `memberships` row as a member, including
-- rows written by hand for the team: `source = 'stripe'` with no Stripe
-- customer, so nobody is paying for them. That put "Members" above what Stripe
-- and the stores are actually billing, and the two could not be reconciled
-- from the page.
--
-- A membership bought on the web always carries its Stripe customer (the
-- webhook writes it for a subscription and for lifetime alike), and a store
-- purchase has `source` set to its store. So a 'stripe' row with no customer
-- is a grant, and only that.
--
-- This replaces `admin_metrics` whole, because a function cannot be patched in
-- place. It is `20261207180000_admin.sql`'s body with three changes: grants are
-- left out of the accounts funnel's `member` step, left out of every member
-- figure, and counted on their own as `members.granted`.

create or replace function public.admin_metrics(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d integer := least(greatest(coalesce(p_days, 30), 7), 365);
  today date := (now() at time zone 'utc')::date;
  since date;
  prior date;
  j_accounts jsonb;
  j_retention jsonb;
  j_members jsonb;
  j_play jsonb;
  j_rating jsonb;
  j_social jsonb;
  j_email jsonb;
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  since := today - (d - 1);
  prior := since - d;

  -- Accounts: totals, who is active, sign-ups by day, how they signed up, and
  -- how far into Pip an account gets.
  with seen as (select * from public.admin_last_seen()),
  days as (select generate_series(since, today, interval '1 day')::date as day),
  signups as (
    select (created_at at time zone 'utc')::date as day, count(*) as n
    from auth.users group by 1
  ),
  live as (
    select user_id from public.memberships
    where status in ('active', 'trialing') and (lifetime or current_period_end > now())
      and not (source = 'stripe' and stripe_customer_id is null)
  )
  select jsonb_build_object(
    'total', (select count(*) from seen),
    'new', (select count(*) from seen where (created_at at time zone 'utc')::date >= since),
    'newPrior', (select count(*) from seen
      where (created_at at time zone 'utc')::date >= prior
        and (created_at at time zone 'utc')::date < since),
    'active1', (select count(*) from seen where last_seen >= now() - interval '1 day'),
    'active7', (select count(*) from seen where last_seen >= now() - interval '7 days'),
    'active30', (select count(*) from seen where last_seen >= now() - interval '30 days'),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', dd.day,
        'new', coalesce(s.n, 0),
        'total', (select coalesce(sum(s2.n), 0) from signups s2 where s2.day <= dd.day)
      ) order by dd.day), '[]'::jsonb)
      from days dd left join signups s on s.day = dd.day
    ),
    'providers', (
      select coalesce(jsonb_agg(jsonb_build_object('provider', provider, 'n', n, 'new', fresh)
        order by n desc), '[]'::jsonb)
      from (
        select coalesce(raw_app_meta_data ->> 'provider', 'email') as provider,
          count(*) as n,
          count(*) filter (where (created_at at time zone 'utc')::date >= since) as fresh
        from auth.users group by 1
      ) x
    ),
    'funnel', jsonb_build_object(
      'accounts', (select count(*) from seen),
      'synced', (select count(*) from public.profiles),
      'handle', (select count(*) from public.player_profiles),
      'played', (select count(distinct user_id) from public.games),
      'rated', (select count(*) from public.ratings),
      'friend', (
        select count(*) from (
          select user_a as u from public.friendships where status = 'friends'
          union
          select user_b from public.friendships where status = 'friends'
        ) f
      ),
      'member', (select count(*) from live)
    )
  ) into j_accounts;

  -- Retention, by the week an account was made: how many were seen again a day,
  -- a week and thirty days later. Each count has its own base, because a cohort
  -- too young to have had its thirtieth day cannot have come back on it.
  with seen as (select * from public.admin_last_seen()),
  cohorts as (
    select date_trunc('week', created_at at time zone 'utc')::date as week,
      count(*) as size,
      count(*) filter (where created_at <= now() - interval '1 day') as base1,
      count(*) filter (where created_at <= now() - interval '1 day'
        and last_seen >= created_at + interval '1 day') as back1,
      count(*) filter (where created_at <= now() - interval '7 days') as base7,
      count(*) filter (where created_at <= now() - interval '7 days'
        and last_seen >= created_at + interval '7 days') as back7,
      count(*) filter (where created_at <= now() - interval '30 days') as base30,
      count(*) filter (where created_at <= now() - interval '30 days'
        and last_seen >= created_at + interval '30 days') as back30
    from seen group by 1
  )
  select jsonb_build_object(
    'all', (select jsonb_build_object(
      'size', coalesce(sum(size), 0),
      'base1', coalesce(sum(base1), 0), 'back1', coalesce(sum(back1), 0),
      'base7', coalesce(sum(base7), 0), 'back7', coalesce(sum(back7), 0),
      'base30', coalesce(sum(base30), 0), 'back30', coalesce(sum(back30), 0)
    ) from cohorts),
    'weeks', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.week desc), '[]'::jsonb)
      from (select * from cohorts order by week desc limit 12) c
    )
  ) into j_retention;

  -- Members, as the rows stand now. The table keeps no history, so when each
  -- joined comes from Stripe, in the Edge Function.
  -- A row written by hand has no Stripe customer behind it (see the header):
  -- it is counted once, as `granted`, and is in none of the other figures.
  with every as (
    select *,
      status in ('active', 'trialing') and (lifetime or current_period_end > now()) as is_live,
      source = 'stripe' and stripe_customer_id is null as is_granted
    from public.memberships
  ),
  m as (select * from every where not is_granted)
  select jsonb_build_object(
    'live', (select count(*) from m where is_live),
    'granted', (select count(*) from every where is_live and is_granted),
    'lifetime', (select count(*) from m where is_live and lifetime),
    'cancelling', (select count(*) from m where is_live and not lifetime and cancel_at_period_end),
    'pastDue', (select count(*) from m where status in ('past_due', 'unpaid')),
    'lapsed', (select count(*) from m where not is_live),
    'changed', (select count(*) from m where (updated_at at time zone 'utc')::date >= since),
    'plans', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'source', source, 'lifetime', lifetime, 'priceId', price_id, 'n', n) order by n desc),
        '[]'::jsonb)
      from (
        select source, lifetime, price_id, count(*) as n
        from m where is_live group by 1, 2, 3
      ) x
    )
  ) into j_members;

  -- Play: games kept on accounts (from 2026-11-27), by day and kind.
  with days as (select generate_series(since, today, interval '1 day')::date as day),
  g as (
    select (started_at at time zone 'utc')::date as day, kind, user_id, hands
    from public.games
    where started_at >= prior::timestamp at time zone 'utc'
  ),
  by_day as (
    select day,
      count(*) as games,
      coalesce(sum(hands), 0) as hands,
      count(distinct user_id) as players,
      count(*) filter (where kind = 'cash') as cash,
      count(*) filter (where kind = 'tournament') as tournament,
      count(*) filter (where kind = 'private') as private,
      count(*) filter (where kind = 'open') as open,
      count(*) filter (where kind = 'slow') as slow
    from g group by day
  )
  select jsonb_build_object(
    'first', (select min(started_at) from public.games),
    'games', (select count(*) from g where day >= since),
    'gamesPrior', (select count(*) from g where day < since),
    'hands', (select coalesce(sum(hands), 0) from g where day >= since),
    'handsPrior', (select coalesce(sum(hands), 0) from g where day < since),
    'players', (select count(distinct user_id) from g where day >= since),
    'playersPrior', (select count(distinct user_id) from g where day < since),
    'multiplayerPlayers', (select count(distinct user_id) from g
      where day >= since and kind in ('private', 'open', 'slow')),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', dd.day,
        'games', coalesce(b.games, 0),
        'hands', coalesce(b.hands, 0),
        'players', coalesce(b.players, 0),
        'cash', coalesce(b.cash, 0),
        'tournament', coalesce(b.tournament, 0),
        'private', coalesce(b.private, 0),
        'open', coalesce(b.open, 0),
        'slow', coalesce(b.slow, 0)
      ) order by dd.day), '[]'::jsonb)
      from days dd left join by_day b on b.day = dd.day
    )
  ) into j_play;

  select jsonb_build_object(
    'rated', count(*),
    'hidden', count(*) filter (where hidden),
    'flagged', count(*) filter (where flagged),
    'median', percentile_cont(0.5) within group (order by r.rating),
    'top', max(r.rating),
    'active', count(*) filter (where (updated_at at time zone 'utc')::date >= since),
    'buckets', (
      select coalesce(jsonb_agg(jsonb_build_object('from', lo, 'n', n) order by lo), '[]'::jsonb)
      from (
        select (r2.rating / 200) * 200 as lo, count(*) as n
        from public.ratings r2 where not r2.flagged group by 1
      ) x
    )
  ) from public.ratings r into j_rating;

  select jsonb_build_object(
    'friendships', (select count(*) from public.friendships where status = 'friends'),
    'pending', (select count(*) from public.friendships where status = 'pending'),
    'newFriendships', (select count(*) from public.friendships
      where status = 'friends' and (accepted_at at time zone 'utc')::date >= since),
    'blocks', (select count(*) from public.player_blocks),
    'flaggedProfiles', (select count(*) from public.player_profiles where flagged),
    'notifications', (
      select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb)
      from (
        select kind, count(*) as n from public.notifications
        where (created_at at time zone 'utc')::date >= since group by 1
      ) x
    ),
    'openReports', (select count(*) from public.player_reports where not resolved),
    'reports', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
      from (
        select r.id, r.created_at as at, r.reason, r.note, r.room_code as room,
          a.handle as reporter, b.handle as reported
        from public.player_reports r
        left join public.player_profiles a on a.user_id = r.reporter
        left join public.player_profiles b on b.user_id = r.reported
        where not r.resolved
        order by r.created_at desc limit 20
      ) x
    )
  ) into j_social;

  select jsonb_build_object(
    'digest', count(*) filter (where weekly_digest),
    'reminder', count(*) filter (where daily_reminder),
    'sentWelcome', count(*) filter (where last_sent_welcome >= now() - interval '7 days'),
    'sentReminder', count(*) filter (where last_sent_reminder >= now() - interval '7 days'),
    'sentDigest', count(*) filter (where last_sent_digest >= now() - interval '7 days'),
    'pushWaiting', (select count(*) from public.push_outbox)
  ) from public.email_prefs into j_email;

  return jsonb_build_object(
    'days', d,
    'since', since,
    'at', now(),
    'accounts', j_accounts,
    'retention', j_retention,
    'members', j_members,
    'play', j_play,
    'rating', j_rating,
    'social', j_social,
    'email', j_email
  );
end;
$$;

revoke all on function public.admin_metrics(integer) from public, anon;
grant execute on function public.admin_metrics(integer) to authenticated;
