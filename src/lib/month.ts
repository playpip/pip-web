// The month's skill (docs/training.md): one thing for everybody to work on, and
// how many times you have got it right, beside your friends.
//
// **It is counted from real play.** Every move at a table that the review can
// grade is one of these (lib/review/heroMove), and so is every spot on the
// matching drill, so somebody who never opens a drill still moves, and nobody
// needs the membership to take part.
//
// **Right answers, not hours.** A wrong one costs nothing and adds nothing.
//
// Months are UTC. Pure: the day is passed in.

import type { DrillKindId } from '@/lib/drills/types'
import type { HeroMove } from '@/lib/review/heroMove'
import type { HandRecord } from '@/lib/handRecord'

export const MONTH_GOAL = 100
/** Where the road through the month has its stops. */
export const MONTH_STOPS = [10, 25, 50, MONTH_GOAL] as const

type Street = 'preflop' | 'flop' | 'turn' | 'river'

export interface MonthSkill {
  id: string
  title: string
  /** What counts, in a line. */
  line: string
  drills: readonly DrillKindId[]
  /** Whether a graded move is one of these. */
  counts: (move: Pick<HeroMove, 'kind'>, street: Street) => boolean
}

const price = (on: Street) => (move: Pick<HeroMove, 'kind'>, street: Street) =>
  move.kind === 'price' && street === on

/** In the order they come round, from January 2027. */
export const MONTH_SKILLS: readonly MonthSkill[] = [
  {
    id: 'river',
    title: 'Calling the river',
    line: 'The last bet of the hand. Call when you should, fold when you should.',
    drills: ['calling-the-river'],
    counts: price('river'),
  },
  {
    id: 'opening',
    title: 'The first raise',
    line: 'It folds round to you. Raise the hands your seat plays, and fold the rest.',
    drills: ['open-or-fold'],
    counts: (move) => move.kind === 'open',
  },
  {
    id: 'value',
    title: 'Betting when ahead',
    line: 'Checked to you with the best hand. Bet it.',
    drills: ['bet-or-check', 'when-to-check'],
    counts: (move) => move.kind === 'value',
  },
  {
    id: 'facing',
    title: 'Facing a raise',
    line: 'Somebody raised before the flop. Pay the price or let it go.',
    drills: ['facing-a-raise'],
    counts: price('preflop'),
  },
  {
    id: 'short',
    title: 'Short stacks',
    line: 'Fifteen big blinds or fewer. All in, or fold.',
    drills: ['shove-or-fold'],
    counts: (move) => move.kind === 'shove',
  },
  {
    id: 'flop',
    title: 'Calling the flop',
    line: 'Three cards down and a bet to you. Know what you are paying for.',
    drills: ['hand-strength'],
    counts: price('flop'),
  },
  {
    id: 'turn',
    title: 'Calling the turn',
    line: 'One card to come. Count what wins, then look at the price.',
    drills: ['count-your-outs', 'pot-odds'],
    counts: price('turn'),
  },
]

export const monthOf = (today: string): string => today.slice(0, 7)

/** Months since January 2027: which skill, round and round. */
export function skillFor(month: string): MonthSkill {
  const [y, m] = month.split('-').map(Number)
  const n = (y - 2027) * 12 + (m - 1)
  const size = MONTH_SKILLS.length
  return MONTH_SKILLS[((n % size) + size) % size]
}

/** Days left in the month, today included. */
export function daysLeftInMonth(today: string): number {
  const [y, m, d] = today.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).getUTCDate() - d + 1
}

export interface MonthRecord {
  /** "2027-01". */
  month: string
  /** Right answers, at tables and on the drills. */
  right: number
}

const STREETS: Record<number, Street> = { 0: 'preflop', 3: 'flop', 4: 'turn', 5: 'river' }

/** How many of a hand's moves were this skill, done right. */
export function rightIn(
  skill: MonthSkill,
  record: Pick<HandRecord, 'events'>,
  moves: readonly HeroMove[],
): number {
  return moves.filter((move) => {
    if (move.verdict === 'mistake' || move.verdict === 'blunder' || move.cost > 0) return false
    const event = record.events[move.eventIndex]
    const board = event?.kind === 'action' ? event.decision?.board.length : undefined
    const street = board === undefined ? undefined : STREETS[board]
    return street !== undefined && skill.counts(move, street)
  }).length
}

/** The record with these added, or a new one on a new month. */
export function addRight(was: MonthRecord | null, month: string, right: number): MonthRecord {
  const now = was?.month === month ? was : { month, right: 0 }
  return right > 0 ? { ...now, right: now.right + right } : now
}

/** Right answers this month: nothing carries over. */
export const rightThisMonth = (record: MonthRecord | null | undefined, month: string): number =>
  record?.month === month ? record.right : 0

/** Two devices: the later month, and the larger count within one. */
export function mergeMonth(
  a: MonthRecord | null | undefined,
  b: MonthRecord | null | undefined,
): MonthRecord | null {
  if (!a || !b) return a ?? b ?? null
  if (a.month !== b.month) return a.month > b.month ? a : b
  return a.right >= b.right ? a : b
}
