// The Pip Rating on the device (docs/rating.md).
//
// The arithmetic is `./maths`, copied exactly into the
// `submit-rating` Edge Function so the number on the device and the number on
// the board come from one rule. This file is the bridge from Pip's existing
// pricing to that rule: which decisions count, what each one cost, and which
// kind it was.

import type { GradedDecision } from '@/lib/review/grade'
import { decisionLoss, decisionStake, type RatingKind } from './maths'

export * from './maths'

/**
 * What one priced call or fold cost the rating, in big blinds.
 *
 * The chips it gave up against the other choice, from the same pricing the
 * read and the report use, and nothing for a decision that was right. A spot
 * inside the noise floor (`close`) costs nothing either: the estimate cannot
 * say which way it went, so it does not get to say what it cost.
 */
export function ratedLoss(d: Pick<GradedDecision, 'grade' | 'bb'>): number {
  if (d.grade === 'close') return 0
  return decisionLoss(-d.bb)
}

/** "flop-call", "river-fold": which of the eight kinds this decision was. */
export function ratingKindOf(d: Pick<GradedDecision, 'street' | 'folded'>): RatingKind {
  return `${d.street}-${d.folded ? 'fold' : 'call'}`
}

/**
 * What one decision weighs: the big blinds in the pot it was made in, price
 * included, held to the cap. The server refuses a stake past the cap, and one
 * refused decision refuses every hand sent with it.
 */
export function ratedStake(d: Pick<GradedDecision, 'pot' | 'toCall'>, bigBlind: number): number {
  return bigBlind > 0 ? decisionStake((d.pot + d.toCall) / bigBlind) : 0
}

/**
 * The band a rating sits in, named plainly. Not venue names: the calibration
 * (docs/rating.md) found the ladder's regulars do not rate in ladder order, so
 * "plays like the Penthouse" would be a claim the numbers do not back.
 *
 * This is a player's one rank, everywhere Pip shows one (Will, 2026-12-23). The
 * Roll used to have titles of its own; what is left of them is four award chips.
 */
export const RATING_BANDS = [
  { name: 'Novice', min: 0 },
  { name: 'Steady', min: 600 },
  { name: 'Solid', min: 1000 },
  { name: 'Strong', min: 1500 },
  { name: 'Expert', min: 2000 },
  { name: 'Master', min: 2500 },
] as const

export type BandName = (typeof RATING_BANDS)[number]['name']

/** The band a rating is in, the next one up, and how far through this band it is. */
export function bandProgress(rating: number): {
  band: (typeof RATING_BANDS)[number]
  /** Undefined at the top band. */
  next: (typeof RATING_BANDS)[number] | undefined
  /** Points still to go to the next band; 0 at the top. */
  toNext: number
  /** 0 to 1 through this band; 1 at the top. */
  filled: number
} {
  let at = 0
  RATING_BANDS.forEach((b, i) => {
    if (rating >= b.min) at = i
  })
  const band = RATING_BANDS[at]
  const next = RATING_BANDS[at + 1]
  return {
    band,
    next,
    toNext: next ? next.min - rating : 0,
    filled: next ? (rating - band.min) / (next.min - band.min) : 1,
  }
}

export function bandFor(rating: number): string {
  let name: string = RATING_BANDS[0].name
  for (const band of RATING_BANDS) if (rating >= band.min) name = band.name
  return name
}
