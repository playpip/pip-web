-- The Pip Rating: remember which hands were counted (docs/rating.md → "Timing").
--
-- `rating_state.last_hand_at` alone meant a hand that finished before the
-- newest one counted was taken as counted, so a second device's unsent hands,
-- or a guest's backlog brought to an account that had played since, were
-- silently left out. The function now keeps the finish times of the last 500
-- hands it counted (`counted`), and the time at or before which everything is
-- taken as counted (`counted_from`).
--
-- `counted_from` is null on a row from before this: the function reads that as
-- `last_hand_at`, which is exactly the old rule, so nothing counts twice.

alter table public.rating_state
  add column if not exists counted jsonb not null default '[]'::jsonb,
  add column if not exists counted_from bigint;
