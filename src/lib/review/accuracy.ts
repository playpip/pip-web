/**
 * A game's accuracy: how close your moves came to the best ones, out of 100,
 * as on a chess site (Will, 2026-12-24).
 *
 * Read off the grades the review already stores (`./heroMove`), so it agrees
 * with the chips on the felt:
 *
 * - **Only a Mistake or a Blunder costs anything.** Brilliant, Good and
 *   Standard are full marks, so "no mistakes" is always 100%.
 * - **A mistake costs by its share of the pot.** Two big blinds given up in a
 *   pot of four is a worse move than two given up in a pot of forty.
 * - **Bigger pots count for more**, by the square root of the pot. Counting
 *   every move the same let a player who only folds hide in easy folds;
 *   counting by the whole pot let one hand decide the game.
 * - **A bet nobody can judge is left out**: one that was behind if called, and
 *   needed folds (docs/review.md, "There is no solver").
 *
 * `pnpm accuracy-sim` is where the sizes come from (docs/review.md,
 * "Accuracy").
 *
 * **The database works out the same number** for the list of games, in
 * `game_accuracy` (supabase/migrations/20261224120000_game_accuracy.sql), so
 * the list need not fetch every hand. `tests/accuracy.test.ts` holds the two
 * to the same sizes. Only stored moves are read, in both: a hand kept before
 * 2026-12-21 has none and is left out.
 *
 * Pure.
 */

import type { ReviewHand } from './types'

export const ACCURACY = {
  /** Fewer judged moves than this is no accuracy at all. */
  minMoves: 5,
  /** Giving up this share of the pot scores 1/e, about 37%. */
  share: 0.1,
  /** Nothing scores lower than e to the minus this. */
  floor: 20,
} as const

/** 0 to 100, or null when too few moves could be judged to say. */
export function accuracyOf(hands: readonly ReviewHand[]): number | null {
  let moves = 0
  let got = 0
  let of = 0
  for (const { record, moves: graded } of hands) {
    for (const move of graded ?? []) {
      if (move.kind === 'bet' && move.verdict === 'standard') continue
      const event = record.events[move.eventIndex]
      const seen = event?.kind === 'action' ? event.decision : undefined
      if (!seen || !(record.bigBlind > 0)) continue
      // The pot the move was made over, the price of calling included.
      const pot = Math.max(1, (seen.pot + seen.toCall) / record.bigBlind)
      const wrong = move.verdict === 'mistake' || move.verdict === 'blunder'
      const score = wrong
        ? Math.exp(-Math.min(ACCURACY.floor, move.cost / pot / ACCURACY.share))
        : 1
      const weight = Math.sqrt(pot)
      moves++
      got += weight * score
      of += weight
    }
  }
  return moves < ACCURACY.minMoves ? null : Math.round((100 * got) / of)
}
