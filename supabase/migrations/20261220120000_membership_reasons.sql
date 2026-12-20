-- Why somebody joined, and why they left (Will, 2026-12-20).
--
-- Seven people had paid by 19 December and two of them cancelled inside nine
-- days. Nothing recorded what either had joined for or why they went, so there
-- was nothing to learn from it. Three columns, written by the webhook like the
-- rest of the row:
--
--   joined_for      the feature id the buyer tapped on the way to checkout
--                   (`?for=` on /membership), from the subscription's metadata.
--                   Null when they came by no locked feature.
--   cancel_reason   Stripe's own cancellation feedback, one of its fixed
--                   options (too_expensive, unused, ...). Asked once, on
--                   Stripe's cancel page, and skippable.
--   cancel_comment  what they typed there, if anything.
--
-- A membership bought in the App Store has none of the three: Apple tells
-- nobody why a subscription was cancelled. The client still cannot write this
-- table, and its select policy is unchanged.

alter table public.memberships
  add column if not exists joined_for text,
  add column if not exists cancel_reason text,
  add column if not exists cancel_comment text;
