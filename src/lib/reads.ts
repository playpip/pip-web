// AI reads — plain-English tendencies observed about an opponent during a
// tournament. Pure: the game store records SeatStats as hands play out; this
// module turns them into the short reads shown in the player dialog. Watching
// opponents is a real poker skill — the reads reward it and teach it.
//
// **Each read answers one question, from the street it is about.** How many
// hands somebody plays is a fact about before the flop. Whether their bet means
// a hand is a fact about after it, and the first says nothing about the second:
// a player who enters one pot in six can bluff every river they see. So the
// counters are kept apart (folding the blinds to a raise is not "folding under
// pressure"), and what a bet is worth is read from the only place it can be
// seen, the hands they turned over after betting.
//
// **A read is a count, and says so.** Every read carries the numbers behind it
// (`detail`), and its label only leaves the middle once the sample can carry
// it: each rate is shrunk toward a typical player's by a prior worth a few
// observations (as the AI's own memory does, lib/poker/ai/memory), so three
// hands never make somebody a maniac.
//
// The bands are set against how the cast measures (`pnpm persona-stats`), so
// the three labels of a read split the players a table can seat.

import { type Card, RANKS, SUITS } from '@/lib/poker/cards'
import type { ActionType, HandState } from '@/lib/poker/engine'
import { rankHoldem } from '@/lib/poker/rank7'

export interface SeatStats {
  /** Hands this player was dealt into. */
  handsDealt: number
  /** Hands where they voluntarily put chips in preflop (blinds don't count). */
  vpipHands: number
  /** Hands dealt since raises before the flop were counted (2026-12-23), for `preRaiseHands`. */
  preHands: number
  /** Of those, hands they raised before the flop, once a hand. */
  preRaiseHands: number
  /** Aggressive actions (bets + raises), every street. */
  raises: number
  /** Passive continues (calls), every street. */
  calls: number
  /** Times they faced a bet (fold, call or raise were on the table), every street. */
  betsFaced: number
  /** Folds when facing a bet, every street: mostly unplayed hands before the flop. */
  foldsToBet: number
  /** Showdowns reached. */
  showdowns: number
  /** After the flop: every action they took, checks and folds included. */
  postActions: number
  /** After the flop: bets and raises. */
  postBets: number
  /** After the flop: times they faced a bet. */
  postBetsFaced: number
  /** After the flop: folds when facing a bet. */
  postFolds: number
  /** Hands they turned over at showdown having bet or raised the turn or river. */
  shownBets: number
  /** Of those, the hands that were a bluff (`shownBluff`). */
  shownBluffs: number
}

export const emptySeatStats = (): SeatStats => ({
  handsDealt: 0,
  vpipHands: 0,
  preHands: 0,
  preRaiseHands: 0,
  raises: 0,
  calls: 0,
  betsFaced: 0,
  foldsToBet: 0,
  showdowns: 0,
  postActions: 0,
  postBets: 0,
  postBetsFaced: 0,
  postFolds: 0,
  shownBets: 0,
  shownBluffs: 0,
})

const STAT_KEYS = Object.keys(emptySeatStats()) as (keyof SeatStats)[]

/** Every counter of both, combined one by one. A missing counter is zero. */
function combine(
  a: Partial<SeatStats>,
  b: Partial<SeatStats>,
  each: (x: number, y: number) => number,
): SeatStats {
  const out = emptySeatStats()
  for (const key of STAT_KEYS) out[key] = each(a[key] ?? 0, b[key] ?? 0)
  return out
}

/** Stats saved before a counter existed, with that counter at zero. */
export const fillSeatStats = (stats: Partial<SeatStats> | undefined): SeatStats =>
  combine(stats ?? {}, {}, (x) => x)
export const addSeatStats = (a: Partial<SeatStats>, b: Partial<SeatStats>) =>
  combine(a, b, (x, y) => x + y)
