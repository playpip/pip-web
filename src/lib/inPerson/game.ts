// A game played in person: real cards on a real table, with a phone in the
// middle that knows whose turn it is, what it costs, and what is in the pot.
//
// The betting is the poker engine's, all of it: blinds, turn order, minimum
// raises, side pots, odd chips. The one thing the engine normally knows and
// this cannot is the cards, so two jobs are handed back to the people: turning
// the board over when told, and saying who won at a showdown. The engine still
// deals itself a deck, because a hand needs one to run, but nothing here ever
// reads those cards, and what it paid out on them is taken back before anyone
// sees it (`withoutPayouts`).
//
// Pure and deterministic, like the engine: the clock is passed in.

import { LEVEL_MULTIPLIERS } from '@/config/blinds'
import { createDeck } from '@/lib/poker/cards'
import {
  applyAction,
  legalActions,
  potSize,
  splitChips,
  startHand,
  type Action,
  type HandState,
  type LegalActions,
  type Player,
} from '@/lib/poker/engine'

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 10

export interface LiveSetup {
  names: string[]
  /** What everybody starts with, and what a rebuy buys. */
  stack: number
  smallBlind: number
  bigBlind: number
  /** Minutes between blind rises; 0 keeps them where they are. */
  raiseEvery: number
  rebuys: boolean
}

export interface LivePlayer {
  id: string
  name: string
  stack: number
  sittingOut: boolean
}

export interface LiveAward {
  amount: number
  winners: string[]
  /** Nobody else could win it: an uncalled bet coming back. */
  returned?: boolean
}

export type LiveStep =
  /** Shuffle, blinds in, two cards each. */
  | { type: 'deal' }
  /** Somebody's turn to bet. */
  | { type: 'act' }
  /** Turn board cards over, `count` of them. */
  | { type: 'board'; count: 1 | 3 }
  /** Say who won `pot` (an index into the hand's pots, 0 the main one). */
  | { type: 'showdown'; pot: number; awards: LiveAward[] }
  /** The hand is over and the chips have moved. */
  | { type: 'result'; awards: LiveAward[] }

export interface LiveGame {
  setup: LiveSetup
  /** In seat order, clockwise. */
  players: LivePlayer[]
  dealerId: string
  handNumber: number
  /** Index into LEVEL_MULTIPLIERS. */
  level: number
  levelStartedAt: number
  hand: HandState
  /** Board cards the table has turned over so far. */
  shown: number
  step: LiveStep
}

// --- starting --------------------------------------------------------------

export function newGame(setup: LiveSetup, now: number): LiveGame {
  if (setup.names.length < MIN_PLAYERS || setup.names.length > MAX_PLAYERS) {
    throw new Error('A game needs two to ten players')
  }
  const players = setup.names.map((name, i) => ({
    id: `p${i + 1}`,
    name: name.trim() || `Player ${i + 1}`,
    stack: setup.stack,
    sittingOut: false,
  }))
  return deal(
    { setup, players, dealerId: players[0].id, handNumber: 1, level: 0, levelStartedAt: now },
    now,
  )
}

type Between = Omit<LiveGame, 'hand' | 'shown' | 'step'>

export const isPlaying = (p: LivePlayer): boolean => p.stack > 0 && !p.sittingOut

export function blindsFor(setup: LiveSetup, level: number) {
  const by = LEVEL_MULTIPLIERS[level]
  return { smallBlind: setup.smallBlind * by, bigBlind: setup.bigBlind * by }
}

/** When the blinds are next due to rise, or null if they never will again. */
export function blindsDueAt(game: Between): number | null {
  if (!game.setup.raiseEvery || game.level >= LEVEL_MULTIPLIERS.length - 1) return null
  return game.levelStartedAt + game.setup.raiseEvery * 60_000
}

function deal(game: Between, now: number): LiveGame {
  // One level at most, and only ever between hands. A phone put away over
  // dinner comes back one level up rather than at the top of the ladder.
  const due = blindsDueAt(game)
  const risen = due !== null && now >= due
  const level = risen ? game.level + 1 : game.level

  const seats = game.players.filter(isPlaying)
  const hand = startHand({
    seats: seats.map(({ id, name, stack }) => ({ id, name, stack })),
    buttonIndex: seats.findIndex((p) => p.id === game.dealerId),
    ...blindsFor(game.setup, level),
    // Never read: see the top of the file.
    deck: createDeck(),
  })
  return {
    ...game,
    level,
    levelStartedAt: risen ? now : game.levelStartedAt,
    hand: withoutPayouts(hand),
    shown: 0,
    step: { type: 'deal' },
  }
}

