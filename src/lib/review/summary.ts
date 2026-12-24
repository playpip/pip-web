/**
 * The session in one screen, before the first hand (Will, 2026-12-19).
 *
 * The review used to open straight on hand 1, step 0: a face-down board and
 * an arrow. Everything that says whether the session is worth going through,
 * and where to start, was one tap away in the hand list, behind a button that
 * reads "Hand 1 of 41". A chess player knows this screen from the review they
 * already use: how it went, the count of each kind of move, then Start.
 *
 * **Nothing is new arithmetic.** The chips are `tallySession`'s, the hands to
 * open first are `highlightsOf`'s, and the count is of the grades stored with
 * each hand (`lib/review/heroMove`), the same ones on the chip at each step.
 * So the summary can never disagree with the screens it leads to.
 *
 * **One set of five words, here and on the felt** (Will, 2026-12-21):
 * Brilliant, Good, Standard, Mistake, Blunder. Until then this screen counted
 * calls and folds as "Sharp / Nothing in it / A touch off / Costly" and the
 * felt used the five above, graded a different way. Every move of yours the
 * review can grade on what you could see is counted: calls and folds, the
 * first move before the flop, and bets.
 *
 * Pure, like the rest of `lib/review`.
 */

import { type Highlight, highlightsOf, PICKED_HIGHLIGHTS } from './highlights'
import { accuracyOf } from './accuracy'
import { countMoves, type MoveCounts } from './heroMove'
import { MOVE_LABELS, type MoveVerdict } from './moveGrade'
import { type SessionTally, tallySession } from './session'
import type { ReviewSession } from './types'

/** The five ratings, best first. */
export const MOVE_ROWS: readonly MoveVerdict[] = [
  'brilliant',
  'good',
  'standard',
  'mistake',
  'blunder',
]

export interface SessionSummary {
  tally: SessionTally
  /** Out of 100 (`./accuracy`). Null when too few moves could be judged. */
  accuracy: number | null
  /** One sentence on how the graded moves went. */
  headline: string
  /** How many of your moves landed on each rating, best first. All five, zeros included. */
  moves: { verdict: MoveVerdict; label: string; count: number }[]
  /** The same counts, by rating. */
  counts: MoveCounts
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
  const counts = countMoves(session)
  const stack = [0]
  for (const hand of session.hands) {
    stack.push(stack[stack.length - 1] + (hand.record.heroDelta ?? 0))
  }
  return {
    tally,
    accuracy: accuracyOf(session.hands),
    headline: headlineOf(counts, session.owner?.name),
    moves: MOVE_ROWS.map((verdict) => ({
      verdict,
      label: MOVE_LABELS[verdict],
      count: counts[verdict],
    })),
    counts,
    stack,
    highlights: highlightsOf(session, PICKED_HIGHLIGHTS),
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * How the graded moves went, in one sentence, from the counts alone.
 *
 * A count, never a percentage: "2 mistakes in 14" is what happened, and 86% of
 * fourteen moves is a number pretending to more than it has.
 */
export function headlineOf(counts: MoveCounts, owner?: string): string {
  const total = counts.brilliant + counts.good + counts.standard + counts.mistake + counts.blunder
  if (total === 0) return 'No move in this session could be graded.'
  const who = owner ?? 'You'
  const graded = plural(total, 'graded move', 'graded moves')
  if (counts.mistake + counts.blunder === 0) {
    return `${who} made no mistakes in ${graded}.`
  }
  const slips = [
    counts.mistake > 0 ? plural(counts.mistake, 'mistake', 'mistakes') : null,
    counts.blunder > 0 ? plural(counts.blunder, 'blunder', 'blunders') : null,
  ]
    .filter(Boolean)
    .join(' and ')
  return `${who} made ${slips} in ${graded}.`
}

/** "Knocked out 4th of 6", "Stood up +1,240", "Still at the table". */
export function outcomeLine(session: ReviewSession, money: (n: number) => string): string {
  const outcome = session.outcome
  if (!outcome) return session.endedAt === null ? 'Still at the table' : 'Left before the end'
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