export const subtractSeatStats = (a: Partial<SeatStats>, b: Partial<SeatStats>) =>
  combine(a, b, (x, y) => x - y)
export const maxSeatStats = (a: Partial<SeatStats>, b: Partial<SeatStats>) =>
  combine(a, b, Math.max)

/**
 * One action into a player's counters. `facingBet`: there was something to
 * call. Hands played (`vpipHands`) are the caller's to count, once a hand.
 */
export function recordAction(
  stats: SeatStats,
  action: ActionType,
  at: { postflop: boolean; facingBet: boolean },
): void {
  // Swapping cards at a draw table is not a betting action.
  if (action === 'draw') return
  const aggressive = action === 'bet' || action === 'raise'
  if (at.facingBet) stats.betsFaced++
  if (action === 'fold' && at.facingBet) stats.foldsToBet++
  if (action === 'call') stats.calls++
  if (aggressive) stats.raises++
  if (!at.postflop) return
  stats.postActions++
  if (aggressive) stats.postBets++
  if (at.facingBet) stats.postBetsFaced++
  if (action === 'fold' && at.facingBet) stats.postFolds++
}

const FULL_DECK: Card[] = RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit })))
const cardKey = (card: Card) => `${card.rank}${card.suit}`

/**
 * Whether a hand turned over at showdown was a bluff: the player bet or raised
 * the turn or the river, and what they showed beats fewer than half of the
 * hands somebody could hold on that board, counted over every two cards left.
 * Null when there is nothing to judge: they never bet late, they folded, or
 * the hand is not Hold'em with a full board.
 *
 * Judged on the final board, as the table sees it: a draw that got there shows
 * up as a hand, one that missed as a bluff. Only hands that reach showdown
 * count, which is all anybody at a table ever sees.
 */
export function shownBluff(hand: HandState, playerId: string): boolean | null {
  if (!hand.result?.showdown || hand.variant !== 'holdem' || hand.community.length !== 5)
    return null
  const player = hand.players.find((p) => p.id === playerId)
  if (!player || player.status === 'folded' || player.status === 'out') return null
  if (player.hole.length !== 2) return null
  const betLate = (hand.actions ?? []).some(
    (a) =>
      a.playerId === playerId &&
      (a.street === 'turn' || a.street === 'river') &&
      (a.type === 'bet' || a.type === 'raise'),
  )
  if (!betLate) return null
  const used = new Set([...player.hole, ...hand.community].map(cardKey))
  const rest = FULL_DECK.filter((card) => !used.has(cardKey(card)))
  const mine = rankHoldem(player.hole, hand.community)
  let beaten = 0
  let all = 0
  for (let i = 0; i < rest.length; i++) {
    for (let j = i + 1; j < rest.length; j++) {
      const theirs = rankHoldem([rest[i], rest[j]], hand.community)
      beaten += mine > theirs ? 1 : mine === theirs ? 0.5 : 0
      all++
    }
  }
  return beaten / all < 0.5
}

/** A finished hand into everybody's counters: who showed down, and what their late bets were. */
export function recordShowdown(statsFor: (id: string) => SeatStats, hand: HandState): void {
  if (!hand.result?.showdown) return
  for (const p of hand.players) {
    if (p.status === 'folded' || p.status === 'out') continue
    const stats = statsFor(p.id)
    stats.showdowns++
    const bluff = shownBluff(hand, p.id)
    if (bluff === null) continue
    stats.shownBets++
    if (bluff) stats.shownBluffs++
  }
}

/** Hands observed before reads are worth showing. */
export const READS_MIN_HANDS = 8

export interface Read {
  label: string
  /** 0..1 — drives the quiet bar next to the label. A typical player sits mid-bar. */
  strength: number
  /** The count behind the label, in words: "Plays 14% of 212 hands". */
  detail: string
}

