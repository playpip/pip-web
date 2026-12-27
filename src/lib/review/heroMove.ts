/**
 * Your own moves, graded on what you could see, with the best move named.
 *
 * **The review's chip on your moves used to be hindsight** (`moveGrade`, every
 * card face up), so a call that was right on the odds and ran into a better
 * hand wore "Mistake", with a sentence under it saying it was right. The Pip
 * Rating graded the same call as correct. Will, 2026-12-21: the chip is the
 * decision, not the result, and the review says what the best move was.
 *
 * So this is the rating's own view of a hand (docs/rating.md, "What counts"),
 * one move at a time, kept with the hand for the review to show:
 *
 * - **A call or a fold facing a bet**: the pot's price against the chance to
 *   win (`lib/review/grade`). The best move is whichever of the two the price
 *   says.
 * - **The first move before the flop, when it folds round to you**: the
 *   opening chart, or the shove chart on a short stack (`lib/rating/preflop`).
 * - **Checked to you with a hand well ahead**: bet (`lib/rating/value`).
 * - **Any other bet or raise**: good when you were ahead even if everybody
 *   called (`scoreAggressive` in lib/coach). Otherwise it needed folds, and
 *   how often they fold is not a number anybody has, so it gets no verdict
 *   and no best move. **That is said on the screen, not hidden.**
 *
 * A check with nothing to say about it is not listed; the review shows it as
 * Standard, as before.
 *
 * Other players' moves are graded the same way, from their own seat
 * (`./seenMove`, 2026-12-22), and `moveLine` words both.
 *
 * Pure. Built once when the hand finishes (`appendReviewHand`) and stored on
 * the hand, so the summary's count and the chip on each step are the same
 * numbers. A hand kept before this existed gets the part that needs no
 * simulation (`heroMovesOf`).
 */

import type { Scored } from '@/lib/coach'
import type { HandRecord } from '@/lib/handRecord'
import { gradeFirstIn } from '@/lib/rating/preflop'
import { gradeValueSpots } from '@/lib/rating/value'
import { COSTLY_BB, type GradedDecision } from './grade'
import type { MoveVerdict } from './verdict'
import type { ReviewHand, ReviewSession } from './types'

/** A move the review can name as the better one. */
export type BetterMove = 'fold' | 'call' | 'raise' | 'bet' | 'allin'

export type HeroMoveKind = 'price' | 'open' | 'shove' | 'value' | 'bet'

export interface HeroMove {
  /** Which entry of `record.events` this was. */
  eventIndex: number
  kind: HeroMoveKind
  /** What the player did. */
  action: string
  verdict: MoveVerdict
  /** The better move, when the one made was not it. Null: it was right, too close, or nobody can say. */
  better: BetterMove | null
  /** Big blinds given up against the better move. 0 when there was none. */
  cost: number
  /** The chance to win needed for a call to pay (`price`). */
  required?: number
  /** The chance to win from the cards the player could see, where one was worked out. */
  equity?: number
  /** A bet that was behind if called: how often they had to fold for it to pay. */
  needsFold?: number
}

/** Under this many big blinds a wrong move is noted, not marked. */
const NOTED_BB = 0.5

function verdictForCost(cost: number): MoveVerdict {
  if (cost <= 0) return 'good'
  if (cost < NOTED_BB) return 'standard'
  return cost >= COSTLY_BB ? 'blunder' : 'mistake'
}

const PRICE_VERDICT: Record<GradedDecision['grade'], MoveVerdict> = {
  sharp: 'brilliant',
  sound: 'good',
  close: 'standard',
  slip: 'mistake',
  costly: 'blunder',
}

function priceMove(d: GradedDecision): HeroMove {
  const wrong = d.verdict === 'wrong'
  return {
    eventIndex: d.eventIndex,
    kind: 'price',
    action: d.folded ? 'fold' : 'call',
    verdict: PRICE_VERDICT[d.grade],
    better: wrong ? (d.folded ? 'call' : 'fold') : null,
    cost: wrong ? Math.abs(d.bb) : 0,
    required: d.required,
    equity: d.equity,
  }
}

