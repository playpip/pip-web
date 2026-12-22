// Grading a missed value bet (docs/rating.md → "What counts").
//
// The Pip Rating priced calls and folds and nothing else after the flop, so a
// player who never bet gave nothing away on paper while winning far less at
// the table. This grades the one thing about betting that needs no guess
// about how often anybody folds: **when it is checked to you and your hand is
// well ahead of what they can hold, checking gives up a bet they would have
// paid.**
//
// It reads the same snapshot as every other rated decision
// (`HeroDecision.checkedTo`, taken as the player acted) and the same equity
// estimate against the same ranges. Nothing about the opponents' cards and
// nothing about Pip's bots.
//
// - **Well ahead** is an equity of `VALUE.ahead` or more.
// - **A bet there costs nothing and counts**, so betting your good hands is
//   how this part of the rating is earned.
// - **A check there costs a share of the pot**, growing from nothing at the
//   line to `VALUE.share` of the pot with the hand that cannot lose. Checking
//   with players still to act costs less (`VALUE.earlier`): they may bet for
//   you, and a check that ends the street cannot be a trap.
// - **Below the line nothing is graded**, check or bet. A bluff's worth is how
//   often they fold, which is the guess this file does not make.
//
// A stated simplification, like the opening chart's costs: the sizes are set
// by `pnpm rating-calibrate`, so that a proxy who plays the best calls and
// folds but never bets rates where its results put it.

import type { HandRecord } from '@/lib/handRecord'
import { streetOf } from '@/lib/coach'
import { mulberry32, type Rng } from '@/lib/poker/cards'
import { estimateEquity } from '@/lib/poker/equity'
import type { RatingKind } from './maths'

export const VALUE = {
  /** Equity at or past which a hand is well ahead. */
  ahead: 0.75,
  /** The share of the pot a check gives up with a hand that cannot lose. */
  share: 0.3,
  /** How much of that a check costs when players are still to act behind. */
  earlier: 0.5,
} as const

/** Simulations per spot. The cost starts from nothing at the line, so the estimate's noise costs little. */
const ITERATIONS = 800

/** One graded spot, and which entry of `record.events` it was. */
export interface ValueGrade {
  eventIndex: number
  kind: RatingKind
  loss: number
  stake: number
  /** The chance to win the estimate gave, for the review's line (lib/review/heroMove). */
  equity: number
}

/** What a check gave up, in pots: 0 below the line, `VALUE.share` at certainty. */
export function missedValue(equity: number, last: boolean): number {
  if (equity < VALUE.ahead) return 0
  const depth = (equity - VALUE.ahead) / (1 - VALUE.ahead)
  return VALUE.share * depth * (last ? 1 : VALUE.earlier)
}

function seedOf(record: HandRecord): number {
  let h = 0x9e3779b9 ^ record.handNo
  for (const c of record.community) h = Math.imul(h ^ `${c.rank}${c.suit}`.charCodeAt(0), 16777619)
  return h >>> 0
}

/**
 * Every spot in the hand where it was checked to the hero with a hand well
 * ahead: a bet (no cost) or a check (the bet it gave up).
 */
export function gradeValueSpots(record: HandRecord, rng?: Rng, fastShowdown = false): ValueGrade[] {
  const bigBlind = record.bigBlind
  if (bigBlind <= 0) return []
  const random = rng ?? mulberry32(seedOf(record))
  const out: ValueGrade[] = []
  record.events.forEach((ev, eventIndex) => {
    if (ev.kind !== 'action' || !ev.decision?.checkedTo) return
    if (ev.type !== 'check' && ev.type !== 'bet' && ev.type !== 'raise') return
    const { last } = ev.decision.checkedTo
    const d = ev.decision
    const street = streetOf(d.board)
    if (street === 'preflop') return
    const hole = record.reveals.find((r) => r.playerId === ev.playerId)?.cards
    if (!hole || hole.length !== 2) return
    const { equity } = estimateEquity({
      hole,
      community: d.board,
      opponents: d.opponents,
      opponentSelectivity: d.selectivity,
      iterations: ITERATIONS,
      fastShowdown,
      rng: random,
    })
    if (equity < VALUE.ahead) return
    const stake = d.pot / bigBlind
    const loss = ev.type === 'check' ? missedValue(equity, last) * stake : 0
    out.push({ eventIndex, kind: `${street}-value`, loss, stake, equity })
  })
  return out
}
