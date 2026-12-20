/**
 * The session in one screen, before the first hand (Will, 2026-12-19).
 *
 * The review used to open straight on hand 1, step 0: a face-down board and
 * an arrow. Everything that says whether the session is worth going through,
 * and where to start, was one tap away in the hand list, behind a button that
 * reads "Hand 1 of 41". A chess player knows this screen from the review they
 * already use: how it went, the count of each kind of move, then Start.
 *
 * **Nothing is new arithmetic.** The numbers are `tallySession`'s, the hands
 * to open first are `highlightsOf`'s, and the grades are the ones stored on
 * each priced call and fold (`lib/review/grade`), the same ones behind the
 * dots in the hand list. So the summary can never disagree with the screens
 * it leads to.
 *
 * **Calls and folds only, and it says so.** Bets are rated in the review
 * itself, against the cards everybody held (`moveGrade`). That is worked out
 * a step at a time and sampled before the flop, so a count of it made here
 * could differ from the one the player then walks through. A count that might
 * not match is worse than no count.
 *
 * Pure, like the rest of `lib/review`.
 */

import type { Grade } from './grade'
import { type Highlight, highlightsOf, PICKED_HIGHLIGHTS } from './highlights'
import { type SessionTally, tallySession } from './session'
import type { ReviewSession } from './types'

/** The five grades, best first, and what each is called as a count. */
export const GRADE_ROWS: readonly { grade: Grade; label: string }[] = [
  { grade: 'sharp', label: 'Sharp' },
  { grade: 'sound', label: 'Good' },
  { grade: 'close', label: 'Nothing in it' },
  { grade: 'slip', label: 'A touch off' },
  { grade: 'costly', label: 'Costly' },
]

export interface SessionSummary {
  tally: SessionTally
  /** One sentence on how the priced decisions went. */
  headline: string
  /** How many calls and folds landed on each grade, best first. All five, zeros included. */
  grades: { grade: Grade; label: string; count: number }[]
  /**
   * The hero's chips against where they sat down, after each hand. One longer
   * than `session.hands`: it starts at 0.
   */
  stack: number[]
  /** The hands to open first, best first. */
  highlights: Highlight[]
}

export function summariseSession(session: ReviewSession): SessionSummary {
  const tally = tallySession(session)
  const counts: Record<Grade, number> = { sharp: 0, sound: 0, close: 0, slip: 0, costly: 0 }
  const stack = [0]
  for (const hand of session.hands) {
    for (const d of hand.decisions) counts[d.grade]++
    stack.push(stack[stack.length - 1] + (hand.record.heroDelta ?? 0))
  }
  return {
    tally,
    headline: headlineOf(tally, session.owner?.name),
    grades: GRADE_ROWS.map((row) => ({ ...row, count: counts[row.grade] })),
    stack,
    highlights: highlightsOf(session, PICKED_HIGHLIGHTS),
  }
}

/**
 * How the calls and folds went, in one sentence, from the counts alone.
 *
 * A count, never a percentage: "7 of 9" is what happened, and 78% of nine
 * decisions is a number pretending to more than it has.
 */
export function headlineOf(tally: SessionTally, owner?: string): string {
  const settled = tally.right + tally.wrong
  if (settled === 0) {
    return tally.close > 0
      ? 'Every call and fold the price could weigh was too close to call either way.'
      : 'No call or fold in this session came down to the price.'
  }
  const who = owner ?? 'You'
  const spots = settled === 1 ? 'the 1 call or fold' : `${settled} calls and folds`
  if (tally.wrong === 0) {
    return settled === 1
      ? `${who} got ${spots} the price could settle right.`
      : `${who} got all ${spots} the price could settle right.`
  }
  const given = `${tally.bbGivenUp.toFixed(1)} big blinds`
  return `${who} got ${tally.right} of ${spots} right, and gave up ${given} on the rest.`
}

/** "Knocked out 4th of 6", "Stood up +1,240", "Still at the table". */
export function outcomeLine(session: ReviewSession, money: (n: number) => string): string {
  const outcome = session.outcome
  if (!outcome) return 'Still at the table'
  if (outcome.kind === 'won') {
    return session.owner ? `${session.owner.name} took it down` : 'You took it down'
  }
  if (outcome.kind === 'busted') {
    return outcome.place
      ? `Knocked out ${ordinal(outcome.place)} of ${outcome.seats}`
      : 'Out of chips'
  }
  return `Stood up ${outcome.rollDelta >= 0 ? '+' : ''}${money(outcome.rollDelta)}`
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