/** The first-in moves: chart lookups, no simulation. */
function firstInMoves(record: HandRecord): HeroMove[] {
  const out: HeroMove[] = []
  record.events.forEach((ev, eventIndex) => {
    if (ev.kind !== 'action' || !ev.decision?.firstIn) return
    const hole = record.reveals.find((r) => r.playerId === ev.playerId)?.cards ?? []
    const grade = gradeFirstIn(
      hole,
      ev.decision.firstIn,
      { type: ev.type, amount: ev.amount },
      record.bigBlind,
    )
    if (!grade) return
    out.push({
      eventIndex,
      kind: grade.kind === 'preflop-shove' ? 'shove' : 'open',
      action: ev.type,
      verdict: verdictForCost(grade.loss),
      better: grade.better ?? null,
      cost: grade.loss,
    })
  })
  return out
}

/**
 * Every move of the hero's in this hand that can be graded on what they saw.
 *
 * `scored` is everything `scoreDecisions` priced, bets and raises included;
 * `graded` is its calls and folds, graded. In the order they were made, one
 * per event: where two graders answer the same move, the chart comes first,
 * then the price, then the missed bet, then the bet itself.
 */
export function buildHeroMoves(
  record: HandRecord,
  scored: readonly Scored[],
  graded: readonly GradedDecision[],
  fastShowdown = false,
): HeroMove[] {
  const byEvent = new Map<number, HeroMove>()
  const add = (move: HeroMove) => {
    if (!byEvent.has(move.eventIndex)) byEvent.set(move.eventIndex, move)
  }
  for (const move of firstInMoves(record)) add(move)
  for (const d of graded) add(priceMove(d))
  for (const v of gradeValueSpots(record, undefined, fastShowdown)) {
    const event = record.events[v.eventIndex]
    const action = event?.kind === 'action' ? event.type : 'check'
    add({
      eventIndex: v.eventIndex,
      kind: 'value',
      action,
      verdict: verdictForCost(v.loss),
      better: v.loss > 0 ? 'bet' : null,
      cost: v.loss,
      equity: v.equity,
    })
  }
  for (const s of scored) {
    if (s.action !== 'bet' && s.action !== 'raise') continue
    add({
      eventIndex: s.eventIndex,
      kind: 'bet',
      action: s.action,
      // Ahead even when everybody calls is a bound, so it is called good.
      // Behind when called says nothing about the bet: it needed folds.
      verdict: s.margin > 0 ? 'good' : 'standard',
      better: null,
      cost: 0,
      equity: s.equity,
      ...(s.needsFold !== undefined ? { needsFold: s.needsFold } : {}),
    })
  }
  return [...byEvent.values()].sort((a, b) => a.eventIndex - b.eventIndex)
}

/**
 * A kept hand's graded moves: the stored ones, or for a hand kept before
 * they were stored, the calls, folds and first moves, which cost nothing to
 * work out again.
 */
export function heroMovesOf(hand: ReviewHand): HeroMove[] {
  if (hand.moves) return hand.moves
  const byEvent = new Map<number, HeroMove>()
  for (const move of firstInMoves(hand.record)) byEvent.set(move.eventIndex, move)
  for (const d of hand.decisions) {
    if (!byEvent.has(d.eventIndex)) byEvent.set(d.eventIndex, priceMove(d))
  }
  return [...byEvent.values()].sort((a, b) => a.eventIndex - b.eventIndex)
}

/** The graded move at this step of the hand, if the step was one. */
export function heroMoveAt(hand: ReviewHand, eventIndex: number): HeroMove | null {
  return heroMovesOf(hand).find((m) => m.eventIndex === eventIndex) ?? null
}

/** Whether a verdict is what the review counts as a mistake: a Mistake or a Blunder. */
function isWrong(verdict: MoveVerdict): boolean {
  return verdict === 'mistake' || verdict === 'blunder'
}

/** Whether a hand holds a move `countMoves` counts as a mistake. */
export function hasMistake(hand: ReviewHand): boolean {
  return heroMovesOf(hand).some((m) => isWrong(m.verdict))
}

const NOT_WRONG: readonly MoveVerdict[] = ['brilliant', 'good', 'standard']

/**
 * The verdict a hand wears in the list: its costliest mistake, or with none,
 * the best thing in it. Null when no move could be graded.
 */
