-- A game's accuracy, on a scale with some room in it (Will, 2027-01-02: "every
-- game is super high accuracy"; docs/review.md, "Accuracy").
--
-- Only mistakes and blunders used to cost, and every right move counted the
-- same. Most moves are easy, so half of all games were over 93 and one in ten
-- was 100. Now everything given up costs, by its share of the pot, and an
-- obvious call or fold counts for less than a close one.
--
-- The same number as `accuracyOf` in src/lib/review/accuracy.ts. The sizes
-- (0.05, 20, 0.3, 0.15 and 5) are its `ACCURACY`, and tests/accuracy.test.ts
-- fails if the two differ.
--
-- Apply it with the release that changes the app: in between, the list and the
-- review's summary give a game two different numbers. It works every kept game
-- out again, so it takes a few minutes.

set statement_timeout = 0;

create or replace function public.game_accuracy(gid uuid)
returns smallint
language sql
stable
set search_path = ''
as $$
  with moves as (
    select
      (m.move->>'cost')::double precision as cost,
      -- The pot the move was made over in big blinds, the price of calling included.
      greatest(1, ((d.seen->>'pot')::double precision + (d.seen->>'toCall')::double precision)
        / (gh.hand->'record'->>'bigBlind')::double precision) as pot,
      -- How much the move says: a right call or fold counts for less the
      -- further its chance to win was from the price.
      case when m.move->>'kind' = 'price'
        and (m.move->>'cost')::double precision = 0
        and m.move->>'equity' ~ '^[01](\.\d+)?(e-\d{1,2})?$|^\d(\.\d+)?e-\d{1,2}$'
        and m.move->>'required' ~ '^[01](\.\d+)?(e-\d{1,2})?$|^\d(\.\d+)?e-\d{1,2}$'
        then greatest(0.15, 1 - abs((m.move->>'equity')::double precision
          - (m.move->>'required')::double precision) / 0.3)
        else 1 end as tells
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
    round(100 * sum(tells * sqrt(pot) * exp(-least(20, cost / pot / 0.05)))
      / sum(tells * sqrt(pot)))::smallint
  end
  from moves;
$$;

revoke all on function public.game_accuracy(uuid) from public, anon, authenticated;

update public.games set accuracy = public.game_accuracy(id) where accuracy is not null;

reset statement_timeout;
