-- A game's accuracy, for the list of your games (Will, 2026-12-24,
-- docs/review.md → "Accuracy"): how close your moves came to the best ones,
-- 0 to 100. Null when fewer than five could be judged.
--
-- The same number as `accuracyOf` in src/lib/review/accuracy.ts, from the same
-- stored hands, so the list need not fetch them. The sizes (0.1, 20 and 5) are
-- its `ACCURACY`, and tests/accuracy.test.ts fails if the two differ.
--
-- Safe before or after the app that reads it: the app asks again without the
-- column when it is not there.

alter table public.games add column if not exists accuracy smallint
  check (accuracy between 0 and 100);

-- Not `security definer`: only `games_put` calls it, which already is.
create or replace function public.game_accuracy(gid uuid)
returns smallint
language sql
stable
set search_path = ''
as $$
  with moves as (
    select
      m.move->>'verdict' as verdict,
      (m.move->>'cost')::double precision as cost,
      -- The pot the move was made over in big blinds, the price of calling included.
      greatest(1, ((d.seen->>'pot')::double precision + (d.seen->>'toCall')::double precision)
        / (gh.hand->'record'->>'bigBlind')::double precision) as pot
    from public.game_hands gh
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(gh.hand->'moves') = 'array' then gh.hand->'moves' else '[]'::jsonb end
    ) as m(move)
    cross join lateral (
      select case when m.move->>'eventIndex' ~ '^\d{1,4}$'
        then gh.hand->'record'->'events'->((m.move->>'eventIndex')::integer)->'decision' end as seen
    ) d
    where gh.game_id = gid
      -- A bet that needed folds: nobody can judge it.
      and not (m.move->>'kind' = 'bet' and m.move->>'verdict' = 'standard')
      -- Numbers of a sane size only: these come from the player's own device.
      and m.move->>'cost' ~ '^\d{1,15}(\.\d+)?(e-\d{1,2})?$'
      and d.seen->>'pot' ~ '^\d{1,15}(\.\d+)?$'
      and d.seen->>'toCall' ~ '^\d{1,15}(\.\d+)?$'
      and gh.hand->'record'->>'bigBlind' ~ '^[1-9]\d{0,14}$'
  )
  select case when count(*) >= 5 then
    round(100 * sum(sqrt(pot) * case when verdict in ('mistake', 'blunder')
      then exp(-least(20, cost / pot / 0.1)) else 1 end) / sum(sqrt(pot)))::smallint
  end
  from moves;
$$;

revoke all on function public.game_accuracy(uuid) from public, anon, authenticated;

-- As 20261127120000_games.sql, with the accuracy kept beside the net chips.
create or replace function public.games_put(u uuid, p_game jsonb, p_hands jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  gid uuid;
  h jsonb;
  kept integer;
begin
  if jsonb_typeof(p_hands) is distinct from 'array' or jsonb_array_length(p_hands) > 100 then
    raise exception 'bad-hands';
  end if;
  insert into public.games as g
    (user_id, key, kind, venue_id, title, accent, started_at, ended_at, outcome)
  values (
    u,
    p_game->>'key',
    p_game->>'kind',
    p_game->>'venueId',
    p_game->>'title',
    p_game->>'accent',
    to_timestamp((p_game->>'startedAt')::double precision / 1000),
    case when p_game ? 'endedAt' and p_game->>'endedAt' is not null
      then to_timestamp((p_game->>'endedAt')::double precision / 1000) end,
    case when jsonb_typeof(p_game->'outcome') = 'object' then p_game->'outcome' end
  )
  on conflict (user_id, key) do update set
    -- The first ending counts, as `endReviewSession` has it.
    ended_at = coalesce(g.ended_at, excluded.ended_at),
    outcome = coalesce(g.outcome, excluded.outcome),
    updated_at = now()
  returning id into gid;

  select count(*) into kept from public.game_hands where game_id = gid;
  for h in select * from jsonb_array_elements(p_hands) loop
    exit when kept >= 400;
    if jsonb_typeof(h->'record') = 'object' and jsonb_typeof(h->'decisions') = 'array'
      and (h->'record'->>'handNo') ~ '^\d{1,9}$' then
      insert into public.game_hands (game_id, hand_no, hand)
      values (gid, (h->'record'->>'handNo')::integer, h)
      on conflict do nothing;
      if found then kept := kept + 1; end if;
    end if;
  end loop;

  update public.games set
    hands = kept,
    net = coalesce((
      select sum(case when (gh.hand->'record'->>'heroDelta') ~ '^-?\d{1,15}$'
        then (gh.hand->'record'->>'heroDelta')::bigint else 0 end)
      from public.game_hands gh where gh.game_id = gid
    ), 0),
    accuracy = public.game_accuracy(gid)
  where id = gid;

  -- Keep the newest 300 games.
  delete from public.games
  where user_id = u and id in (
    select id from public.games where user_id = u order by started_at desc offset 300
  );
  return gid;
end;
$$;

revoke all on function public.games_put(uuid, jsonb, jsonb) from public, anon, authenticated;

-- The games already kept.
update public.games set accuracy = public.game_accuracy(id) where hands > 0;