export function handVerdict(hand: ReviewHand): MoveVerdict | null {
  const moves = heroMovesOf(hand)
  const wrong = moves.filter((m) => isWrong(m.verdict))
  if (wrong.length > 0) return wrong.reduce((a, b) => (b.cost > a.cost ? b : a)).verdict
  return NOT_WRONG.find((v) => moves.some((m) => m.verdict === v)) ?? null
}

export type MoveCounts = Record<MoveVerdict, number>

/** How many of the session's graded moves landed on each verdict. */
export function countMoves(session: Pick<ReviewSession, 'hands'>): MoveCounts {
  const counts: MoveCounts = { brilliant: 0, good: 0, standard: 0, mistake: 0, blunder: 0 }
  for (const hand of session.hands) {
    for (const move of heroMovesOf(hand)) counts[move.verdict]++
  }
  return counts
}

const BETTER_LABEL: Record<BetterMove, string> = {
  fold: 'Fold',
  call: 'Call',
  raise: 'Raise',
  bet: 'Bet',
  allin: 'All in',
}

/** "Fold", "All in": the better move as the screen names it. */
export function betterLabel(move: BetterMove): string {
  return BETTER_LABEL[move]
}

const pct = (n: number) => `${Math.round(n * 100)}%`

/** Your own move, explained. */
export const heroMoveLine = (move: HeroMove): string => moveLine(move, null)

/**
 * Why, in words a player in their first week can read: no "equity", no
 * "range", no "priced". One or two short sentences, the last of which says
 * what was better when something was.
 *
 * `who` is the name of whoever made the move, or null when it was the player.
 * Another player's chance is always one they "could see", because their seat
 * is showing a different number: the one with every card face up. Those lines
 * are kept short, so the aside after them fits a phone's two lines.
 */
export function moveLine(move: HeroMove, who: string | null): string {
  const chance = move.equity !== undefined ? `about ${pct(move.equity)}` : null
  const seat = who ? 'that seat' : 'your seat'
  switch (move.kind) {
    case 'price': {
      const required = pct(move.required ?? 0)
      const need = who
        ? `${who} could see ${chance} to win and needed ${required}.`
        : `Calling needed a ${required} chance to win. You had ${chance}.`
      if (move.verdict === 'standard') return `${need} Too close to say, so either was fine.`
      if (move.better === 'fold') return `${need} Folding was better.`
      if (move.better === 'call') return `${need} Calling was better.`
      if (who) return need
      return `${need} ${move.action === 'fold' ? 'Good fold.' : 'Good call.'}`
    }
    case 'open':
      if (move.better === 'raise') {
        return move.action === 'fold'
          ? `This hand is strong enough to raise from ${seat}. Raising was better than folding.`
          : `This hand is strong enough to raise from ${seat}. Raising was better than just calling.`
      }
      if (move.better === 'fold') {
        return `This hand is too weak to play from ${who ? 'that' : 'this'} seat. Folding was better.`
      }
      return move.action === 'fold'
        ? `This hand is too weak to play from ${seat}. Good fold.`
        : `A good hand to raise with from ${seat}.`
    case 'shove':
      if (move.better === 'allin') {
        return 'With a stack this short, this hand is strong enough to go all in. That was better than folding.'
      }
      if (move.better === 'fold') {
        return 'Even with a short stack, this hand is too weak to go all in from here. Folding was better.'
      }
      return move.action === 'fold'
        ? 'Too weak to go all in with, even on a short stack. Good fold.'
        : 'With a stack this short, going all in with this hand is right.'
    case 'value': {
      const ahead = who
        ? `${who} could see ${chance} to win.`
        : `You were a big favourite here, ${chance} to win.`
      return move.better === 'bet'
        ? `${ahead} Betting was better: weaker hands would have paid${who ? '' : ' you'}.`
        : `${ahead} Betting was right.`
    }
    case 'bet': {
      const good = move.verdict === 'good'
      const folds = move.needsFold !== undefined ? ` about ${pct(move.needsFold)} of the time` : ''
      if (who) {
        const saw = `${who} could see ${chance} to win if called.`
        return good
          ? `${saw} Good ${move.action}.`
          : `${saw} It needed folds${folds}. No clear best move.`
      }
      return good
        ? `Even if they called, your chance to win (${chance}) was better than an even share of the pot. Good ${move.action}.`
        : `If they called you were behind, ${chance} to win. This ${move.action} needed them to fold${folds}. No clear best move.`
    }
  }
}
