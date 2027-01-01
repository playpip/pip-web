// What the AI remembers about the people at its table.
//
// Without this every decision was made fresh, and an opponent's bet was read
// only by its size: chips in meant a strong range, whoever put them in. That is
// the right read of a player who bets when they have it, and exactly the wrong
// one of a player who bets everything, and the second is how a beginner beat
// the top of the ladder by being aggressive (Will, 2026-10-08). A real player
// notices within an orbit or two that somebody never stops betting, and starts
// calling them down.
//
// So the table keeps a running tally per player — how often they raise
// preflop, how often they bet or raise after the flop, how often they fold
// when bet into — and `decideAction` turns it into two adjustments:
//
// - **credibility**: how much a bet from this player says about their hand,
//   relative to a typical player. A maniac's bet says little, so the AI's range
//   for them stays wide and it calls lighter.
// - **foldiness**: how often bets get through. Against somebody who folds a
//   lot the AI bluffs more; against a calling station it bluffs less and bets
//   thinner for value.
//
// Each tally is shrunk toward a typical player's rate with a prior worth
// `PRIOR_WEIGHT` decisions, so one hand never swings it and a few orbits do.
//
// Four more tallies — 3-bets, folds to a continuation bet, all-in raises
// before the flop, and how often a player who sees the flop goes to showdown —
// are kept for the weighted ranges of the `weightedRanges` experiment
// (`weightedRange.ts`), which reads them as its priors. Nothing the shipped AI
// decides reads them.
//
// Pure and deterministic: a plain object the store feeds every action into.

import type { Action, HandState } from '../engine'
import { lineOf, preflopAggressor } from './line'

/** A typical player's rates, which every read starts from and is shrunk toward. */
export const TYPICAL = {
  /** Preflop raises per voluntary preflop decision. */
  preflopRaise: 0.18,
  /** Bets and raises per postflop decision. */
  postflopAggression: 0.32,
  /** Folds per time facing a bet. */
  foldToBet: 0.45,
  /** Re-raises per time facing exactly one preflop raise. */
  threeBet: 0.08,
  /** Folds per time facing the preflop raiser's first bet on the flop. */
  foldToCbet: 0.45,
  /** Showdowns per hand in which the player saw the flop. */
  wtsd: 0.28,
  /** All-in raises per voluntary preflop decision, at a deep stack. */
  shove: 0.02,
} as const

/** How many decisions' worth of "typical" every read starts with. */
export const PRIOR_WEIGHT = 10

interface Tally {
  hits: number
  chances: number
}

export interface PlayerReads {
  preflopRaise: Tally
  postflopAggression: Tally
  foldToBet: Tally
  threeBet?: Tally
  foldToCbet?: Tally
  wtsd?: Tally
  shove?: Tally
}

export interface TableMemory {
  players: Record<string, PlayerReads>
}

export function createTableMemory(): TableMemory {
  return { players: {} }
}

function readsFor(memory: TableMemory, id: string): PlayerReads {
  memory.players[id] ??= {
    preflopRaise: { hits: 0, chances: 0 },
    postflopAggression: { hits: 0, chances: 0 },
    foldToBet: { hits: 0, chances: 0 },
  }
  // A memory saved before the fold tally existed has players without one.
  memory.players[id].foldToBet ??= { hits: 0, chances: 0 }
  return memory.players[id]
}

/**
 * Record one action, given the state it was taken *from*. Call it for every
 * betting action at the table, the human's included, before `applyAction`.
 */
export function observeAction(memory: TableMemory, state: HandState, action: Action): void {
  if (action.type === 'draw') return
  const p = state.players[state.toActIndex]
  if (!p) return
  const reads = readsFor(memory, p.id)
  const facingBet = state.currentBet > p.committedThisStreet
  const aggressive = action.type === 'bet' || action.type === 'raise'

  if (state.street === 'preflop') {
    // A free check in the big blind is not a decision about raising.
    if (facingBet || aggressive) {
      reads.preflopRaise.chances++
      if (aggressive) reads.preflopRaise.hits++
      reads.shove ??= { hits: 0, chances: 0 }
      reads.shove.chances++
      if (aggressive && (action.amount ?? 0) >= p.committedThisStreet + p.stack) reads.shove.hits++
    }
  } else {
    reads.postflopAggression.chances++
    if (aggressive) reads.postflopAggression.hits++
  }

  if (facingBet) {
    reads.foldToBet.chances++
    if (action.type === 'fold') reads.foldToBet.hits++
  }

  if (!facingBet || action.type === 'check') return
  const line = lineOf(state)
  const raisesThisStreet = line.filter(
    (a) => a.street === state.street && (a.type === 'bet' || a.type === 'raise'),
  )
  if (state.street === 'preflop' && raisesThisStreet.length === 1) {
    reads.threeBet ??= { hits: 0, chances: 0 }
    reads.threeBet.chances++
    if (aggressive) reads.threeBet.hits++
  }
  if (
    state.street === 'flop' &&
    raisesThisStreet.length === 1 &&
    raisesThisStreet[0].playerId === preflopAggressor(state)
  ) {
    reads.foldToCbet ??= { hits: 0, chances: 0 }
    reads.foldToCbet.chances++
    if (action.type === 'fold') reads.foldToCbet.hits++
  }
}

