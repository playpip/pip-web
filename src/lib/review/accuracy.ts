/**
 * A game's accuracy: how close your moves came to the best ones, out of 100,
 * as on a chess site (Will, 2026-12-24).
 *
 * Read off the grades the review already stores (`./heroMove`), so it agrees
 * with the chips on the felt:
 *
 * - **Everything given up costs**, by its share of the pot: two big blinds in a
 *   pot of four is a worse move than two in a pot of forty. A slip too small to
 *   be marked a Mistake on the felt still costs its little bit here.
 * - **An obvious call or fold counts for less.** Folding seven-two to a raise
 *   is right and says nothing. The further a right answer's chance to win was
 *   from the price, the less it counts, down to `easyFloor`. A wrong one
 *   always counts in full.
 * - **Bigger pots count for more**, by the square root of the pot. Counting
 *   every move the same let a player who only folds hide in easy folds;
 *   counting by the whole pot let one hand decide the game.
 * - **A bet nobody can judge is left out**: one that was behind if called, and
 *   needed folds (docs/review.md, "There is no solver").
 *
 * Until 2027-01-02 only Mistakes and Blunders cost and every right move counted
 * the same. Most moves are easy ones, so half of all games came out over 93 and
 * one in ten at 100 (Will: "every game is super high accuracy"). The sizes now
 * come from players' own games, and `pnpm accuracy-sim` shows what they make of
 * players of known strength (docs/review.md, "Accuracy").
 *
 * **The database works out the same number** for the list of games, in
 * `game_accuracy` (supabase/migrations/20270102180000_accuracy_v2.sql), so
 * the list need not fetch every hand. `tests/accuracy.test.ts` holds the two
 * to the same sizes. Only stored moves are read, in both: a hand kept before
 * 2026-12-21 has none and is left out.
 *
 * Pure.
 */

import type { HeroMove } from './heroMove'
import type { ReviewHand } from './types'

export const ACCURACY = {
  /** Fewer judged moves than this is no accuracy at all. */
  minMoves: 5,
  /** Giving up this share of the pot scores 1/e, about 37%. */
  share: 0.05,
  /** Nothing scores lower than e to the minus this. */
  floor: 20,
  /** A right call or fold this far from its price, in chance to win, is as easy as they come. */
  easy: 0.3,
  /** What the easiest of them counts, next to 1 for a close one. */
  easyFloor: 0.15,
} as const

/** How much a move says: 1, or less for a right call or fold that was never close. */
function tells(move: HeroMove): number {
  if (move.kind !== 'price' || move.cost > 0) return 1
  if (move.equity === undefined || move.required === undefined) return 1
  const gap = Math.abs(move.equity - move.required)
  return Math.max(ACCURACY.easyFloor, 1 - gap / ACCURACY.easy)
}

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
      const score = Math.exp(-Math.min(ACCURACY.floor, move.cost / pot / ACCURACY.share))
      const weight = Math.sqrt(pot) * tells(move)
      moves++
      got += weight * score
      of += weight
    }
  }
  return moves < ACCURACY.minMoves ? null : Math.round((100 * got) / of)
}
