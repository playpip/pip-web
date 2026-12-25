// What a table's regulars rate on the Pip Rating (docs/rating.md → "Where the
// numbers come from"), for the Players tile on a table's page.
//
// Each entry is the share of the stake that table's own AI gave away, seated
// at its own table and rated as a player is (`pnpm rating-calibrate --venue
// <id> --hero regulars`, the middle of two 1,500-hand runs, seeds 1 and 2). A
// share and not a rating, so the number on the tile moves with the scale.
// Re-measured 24-25 Dec 2026, after limp grading and Pool Hall's new AI.
//
// **Only the tables that were measured**: the ladder and the Rail. A side
// table, a challenge, the Daily or a built table is not in here, and shows no
// number, until somebody has measured it: a heads-up table, a deeper stack and
// the Daily's AI each rate differently from the rung they borrow a profile from.

import { type Venue, venueById } from '@/config/venues'
import { ratingFromLoss } from './maths'

/** The share of the stake each table's regulars give away. */
export const TABLE_SHARES: Readonly<Record<string, number>> = {
  garage: 0.0406,
  pub: 0.0353,
  poolhall: 0.0255,
  cardroom: 0.0235,
  casino: 0.0202,
  riverboat: 0.0154,
  penthouse: 0.0114,
  montecarlo: 0.00745,
  vegas: 0.00605,
  mainevent: 0.00425,
  'ring-micro': 0.0458,
  'ring-small': 0.0396,
  'ring-low': 0.0367,
  'ring-club': 0.0275,
  'ring-mid': 0.017,
  'ring-big': 0.0134,
  // The top three rooms are six runs each, pooled (2026-12-23): at 100 big
  // blinds deep a few big pots move a single run by several hundred points.
  'ring-high': 0.0124,
  'ring-million': 0.0119,
  'ring-gold': 0.0081,
}

/** A run is good to about a hundred points, so the tile says the nearest 50. */
const ROUND_TO = 50

/**
 * The rating this table's regulars play at, to the nearest 50, or null where
 * it has not been measured or the rating does not count the table's hands.
 * The measurement was at the table's own size, so a table set to another
 * number of seats (`withSeats`) shows nothing either: heads-up rates apart.
 */
export function tableRating(venue: Venue): number | null {
  if (venue.unrated || venue.mystery || (venue.variant && venue.variant !== 'holdem')) return null
  const share = TABLE_SHARES[venue.id]
  if (share === undefined) return null
  if (venue.seats !== venueById(venue.id)?.seats) return null
  return Math.round(ratingFromLoss(share) / ROUND_TO) * ROUND_TO
}