/** Take back what the engine paid on cards nobody was dealt. */
function withoutPayouts(hand: HandState): HandState {
  const result = hand.result
  if (!result?.showdown) return hand
  return {
    ...hand,
    players: hand.players.map((p) => ({ ...p, stack: p.stack - (result.payouts[p.id] ?? 0) })),
    result: { showdown: true, payouts: {}, potsAwarded: [] },
  }
}

// --- the hand --------------------------------------------------------------

/** Whoever the phone is waiting on to bet, or null. */
export function toAct(game: LiveGame): Player | null {
  return game.step.type === 'act' ? (game.hand.players[game.hand.toActIndex] ?? null) : null
}

/**
 * What the player to act may do.
 *
 * The engine's answer, less two raises a table would not allow. A player who
 * has already acted is only back in because somebody went all-in for less than
 * a full raise, which does not reopen the betting. And with everybody else
 * all-in there is nobody left to raise.
 */
export function liveLegal(game: LiveGame): LegalActions | null {
  const player = toAct(game)
  const legal = player && legalActions(game.hand)
  if (!legal) return null
  const opponents = game.hand.players.some((p) => p !== player && p.status === 'active')
  return player.hasActed || !opponents ? { ...legal, canRaise: false, canBet: false } : legal
}

export function act(game: LiveGame, action: Action): LiveGame {
  const legal = liveLegal(game)
  if (!legal) throw new Error('No player to act')
  if (action.type === 'raise' && !legal.canRaise) throw new Error('Cannot raise here')
  if (action.type === 'bet' && !legal.canBet) throw new Error('Cannot bet here')
  return advance({ ...game, hand: withoutPayouts(applyAction(game.hand, action)) })
}

/** The cards are out, whether that was the deal or the board. */
export function dealt(game: LiveGame): LiveGame {
  if (game.step.type === 'deal') return advance(game)
  if (game.step.type === 'board') {
    return advance({ ...game, shown: game.shown + game.step.count })
  }
  throw new Error('Nothing to deal')
}

/** What the table does next, given where the engine has got to. */
function advance(game: LiveGame): LiveGame {
  const { hand, shown } = game
  if (hand.community.length > shown) {
    return { ...game, step: { type: 'board', count: shown === 0 ? 3 : 1 } }
  }
  if (!hand.result) return { ...game, step: { type: 'act' } }
  if (!hand.result.showdown) return finish(game, hand.result.potsAwarded)
  return nextPot(game, hand.pots.length - 1, [])
}

// --- the showdown ----------------------------------------------------------

/** Side pots first and the main pot last, as a dealer pushes them. */
function nextPot(game: LiveGame, from: number, awards: LiveAward[]): LiveGame {
  for (let i = from; i >= 0; i--) {
    const { amount, eligible } = game.hand.pots[i]
    if (eligible.length > 1) return { ...game, step: { type: 'showdown', pot: i, awards } }
    awards = [...awards, { amount, winners: [...eligible], returned: true }]
  }
  const hand = structuredClone(game.hand)
  for (const award of awards) {
    for (const [share, id] of splitChips(award.amount, award.winners, hand)) {
      hand.players.find((p) => p.id === id)!.stack += share
    }
  }
  return finish({ ...game, hand }, awards)
}

/** Whoever won the pot being asked about; more than one splits it. */
export function award(game: LiveGame, winners: string[]): LiveGame {
  if (game.step.type !== 'showdown') throw new Error('No pot to award')
  const { pot, awards } = game.step
  const { amount, eligible } = game.hand.pots[pot]
  const unique = [...new Set(winners)]
  if (unique.length === 0 || !unique.every((id) => eligible.includes(id))) {
    throw new Error('That player cannot win this pot')
  }
  return nextPot(game, pot - 1, [...awards, { amount, winners: unique }])
}

function finish(game: LiveGame, awards: LiveAward[]): LiveGame {
  const stacks = new Map(game.hand.players.map((p) => [p.id, p.stack]))
  return {
    ...game,
    players: game.players.map((p) => ({ ...p, stack: stacks.get(p.id) ?? p.stack })),
    step: { type: 'result', awards },
  }
}

// --- between hands ---------------------------------------------------------

export const canDealNext = (game: LiveGame): boolean =>
  game.step.type === 'result' && game.players.filter(isPlaying).length >= MIN_PLAYERS

/** The last player with chips, once there is only one. */
export function winner(game: LiveGame): LivePlayer | null {
  if (game.step.type !== 'result') return null
  const left = game.players.filter((p) => p.stack > 0)
  return left.length === 1 ? left[0] : null
}