interface ReadSpec {
  /** A typical player's rate: where the read starts, and the middle of the bar. */
  typical: number
  /** How many observations of "typical" the rate is shrunk toward. */
  prior: number
  /** Observations before the read is shown at all. */
  min: number
  /** Over `high` reads as the first label, under `low` as the last. */
  high: number
  low: number
  labels: readonly [high: string, middle: string, low: string]
}

/** The bands, against the cast's measured spread (`pnpm persona-stats`). */
const SPECS = {
  // Enters 10% to 43% of pots, six-handed. Hands are the cheapest thing to
  // watch and the easiest to misread (an orbit of bad cards is one time in
  // ten), so this prior is the heaviest.
  hands: {
    typical: 0.25,
    prior: 30,
    min: READS_MIN_HANDS,
    high: 0.32,
    low: 0.19,
    labels: ['Plays a lot of hands', 'Picks their spots', 'Waits for real hands'],
  },
  // Bets or raises 18% to 44% of its actions after the flop.
  betting: {
    typical: 0.3,
    prior: 20,
    min: 12,
    high: 0.36,
    low: 0.23,
    labels: [
      'Keeps betting after the flop',
      'Mixes betting and checking',
      'Mostly checks and calls',
    ],
  },
  // Folds to 37% to 59% of the bets it faces after the flop.
  folding: {
    typical: 0.48,
    prior: 20,
    min: 8,
    high: 0.54,
    low: 0.41,
    labels: ['Folds under pressure', 'Gives up a fair share', 'Hard to push off a hand'],
  },
  // 0% to 41% of the hands it shows after a late bet are bluffs, about two
  // such hands in a hundred dealt: the rarest read, so the lightest prior.
  bluffing: {
    typical: 0.17,
    prior: 5,
    min: 10,
    high: 0.25,
    low: 0.09,
    labels: ['Often caught bluffing', 'Caught bluffing now and then', 'Has it when they bet'],
  },
} as const satisfies Record<string, ReadSpec>

function read(spec: ReadSpec, hits: number, chances: number, detail: string): Read | null {
  if (chances < spec.min) return null
  const rate = (hits + spec.typical * spec.prior) / (chances + spec.prior)
  return {
    label: rate > spec.high ? spec.labels[0] : rate < spec.low ? spec.labels[2] : spec.labels[1],
    strength: Math.min(1, rate / (2 * spec.typical)),
    detail,
  }
}

const percent = (hits: number, chances: number) => `${Math.round((100 * hits) / chances)}%`

/**
 * Up to four plain-English reads, or null while there's too little to go on.
 * Each read needs its own minimum sample so early noise doesn't mislead: the
 * first is about before the flop, the rest about after it.
 */
export function deriveReads(stats: Partial<SeatStats> | undefined): Read[] | null {
  if (!stats) return null
  const s = fillSeatStats(stats)
  if (s.handsDealt < READS_MIN_HANDS) return null
  return [
    // How many hands do they play?
    read(
      SPECS.hands,
      s.vpipHands,
      s.handsDealt,
      `Plays ${percent(s.vpipHands, s.handsDealt)} of ${s.handsDealt.toLocaleString('en-GB')} hands`,
    ),
    // Once in a hand, do they bet it?
    read(
      SPECS.betting,
      s.postBets,
      s.postActions,
      `Bets or raises ${percent(s.postBets, s.postActions)} of ${s.postActions.toLocaleString('en-GB')} moves after the flop`,
    ),
    // Do they fold when bet at?
    read(
      SPECS.folding,
      s.postFolds,
      s.postBetsFaced,
      `Folds to ${percent(s.postFolds, s.postBetsFaced)} of ${s.postBetsFaced.toLocaleString('en-GB')} bets after the flop`,
    ),
    // When they bet late and had to show, what was it?
    read(
      SPECS.bluffing,
      s.shownBluffs,
      s.shownBets,
      `${s.shownBluffs} of ${s.shownBets.toLocaleString('en-GB')} hands shown after a late bet were bluffs`,
    ),
  ].filter((r): r is Read => r !== null)
}