/**
 * Record how a finished hand ended for everyone who saw its flop: whether they
 * were still in at a showdown. Call it once per hand, with the completed state.
 *
 * Seeing a flop means being there to bet it. A board the engine runs out
 * after everybody is all in before the flop was never played, and a player all
 * in before the flop is carried to showdown whatever they think of it, so
 * neither says anything about how far this player takes a hand.
 */
export function observeHandEnd(memory: TableMemory, state: HandState): void {
  if (state.variant !== 'holdem' || !state.result) return
  const line = lineOf(state)
  if (!line.some((a) => a.street === 'flop')) return
  for (const p of state.players) {
    if (p.status === 'out') continue
    const preflopOnly = !line.some((a) => a.playerId === p.id && a.street !== 'preflop')
    const foldedPreflop = line.some(
      (a) => a.playerId === p.id && a.street === 'preflop' && a.type === 'fold',
    )
    if (foldedPreflop || (p.status === 'allin' && preflopOnly)) continue
    const reads = readsFor(memory, p.id)
    reads.wtsd ??= { hits: 0, chances: 0 }
    reads.wtsd.chances++
    if (state.result.showdown && p.status !== 'folded') reads.wtsd.hits++
  }
}

function shrunk(t: Tally, typical: number): number {
  return (t.hits + PRIOR_WEIGHT * typical) / (t.chances + PRIOR_WEIGHT)
}

/** A player's rates, shrunk toward typical. An unseen player reads as typical. */
export function ratesFor(memory: TableMemory | undefined, id: string) {
  const r = memory?.players[id]
  if (!r) return { ...TYPICAL }
  return {
    preflopRaise: shrunk(r.preflopRaise, TYPICAL.preflopRaise),
    postflopAggression: shrunk(r.postflopAggression, TYPICAL.postflopAggression),
    foldToBet: r.foldToBet ? shrunk(r.foldToBet, TYPICAL.foldToBet) : TYPICAL.foldToBet,
    threeBet: r.threeBet ? shrunk(r.threeBet, TYPICAL.threeBet) : TYPICAL.threeBet,
    foldToCbet: r.foldToCbet ? shrunk(r.foldToCbet, TYPICAL.foldToCbet) : TYPICAL.foldToCbet,
    wtsd: r.wtsd ? shrunk(r.wtsd, TYPICAL.wtsd) : TYPICAL.wtsd,
    shove: r.shove ? shrunk(r.shove, TYPICAL.shove) : TYPICAL.shove,
  }
}

/**
 * The table's memory with this hand's preflop raising taken back out: how often
 * each player was known to raise and re-raise when the hand was dealt.
 *
 * Every action is recorded as it is taken, so by the time somebody answers a
 * re-raise it has already been counted, and the read of how wide it is was
 * reading the raise itself. For a player with no history one re-raise takes the
 * rate from 8% to 16%, and the range doubled in front of the player who had to
 * answer it. Only the raise tallies: shoves are read as they were.
 */
export function readsBeforeHand(memory: TableMemory, state: HandState): TableMemory {
  const players = { ...memory.players }
  const without = (t: Tally, hit: boolean): Tally => ({
    hits: Math.max(0, t.hits - (hit ? 1 : 0)),
    chances: Math.max(0, t.chances - 1),
  })
  let raises = 0
  for (const a of lineOf(state)) {
    if (a.street !== 'preflop') break
    const raised = a.type === 'raise'
    const reads = players[a.playerId]
    if (reads && a.type !== 'check') {
      players[a.playerId] = {
        ...reads,
        preflopRaise: without(reads.preflopRaise, raised),
        ...(raises === 1 && reads.threeBet ? { threeBet: without(reads.threeBet, raised) } : {}),
      }
    }
    if (raised) raises++
  }
  return { players }
}

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n))

/**
 * How much this player's chips in the pot say about their hand, as a multiple
 * of what a typical player's would: below 1 for somebody who bets too often to
 * mean it, above 1 for somebody who only bets the goods. Read off the street's
 * own rate, because plenty of players raise every hand preflop and play
 * honestly after the flop, and the reverse.
 */
export function credibility(memory: TableMemory | undefined, id: string, preflop: boolean): number {
  const rates = ratesFor(memory, id)
  const ratio = preflop
    ? TYPICAL.preflopRaise / rates.preflopRaise
    : TYPICAL.postflopAggression / rates.postflopAggression
  return clamp(ratio, 0.2, 1.3)
}

/**
 * How much more (above 1) or less (below 1) often than a typical player this
 * opponent folds when bet into.
 */
export function foldiness(memory: TableMemory | undefined, id: string): number {
  return clamp(ratesFor(memory, id).foldToBet / TYPICAL.foldToBet, 0.3, 1.6)
}
