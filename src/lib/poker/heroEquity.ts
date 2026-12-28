// The player's chance to win, as the odds panel shows it on your turn.
//
// Shared by the ladder (store/game) and a multiplayer room (RoomTable), so the
// number reads the same at both. It needs only your own cards, the board and
// what each opponent has put in, never their cards, which is what lets a room
// work it out from the view the server sends you.

import { opponentSelectivity } from './ai/policy'
import type { HandState } from './engine'
import { estimateEquity } from './equity'
import type { Rng } from './cards'

/**
 * The opponents a win % is worked out against: everybody who has not folded,
 * with one exception. **Facing an all-in before the flop, players who have not
 * acted yet are left out.** They nearly always fold to it, and counting each of
 * them as a hand at showdown priced a pair of jacks calling a twelve big blind
 * shove at 37% where it is about 54% to 68%.
 *
 * Only then, and that is measured, not assumed (`pnpm win-read-preflop`, bots
 * against their actual cards once the betting round is over, The Main Event,
 * 2026-11-29). Facing an all-in at twelve big blinds the full count read 10
 * points low and this reads 5 high, with the mean error down from 13 points to
 * 9. Facing an ordinary raise at a hundred the full count is 4 points low and
 * leaving them out would be 14 high: the extra hands stand in for a raiser's
 * range being tighter than its chips say, so that spot is left as it was.
 *
 * Read off the action log. A hand with no log (an older saved hand) keeps the
 * full count.
 */
export function showdownField(hand: HandState, heroId: string): HandState['players'] {
  const live = hand.players.filter(
    (p) => p.id !== heroId && p.status !== 'folded' && p.status !== 'out',
  )
  if (hand.street !== 'preflop') return live
  const acted = new Set((hand.actions ?? []).map((a) => a.playerId))
  // All in by choice: a blind that took a whole stack to post is not a shove.
  if (!live.some((p) => p.status === 'allin' && acted.has(p.id))) return live
  return live.filter((p) => p.status === 'allin' || acted.has(p.id))
}

export function heroEquity(hand: HandState, heroId: string, rng?: Rng): number | null {
  const hero = hand.players.find((p) => p.id === heroId)
  // A Mystery Card hand before the river holds one card you can see, and the
  // number is read off that one: the face-down card is dealt from the unseen
  // deck on every run-out, so it is the chance you can actually know.
  if (!hero || hero.hole.length < (hand.mystery && hero.mystery ? 1 : 2)) return null
  // **No number at all at Five-Card Draw**, which is better than a wrong one.
  // `estimateEquity` works by running out a board, and a draw hand has none:
  // asked anyway it deals five community cards onto five hole cards and
  // evaluates ten, which produces a confident percentage of nothing. The real
  // answer would have to model what four opponents are about to discard, and
  // until that exists the odds panel shows an em dash.
  if (hand.variant === 'draw') return null
  const opponents = showdownField(hand, heroId)
  if (opponents.length === 0) return 1
  return estimateEquity({
    hole: hero.hole,
    community: hand.community,
    opponents: opponents.length,
    opponentSelectivity: opponents.map((p) => opponentSelectivity(hand, p)),
    iterations: 800,
    variant: hand.variant,
    rng,
  }).equity
}
