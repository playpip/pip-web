// Fix it now (docs/training.md): the run is over, here is the one mistake that
// cost you most, and here are three hands to put it right while you still
// remember it.
//
// **Why it is on the end card** (Will, 2027-01-02). Of 261 players with a hundred
// hands, 183 had never answered a drill: the practice was a trip somewhere else.
// This is the practice coming to them.
//
// It is your own hand (lib/mistakes/spot), cut at your move, then the same
// decision twice more with other cards, graded again so the answer still holds.
//
// **Once a day it is free, and then it is the membership's** (`fixFree`), like
// the day's free review: a whole one, never part of one.
//
// Pure.

import type { MistakeSpot } from '@/lib/mistakes/spot'
import { moveEvent, sessionMistakes, variantOf } from '@/lib/mistakes/spot'
import type { ReviewSession } from '@/lib/review/types'

export const FIX_HANDS = 3

/** The dearest mistake of a session that can be asked again, or null. */
export function worstMistake(
  session: Pick<ReviewSession, 'hands' | 'owner'> | null,
): MistakeSpot | null {
  if (!session) return null
  const all = sessionMistakes(session)
  return all.length ? all.reduce((a, b) => (b.move.cost > a.move.cost ? b : a)) : null
}

/** The mistake itself, then the same decision with other cards. */
export function fixHands(spot: MistakeSpot): (() => MistakeSpot)[] {
  return Array.from({ length: FIX_HANDS }, (_, i) =>
    i === 0 ? () => spot : () => variantOf(spot, spot.record.handNo * 7_919 + i),
  )
}

const WHERE: Record<number, string> = {
  0: 'before the flop',
  3: 'on the flop',
  4: 'on the turn',
  5: 'on the river',
}
const DID: Record<string, string> = {
  fold: 'A fold',
  check: 'A check',
  call: 'A call',
  bet: 'A bet',
  raise: 'A raise',
}

/** "A call on the river", for the card. */
export function mistakeName(spot: MistakeSpot): string {
  const where = WHERE[moveEvent(spot).decision?.board.length ?? 0] ?? ''
  return `${DID[spot.move.action] ?? 'A move'} ${where}`.trim()
}

/** "cost you 7 big blinds", rounded as a person would say it. */
export function mistakeCost(spot: MistakeSpot): string {
  const bb = spot.move.cost
  const n = bb >= 1 ? Math.round(bb) : 0
  return n === 0 ? 'less than a big blind' : `${n} big ${n === 1 ? 'blind' : 'blinds'}`
}

/** Is today's free one still there? `spent` is the day one was last used. */
export const fixFree = (spent: string | null | undefined, today: string): boolean => spent !== today