export function nextDealer(game: LiveGame): LivePlayer {
  const from = game.players.findIndex((p) => p.id === game.dealerId)
  for (let i = 1; i <= game.players.length; i++) {
    const p = game.players[(from + i) % game.players.length]
    if (isPlaying(p)) return p
  }
  return game.players[from]
}

export function nextHand(game: LiveGame, now: number): LiveGame {
  if (!canDealNext(game)) throw new Error('Cannot deal the next hand')
  return deal({ ...game, dealerId: nextDealer(game).id, handNumber: game.handNumber + 1 }, now)
}

function betweenHands(game: LiveGame): void {
  if (game.step.type !== 'result') throw new Error('Wait for the hand to finish')
}

export function rebuy(game: LiveGame, id: string): LiveGame {
  betweenHands(game)
  if (!game.setup.rebuys) throw new Error('No rebuys in this game')
  return {
    ...game,
    players: game.players.map((p) =>
      p.id === id && p.stack === 0 ? { ...p, stack: game.setup.stack, sittingOut: false } : p,
    ),
  }
}

export function setSittingOut(game: LiveGame, id: string, sittingOut: boolean): LiveGame {
  betweenHands(game)
  return { ...game, players: game.players.map((p) => (p.id === id ? { ...p, sittingOut } : p)) }
}

/** Somebody turned up late. They sit down in the last seat with a full stack. */
export function addPlayer(game: LiveGame, name: string): LiveGame {
  betweenHands(game)
  if (game.players.length >= MAX_PLAYERS) throw new Error('The table is full')
  const n = game.players.length + 1
  const player = {
    id: `p${n}`,
    name: name.trim() || `Player ${n}`,
    stack: game.setup.stack,
    sittingOut: false,
  }
  return { ...game, players: [...game.players, player] }
}

// --- reading it ------------------------------------------------------------

/** The dealer and the blinds of the hand being played, by player id. */
export function positions(game: LiveGame): { dealer: string; small: string; big: string } {
  const { players, buttonIndex } = game.hand
  const at = (n: number) => players[(buttonIndex + n) % players.length].id
  // Heads-up, the dealer is the small blind.
  return players.length === 2
    ? { dealer: at(0), small: at(0), big: at(1) }
    : { dealer: at(0), small: at(1), big: at(2) }
}

/** Chips in the middle, or nothing once they have been won. */
export const livePot = (game: LiveGame): number =>
  game.step.type === 'result' ? 0 : potSize(game.hand)

/** The betting is over with cards still to come, so the hands go face up. */
export const runningOut = (game: LiveGame): boolean =>
  game.step.type === 'board' && game.hand.result !== null

export interface Sides<T> {
  bottom: T[]
  left: T[]
  top: T[]
  right: T[]
}

/**
 * Seats along each edge of the phone, by player count: bottom, left, top, right.
 * The screen is always on its side, so the long edges take the crowd.
 */
const EDGES: Record<number, [number, number, number, number]> = {
  2: [1, 0, 1, 0],
  3: [1, 1, 0, 1],
  4: [1, 1, 1, 1],
  5: [1, 1, 2, 1],
  6: [2, 1, 2, 1],
  7: [2, 1, 3, 1],
  8: [3, 1, 3, 1],
  9: [3, 1, 4, 1],
  10: [4, 1, 4, 1],
}

/**
 * Where everybody sits around the phone. Clockwise from the bottom edge as you
 * look down at it, so the names go round the screen the way the deal goes
 * round the table. Each edge is listed clockwise too.
 */
export function around<T>(seats: readonly T[]): Sides<T> {
  const [bottom, left, top] = EDGES[seats.length] ?? EDGES[MAX_PLAYERS]
  return {
    bottom: seats.slice(0, bottom),
    left: seats.slice(bottom, bottom + left),
    top: seats.slice(bottom + left, bottom + left + top),
    right: seats.slice(bottom + left + top),
  }
}

/** How far round each edge is, clockwise from the bottom, as the deal goes. */
const QUARTERS: Record<keyof Sides<unknown>, number> = { bottom: 0, left: 90, top: 180, right: 270 }

/**
 * The angle that turns the middle of the phone to face an edge, coming from
 * `from`. It goes on past a full turn rather than unwinding, so it follows the
 * betting round the table; a quarter back (an undo) is a quarter back. Halfway
 * is always forwards.
 */
export function turnTo(from: number, edge: keyof Sides<unknown>): number {
  const ahead = (((QUARTERS[edge] - from) % 360) + 360) % 360
  return from + (ahead > 180 ? ahead - 360 : ahead)
}
