-- The Pip Rating's third scale (docs/rating.md → "The scale, v3").
--
-- The scale got steeper again so the numbers read like a chess rating: each
-- halving of what you give away is now 600 points, not 350, still around
-- 1000 at 2.5% of the stake. The experience caps moved with the bands (under
-- 1500 until 300 decisions, under 2000 until 1,000, under 2500 until 2,500).
-- The play behind every rating, `rating_state.core`, is unchanged, so each
-- board number is worked out again from it here, by the same rule as
-- `ratingOf` in supabase/functions/_shared/rating.ts.
--
-- The peak and this week's start were numbers on the old scale, so both start
-- again from the new rating. Deploy `submit-rating` first: an old function
-- would put the next submission back on the old scale.

with rescaled as (
  select
    s.user_id,
    least(
      case
        when (s.core ->> 'decisions')::numeric < 300 then 1499
        when (s.core ->> 'decisions')::numeric < 1000 then 1999
        when (s.core ->> 'decisions')::numeric < 2500 then 2499
        else 3000
      end,
      case
        when (s.core ->> 'sum')::numeric <= 0 then 3000
        else greatest(
          100,
          least(
            3000,
            round(
              1000 - 600 * log(
                2::numeric,
                ((s.core ->> 'sum')::numeric / (s.core ->> 'weight')::numeric) / 0.025
              )
            )
          )
        )
      end
    )::integer as rating
  from public.rating_state s
  where (s.core ->> 'weight')::numeric > 0
)
update public.ratings r
set
  rating = rescaled.rating,
  peak = rescaled.rating,
  week_start_rating = rescaled.rating,
  updated_at = now()
from rescaled
where rescaled.user_id = r.user_id;
