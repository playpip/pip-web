// A multiplayer table, as a pure reducer.
//
// **The room server runs this; nothing else decides a hand.** The Durable
// Object in `rooms/` holds one `RoomState`, passes every message and every
// alarm through the functions here, and sends each player `viewFor` the
// result. Keeping the whole table in one serialisable value with no clock and
// no I/O is what lets it be tested here in AVA and stored between messages
// (a hibernating object loses its memory, never its storage).
//
// A slow room (`kind: 'slow'`) is a private room for friends who cannot sit
// down together: turns measured in hours that skip each player's quiet hours,
// moves set ahead of your turn, and an ending the host picks. See `slow.ts`.
//
// It is a sit-and-go, the same shape as the ladder: everyone buys in for the
// same stack, the blinds rise on the venue's schedule, and the last player
// with chips takes the prize. The prize is the buy-in times the seats dealt
// in, bots included, exactly as a ladder table's is.
//
// Time comes in as `now` and leaves as `dueAt`: every transition says when the
// next thing happens (a turn running out, a bot thinking, the next deal) and
// the server sets one alarm for it. See `tick`.

import { draftCast, profileFor } from '@/config/cast'
import { HANDS_PER_LEVEL, blindsAt } from '@/config/blinds'
import { VENUES, type Venue } from '@/config/venues'
import type { AvatarSpec } from '@/lib/avatar'
import type { Rng } from '@/lib/poker/cards'
import {
  applyAction,
  isHandComplete,
  legalActions,
  startHand,
  type Action,
  type HandState,
} from '@/lib/poker/engine'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import {
  createTableMemory,
  observeAction,
  observeHandEnd,
  type TableMemory,
} from '@/lib/poker/ai/memory'
import { BOT_ALONE_MS, botThinkMs, fillPlayers } from './players'
import {
  DEFAULT_ENDING,
  DEFAULT_MOVE_HOURS,
  DEFAULT_SLOW_SEATS,
  ENDING_HANDS,
  MOVE_HOURS,
  SLOW_SEATS,
  endingReached,
  placesByChips,
  slowDeadline,
  type MoveHours,
  type PreAction,
  type Quiet,
  type SlowEnding,
} from './slow'

/**
 * The seats a private room's host may set. Eight, a full ring, is the felt's
 * limit (lib/tableSeats `FELT_COMPACT_FULL`). Quick match uses the venue's own count.
 */
export const ROOM_SEATS = [2, 3, 4, 5, 6, 7, 8] as const
export const MAX_ROOM_SEATS = 8
/** A new private room's seats until the host says otherwise: short-handed, as before. */
export const DEFAULT_ROOM_SEATS = 6
/**
 * The most seats a room hosted without the membership may have (Will,
 * 2026-11-02). Such a room also has no camera or voice (`mediaAllowed`).
 */
export const FREE_ROOM_SEATS = 4

/** How long a connected player has to act. */
export const TURN_MS = 30_000
/**
 * How long a player who is not there gets: disconnected, or timed out twice
 * running. Long enough for a phone to come back from the lock screen, short
 * enough that the table is not held hostage by an empty chair.
 */
export const AWAY_TURN_MS = 8_000
/** The pause after a hand, before the next deal. Longer when cards were shown. */
export const NEXT_HAND_MS = 2_800
export const SHOWDOWN_HAND_MS = 5_000
/** A quick-match table waits this long for everyone it matched to connect. */
export const QUICK_START_MS = 15_000
/** A room nobody has started, or a finished one, is cleared after this. */
export const IDLE_EXPIRE_MS = 2 * 60 * 60 * 1000
export const FINISHED_EXPIRE_MS = 30 * 60 * 1000
/**
 * A live table nobody has open stops dealing and waits this long for one of
 * them to come back, then closes. Without it, a table everybody walked away
 * from dealt on by itself forever on the away clock.
 */
export const EMPTY_HOLD_MS = 10 * 60 * 1000
/** Timeouts in a row before a player is treated as away. */
export const AWAY_AFTER_TIMEOUTS = 2
/**
 * Slow games: moves missed in a row before a player is out of the game (Will,
 * 2026-11-29). Nobody plays for anybody; a miss checks or folds so the hand
 * can go on, and the last one takes them off the table like the `out` rule.
 * The hour clock allows more, since two missed hours is only an afternoon.
 */
export function slowMissesAllowed(moveHours: number | undefined): number {
  return (moveHours ?? DEFAULT_MOVE_HOURS) === 1 ? 4 : 2
}
/** A move set ahead of time is made this long after the turn reaches it, so it can be seen. */
export const PRE_MS = 350
/** A slow game nobody has started is cleared after three days; a finished one shows for a week. */
export const SLOW_IDLE_EXPIRE_MS = 3 * 24 * 60 * 60 * 1000
export const SLOW_FINISHED_EXPIRE_MS = 7 * 24 * 60 * 60 * 1000
/** Finished hands a slow game keeps, for the catch-up. */
export const SLOW_HISTORY = 10

export type RoomKind = 'private' | 'quick' | 'slow'

/** How fast the blinds climb. `flat` never moves them. */
export type BlindSpeed = 'slow' | 'normal' | 'turbo' | 'flat'
/**
 * What standing up mid-game means. `keep-seat`: the seat and chips stay, their
 * hands are folded, and they can come back. `out`: they are eliminated after
 * the hand in progress and their chips leave the table.
 */
export type LeavingRule = 'keep-seat' | 'out'

/** What a private room's host can set before the deal. Quick match uses the defaults. */
export interface RoomSettings {
  seats: number
  /** Starting chips as a multiple of the buy-in. The prize is the buy-in times the seats either way. */
  depth: 1 | 2 | 3
  blinds: BlindSpeed
  turnSeconds: 15 | 30 | 60
  leaving: LeavingRule
  /**
   * Whether the chips come from the Roll. Off, it is a game for fun: nobody
   * pays the buy-in and nobody is paid a prize, and the stake only sets the
   * chips and the blinds.
   */
  forRoll: boolean
  /** Slow games: hours a player has for each move, outside their quiet hours. */
  moveHours?: MoveHours
  /** Slow games: how the game ends. */
  ending?: SlowEnding
}

export const DEFAULT_SETTINGS: Omit<RoomSettings, 'seats'> = {
  depth: 1,
  blinds: 'normal',
  turnSeconds: 30,
  leaving: 'keep-seat',
  forRoll: true,
}
export type RoomPhase = 'lobby' | 'playing' | 'finished' | 'closed'
export type DueKind = 'turn' | 'bot' | 'next-hand' | 'start' | 'expire' | 'pre'

export interface RoomPlayer {
  /** The seat's id, and the engine's player id. Never the account id. */
  id: string
  /** The account behind a person. Null for a bot. */
  userId: string | null
  name: string
  avatar: AvatarSpec
  /** An avatar ring id (config/cosmetics), drawn round a person's face. */
  ring: string | null
  /** A person's Pip Rating, when the table may show it (rooms/src/rating.ts). */
  rating?: number
  /** The flair after a person's name (config/flairs), when they wear one. */
  flair?: string
  bot: boolean
  /** Which cast character a bot is. Absent on a quick-match stranger. */
  characterId?: string
  ai?: AiProfile
  /** Chips between hands. During a hand the live stack is on `hand`. */
  stack: number
  connected: boolean
  /** Left the table on purpose: their turns are taken for them at once. */
  left: boolean
  /** Turns run out in a row. Reset whenever they act. */
  timeouts: number
  /**
   * Slow games: moves missed in a row. Reset only by a move of their own (one
   * set ahead counts); opening the game does not. `slowMissesAllowed` of them
   * and they are out.
   */
  missed?: number
  /**
   * The hand (`handIndex`) in which the server last made a move for them
   * because their time ran out. That hand is not rated for them.
   */
  movedFor?: number
  /** Where they finished, once they have. */
  place: number | null
  /** Out after the hand in progress: they left under the `out` rule, or the host removed them. */
  standing?: boolean
  /** Slow games: they left on purpose, so the game is off their Home from then on. */
  quit?: boolean
  /** Slow games: the hours their clock stops for. */
  quiet?: Quiet
  /** A move set ahead of their turn. Seen by nobody else. */
  pre?: PreAction
  /** Slow games: how far they have watched, for the catch-up. */
  seen?: { hand: number; actions: number }
}

export interface RoomState {
  code: string
  kind: RoomKind
  /** Who may start a private room and add bots to it. */
  hostUserId: string | null
  venueId: string
  buyIn: number
  startingStack: number
  smallBlind: number
  bigBlind: number
  handsPerLevel?: number
  maxSeats: number
  /** Quick match: the accounts the matchmaker put at this table. */
  reserved: string[]
  /** Accounts the host removed. They cannot come back to this room. */
  banned: string[]
  /**
   * Who has blocked whom, by account: blocker → blocked. The host's standing
   * blocks are loaded when the room opens, so somebody the host blocked cannot
   * join; anybody's block at the table stops camera and voice between the two.
   */
  blocks: Record<string, string[]>
  settings: RoomSettings
  /**
   * Hosted without the membership: at most `FREE_ROOM_SEATS` seats, and no
   * camera or voice. Decided once, when the room is opened. Absent on a room
   * opened before 2026-11-02, which keeps what it was opened with.
   */
  freeHost?: true
  /**
   * On the open tables list on Multiplayer, for anybody to join, until it is
   * dealt or full (Will, 2026-11-23). Decided once, when the room is opened.
   * Strangers sit down at it, so it has no camera or voice (`mediaAllowed`).
   */
  listed?: true
  phase: RoomPhase
  players: RoomPlayer[]
  hand: HandState | null
  /** Hands dealt so far. */
  handIndex: number
  blindLevel: number
  buttonId: string | null
  /** Set when the game starts: the buy-in times the seats dealt in. */
  prize: number
  startedAt: number | null
  memory: TableMemory
  dueAt: number | null
  dueKind: DueKind | null
  /**
   * When the current person's turn began, so a turn clock decided again
   * mid-turn counts from there. Absent on a room stored before it existed.
   */
  turnFrom?: number
  /** Bumped on every change, so a client can tell a stale message. */
  version: number
  /** Next seat id to hand out. */
  nextSeat: number
  /** Slow games: the last few finished hands, deck removed, for the catch-up. */
  history?: { index: number; hand: HandState }[]
}

/** Who is asking to sit down. Name and face come from their own profile. */
export interface Joiner {
  userId: string
  name: string
  avatar: AvatarSpec
  ring: string | null
  /**
   * Their Pip Rating as the table may show it, or null when it may not
   * (rooms/src/rating.ts). Left out by a caller that did not ask.
   */
  rating?: number | null
  /** The flair after their name, or null for none. Left out by a caller that did not ask. */
  flair?: string | null
  /** Their quiet hours, which a slow game's clock skips. */
  quiet?: Quiet
}

export type RoomError =
  | 'full'
  | 'started'
  | 'not-invited'
  | 'not-host'
  | 'not-your-turn'
  | 'illegal'
  | 'too-few'
  | 'not-seated'
  | 'closed'
  | 'kicked'
  | 'bad-settings'

export type Result = { ok: true; state: RoomState } | { ok: false; error: RoomError }

const ok = (state: RoomState): Result => ({ ok: true, state })
const fail = (error: RoomError): Result => ({ ok: false, error })

/** Rooms a host runs: they set the rules, start the game and can remove people. */
export function hosted(state: Pick<RoomState, 'kind'>): boolean {
  return state.kind === 'private' || state.kind === 'slow'
}

/**
 * Whether camera and voice pass at this table: the rooms friends share by
 * code, when the host has the membership. Never at quick match, and never at
 * an open table, where anybody can sit down.
 */
export function mediaAllowed(state: Pick<RoomState, 'kind' | 'freeHost' | 'listed'>): boolean {
  return hosted(state) && !state.freeHost && !state.listed
}

/** The most seats this room's host may set. */
export function seatCap(state: Pick<RoomState, 'freeHost'>): number {
  return state.freeHost ? FREE_ROOM_SEATS : MAX_ROOM_SEATS
}

function finishedExpiry(state: RoomState, now: number): number {
  return now + (state.kind === 'slow' ? SLOW_FINISHED_EXPIRE_MS : FINISHED_EXPIRE_MS)
}

/** The ladder rungs a room can be played at. Hold'em only: the stake is the venue. */
export function roomVenue(venueId: string): Venue | undefined {
  return VENUES.find((v) => v.id === venueId)
}

export function createRoom(opts: {
  code: string
  kind: RoomKind
  venue: Venue
  host?: Joiner
  reserved?: string[]
  /** Accounts the host has blocked before, from their account. */
  hostBlocks?: string[]
  /** Hosted without the membership: fewer seats, no camera or voice. */
  freeHost?: boolean
  /** On the open tables list, for anybody to join. */
  listed?: boolean
  now: number
}): RoomState {
  const { venue, now } = opts
  const slow = opts.kind === 'slow'
  const freeHost = Boolean(opts.freeHost) && opts.kind !== 'quick'
  const listed = Boolean(opts.listed) && opts.kind !== 'quick'
  const seats =
    opts.kind === 'quick'
      ? venue.seats
      : slow
        ? DEFAULT_SLOW_SEATS
        : freeHost
          ? Math.min(DEFAULT_ROOM_SEATS, FREE_ROOM_SEATS)
          : DEFAULT_ROOM_SEATS
  let state: RoomState = {
    code: opts.code,
    kind: opts.kind,
    hostUserId: opts.host?.userId ?? null,
    venueId: venue.id,
    buyIn: venue.buyIn,
    startingStack: venue.startingStack ?? venue.buyIn,
    smallBlind: venue.smallBlind,
    bigBlind: venue.bigBlind,
    handsPerLevel: venue.handsPerLevel,
    maxSeats: seats,
    reserved: opts.reserved ?? [],
    banned: [],
    blocks: opts.host && opts.hostBlocks?.length ? { [opts.host.userId]: opts.hostBlocks } : {},
    settings: {
      ...DEFAULT_SETTINGS,
      seats,
      ...(slow ? { moveHours: DEFAULT_MOVE_HOURS, ending: DEFAULT_ENDING } : {}),
    },
    ...(freeHost ? { freeHost: true as const } : {}),
    ...(listed ? { listed: true as const } : {}),
    phase: 'lobby',
    players: [],
    hand: null,
    handIndex: 0,
    blindLevel: 0,
    buttonId: null,
    prize: 0,
    startedAt: null,
    memory: createTableMemory(),
    dueAt: null,
    dueKind: null,
    version: 0,
    nextSeat: 0,
    ...(slow ? { history: [] } : {}),
  }
  if (opts.host) state = seat(state, opts.host)
  return schedule(
    state,
    opts.kind === 'quick'
      ? now + QUICK_START_MS
      : now + (slow ? SLOW_IDLE_EXPIRE_MS : IDLE_EXPIRE_MS),
    opts.kind === 'quick' ? 'start' : 'expire',
  )
}

function seat(state: RoomState, j: Joiner): RoomState {
  const player: RoomPlayer = {
    id: `p${state.nextSeat}`,
    userId: j.userId,
    name: j.name,
    avatar: j.avatar,
    ring: j.ring,
    bot: false,
    stack: state.startingStack,
    connected: true,
    left: false,
    timeouts: 0,
    place: null,
    ...(typeof j.rating === 'number' ? { rating: j.rating } : {}),
    ...(typeof j.flair === 'string' ? { flair: j.flair } : {}),
    ...(j.quiet ? { quiet: j.quiet } : {}),
  }
  return { ...state, players: [...state.players, player], nextSeat: state.nextSeat + 1 }
}

function schedule(state: RoomState, dueAt: number | null, dueKind: DueKind | null): RoomState {
  return { ...state, dueAt, dueKind, version: state.version + 1 }
}

export function playerFor(state: RoomState, userId: string): RoomPlayer | undefined {
  return state.players.find((p) => p.userId === userId)
}

/**
 * Sit somebody down, or welcome them back.
 *
 * Somebody already seated is a reconnect, at any phase: their seat, stack and
 * cards are where they left them, which is the whole of what makes a phone
 * locking mid-hand survivable. Anybody new can only sit down before the deal.
 *
 * A slow game deals itself the moment its last seat fills, so a host can send
 * the code and go: nobody has to be there to press Deal. `rng` deals it.
 */
export function join(state: RoomState, j: Joiner, now: number, rng?: Rng): Result {
  if (state.phase === 'closed') return fail('closed')
  if (state.banned.includes(j.userId)) return fail('kicked')
  // Somebody the host has blocked is told the same as somebody removed: no more.
  if (state.hostUserId && state.blocks[state.hostUserId]?.includes(j.userId)) {
    return fail('kicked')
  }
  const existing = playerFor(state, j.userId)
  if (existing) {
    const players = state.players.map((p) =>
      p.userId === j.userId
        ? {
            ...p,
            connected: true,
            // Somebody who is out after this hand comes back to watch, not to play.
            left: p.standing ? p.left : false,
            timeouts: 0,
            // Name and face can change in the lobby; once dealt, the table
            // keeps the one everybody has been looking at.
            ...(state.phase === 'lobby' ? { name: j.name, avatar: j.avatar, ring: j.ring } : {}),
            // Quiet hours are kept up to date whenever they open the game.
            ...(j.quiet ? { quiet: j.quiet } : {}),
            // So is the rating beside their name: read again each time they
            // come back, and taken away if it may no longer be shown.
            ...(j.rating !== undefined ? { rating: j.rating ?? undefined } : {}),
            // And the flair, the same way.
            ...(j.flair !== undefined ? { flair: j.flair ?? undefined } : {}),
          }
        : p,
    )
    const next = { ...state, players }
    // Back at a table that stopped dealing because nobody had it open.
    if (held(state)) return ok(schedule(next, now + NEXT_HAND_MS, 'next-hand'))
    return ok(state.phase === 'playing' ? retime(next, now) : bump(next))
  }
  if (state.phase !== 'lobby') return fail('started')
  if (state.kind === 'quick' && !state.reserved.includes(j.userId)) return fail('not-invited')
  if (state.players.length >= state.maxSeats) return fail('full')
  const next = seat(state, j)
  // The last matched player arriving starts a quick table without waiting.
  if (
    next.kind === 'quick' &&
    next.reserved.every((id) => next.players.some((p) => p.userId === id))
  ) {
    return ok(schedule(next, now, 'start'))
  }
  const ending = next.settings.ending
  const dateGone = ending?.kind === 'date' && ending.at <= now
  if (next.kind === 'slow' && rng && next.players.length >= next.maxSeats && !dateGone) {
    return ok(begin(next, now, rng))
  }
  return ok(bump(next))
}

function bump(state: RoomState): RoomState {
  return { ...state, version: state.version + 1 }
}

/** A socket closed. In the lobby the seat stays theirs until they leave on purpose. */
export function disconnect(state: RoomState, userId: string, now: number): RoomState {
  if (!playerFor(state, userId)) return state
  const players = state.players.map((p) => (p.userId === userId ? { ...p, connected: false } : p))
  const next = { ...state, players }
  return state.phase === 'playing' ? retime(next, now) : bump(next)
}

/**
 * Stand up on purpose.
 *
 * Before the deal it frees the seat. If it was the host's, the room passes to
 * whoever has been there longest, so a room is never left with nobody able to
 * start it. Once the game is on, the seat and chips stay (a sit-and-go has no
 * cashing out) and their turns are folded for them until they bust or come back.
 *
 * A slow game has no coming back to wait for: leaving one is always leaving
 * for good, as under the `out` rule, whatever the room's own rule says.
 */
export function leave(state: RoomState, userId: string, now: number): RoomState {
  const player = playerFor(state, userId)
  if (!player) return state
  if (state.phase === 'lobby') {
    const players = state.players.filter((p) => p.userId !== userId)
    const humans = players.filter((p) => !p.bot)
    const hostUserId = state.hostUserId === userId ? (humans[0]?.userId ?? null) : state.hostUserId
    // An empty private room with nobody left to start it is over.
    if (hosted(state) && humans.length === 0) {
      return schedule({ ...state, players: [], hostUserId: null }, now, 'expire')
    }
    return bump({ ...state, players, hostUserId })
  }
  const slow = state.kind === 'slow'
  const out = slow || state.settings.leaving === 'out'
  const players = state.players.map((p) =>
    p.userId === userId
      ? {
          ...p,
          left: true,
          connected: false,
          standing: p.standing || out,
          ...(slow ? { quit: true } : {}),
        }
      : p,
  )
  const next = { ...state, players }
  return state.phase === 'playing' ? retime(next, now) : bump(next)
}

/** The host closes the room for everybody. Only before the deal: after it, there is a game to finish. */
export function closeRoom(state: RoomState, userId: string): Result {
  if (!hosted(state) || state.hostUserId !== userId) return fail('not-host')
  if (state.phase !== 'lobby') return fail('started')
  return ok(schedule({ ...state, phase: 'closed' }, null, null))
}

/**
 * The host removes somebody. Before the deal the seat is freed; once it is
 * dealt they are folded through the hand in progress and then out, exactly as
 * if they had left under the `out` rule. Either way they cannot come back.
 */
export function kick(state: RoomState, userId: string, playerId: string, now: number): Result {
  if (!hosted(state) || state.hostUserId !== userId) return fail('not-host')
  const target = state.players.find((p) => p.id === playerId)
  if (!target || target.bot || !target.userId || target.userId === userId) return fail('illegal')
  const banned = [...state.banned, target.userId]
  if (state.phase === 'lobby') {
    return ok(bump({ ...state, banned, players: state.players.filter((p) => p.id !== playerId) }))
  }
  const players = state.players.map((p) =>
    p.id === playerId ? { ...p, left: true, connected: false, standing: true } : p,
  )
  const next = { ...state, banned, players }
  return ok(state.phase === 'playing' ? retime(next, now) : bump(next))
}

/**
 * Block another person at the table. From now on no camera or voice passes
 * between the two of you, whoever turns theirs on. It is private: they are
 * not told, and nothing else about the game changes.
 */
export function block(state: RoomState, userId: string, playerId: string): Result {
  const me = playerFor(state, userId)
  const target = state.players.find((p) => p.id === playerId)
  if (!me || !target || target.bot || !target.userId || target.userId === userId) {
    return fail('illegal')
  }
  const mine = state.blocks[userId] ?? []
  if (mine.includes(target.userId)) return ok(state)
  return ok(bump({ ...state, blocks: { ...state.blocks, [userId]: [...mine, target.userId] } }))
}

/** Whether either of two accounts has blocked the other. */
export function blockedBetween(state: RoomState, a: string, b: string): boolean {
  return Boolean(state.blocks[a]?.includes(b) || state.blocks[b]?.includes(a))
}

/** The host changes the table before the deal. Anything out of range is refused whole. */
export function configure(state: RoomState, userId: string, patch: Partial<RoomSettings>): Result {
  if (state.phase !== 'lobby') return fail('started')
  if (!hosted(state) || state.hostUserId !== userId) return fail('not-host')
  const settings = { ...state.settings, ...patch }
  if (state.kind === 'slow') {
    if (
      !SLOW_SEATS.includes(settings.seats as (typeof SLOW_SEATS)[number]) ||
      settings.seats < state.players.length ||
      !MOVE_HOURS.includes(settings.moveHours as MoveHours) ||
      !validEnding(settings.ending)
    ) {
      return fail('bad-settings')
    }
  } else if (patch.moveHours !== undefined || patch.ending !== undefined) {
    return fail('bad-settings')
  }
  if (
    !Number.isInteger(settings.seats) ||
    settings.seats < Math.max(2, state.players.length) ||
    settings.seats > seatCap(state) ||
    ![1, 2, 3].includes(settings.depth) ||
    !['slow', 'normal', 'turbo', 'flat'].includes(settings.blinds) ||
    ![15, 30, 60].includes(settings.turnSeconds) ||
    !['keep-seat', 'out'].includes(settings.leaving) ||
    typeof settings.forRoll !== 'boolean'
  ) {
    return fail('bad-settings')
  }
  return ok(bump({ ...state, settings, maxSeats: settings.seats }))
}

function validEnding(e: SlowEnding | undefined): boolean {
  if (!e) return false
  if (e.kind === 'last-standing') return true
  if (e.kind === 'hands') return ENDING_HANDS.includes(e.hands)
  return e.kind === 'date' && Number.isSafeInteger(e.at) && e.at > 0
}

/** Hands per blind level for a speed, from the stake's own pace. */
export function handsPerLevelFor(speed: BlindSpeed, base: number | undefined): number {
  const normal = base ?? HANDS_PER_LEVEL
  if (speed === 'slow') return Math.round(normal * 1.75)
  if (speed === 'turbo') return Math.max(3, Math.round(normal / 2))
  if (speed === 'flat') return Number.MAX_SAFE_INTEGER
  return normal
}

/** The host fills empty chairs with the cast. */
export function addBots(state: RoomState, userId: string, count: number, rng: Rng): Result {
  if (state.phase !== 'lobby') return fail('started')
  // A slow game is for friends: no bots (Will, 2026-10-22).
  if (state.kind === 'slow') return fail('illegal')
  if (state.kind !== 'private' || state.hostUserId !== userId) return fail('not-host')
  return ok(bump(seatBots(state, count, rng)))
}

/** The host sends a bot home. */
export function removeBot(state: RoomState, userId: string, playerId: string): Result {
  if (state.phase !== 'lobby') return fail('started')
  if (state.kind !== 'private' || state.hostUserId !== userId) return fail('not-host')
  const players = state.players.filter((p) => !(p.bot && p.id === playerId))
  return ok(bump({ ...state, players }))
}

/**
 * Bots into the empty chairs. A private room's host picks from the cast, the
 * regulars everybody knows; a quick-match table is filled with ordinary
 * strangers (`players.ts`), each tagged AI at the table.
 */
function seatBots(
  state: RoomState,
  count: number,
  rng: Rng,
  who: 'cast' | 'strangers' = 'cast',
): RoomState {
  const room = Math.max(0, Math.min(count, state.maxSeats - state.players.length))
  if (room === 0) return state
  const venue = roomVenue(state.venueId)
  if (!venue) return state
  if (who === 'strangers') {
    let seat = state.nextSeat
    const strangers: RoomPlayer[] = fillPlayers(
      room,
      venue.ai,
      state.players.map((p) => p.name),
      rng,
    ).map((f) => ({
      id: `p${seat++}`,
      userId: null,
      name: f.name,
      avatar: f.avatar,
      ring: null,
      bot: true,
      ai: f.ai,
      stack: state.startingStack,
      connected: true,
      left: false,
      timeouts: 0,
      place: null,
    }))
    return { ...state, players: [...state.players, ...strangers], nextSeat: seat }
  }
  const sitting = new Set(state.players.map((p) => p.characterId).filter(Boolean))
  // Drafted from the venue's own regulars, as at the ladder table, with
  // anybody already sitting here left out so nobody is at the table twice.
  const cast = draftCast(venue, room + sitting.size, rng)
    .filter((ch) => !sitting.has(ch.id))
    .slice(0, room)
  let nextSeat = state.nextSeat
  const bots: RoomPlayer[] = cast.map((ch) => ({
    id: `p${nextSeat++}`,
    userId: null,
    name: ch.name,
    avatar: ch.avatar,
    ring: null,
    bot: true,
    characterId: ch.id,
    ai: profileFor(venue, ch),
    stack: state.startingStack,
    connected: true,
    left: false,
    timeouts: 0,
    place: null,
  }))
  return { ...state, players: [...state.players, ...bots], nextSeat }
}

/** The host deals the first hand. Two players at least, bots counted. */
export function start(state: RoomState, userId: string, now: number, rng: Rng): Result {
  if (state.phase !== 'lobby') return fail('started')
  if (!hosted(state) || state.hostUserId !== userId) return fail('not-host')
  if (state.players.length < 2) return fail('too-few')
  // An end date that has already gone would finish the game on its first hand.
  const ending = state.settings.ending
  if (state.kind === 'slow' && ending?.kind === 'date' && ending.at <= now) {
    return fail('bad-settings')
  }
  return ok(begin(state, now, rng))
}

function begin(state: RoomState, now: number, rng: Rng): RoomState {
  // Seat order is shuffled once, at the start, so where you sat down in the
  // lobby says nothing about where the button starts.
  const players = [...state.players]
  for (let i = players.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[players[i], players[j]] = [players[j], players[i]]
  }
  const button = players[Math.floor(rng() * players.length)]
  // The host's settings take effect here and are fixed from now on.
  const stack = state.startingStack * state.settings.depth
  return deal(
    {
      ...state,
      players: players.map((p) => ({ ...p, stack })),
      handsPerLevel: handsPerLevelFor(state.settings.blinds, state.handsPerLevel),
      phase: 'playing',
      // A game for fun pays nobody, so it has no prize to show.
      prize: state.settings.forRoll ? state.buyIn * players.length : 0,
      startedAt: now,
      handIndex: 0,
    },
    now,
    rng,
    button.id,
  )
}

/** The quick-match start: whoever turned up, and the cast in every other chair. */
function beginQuick(state: RoomState, now: number, rng: Rng): RoomState {
  const humans = state.players.filter((p) => !p.bot)
  if (humans.length === 0) return schedule({ ...state, phase: 'closed' }, null, null)
  const filled = seatBots(state, state.maxSeats - state.players.length, rng, 'strangers')
  return begin(filled, now, rng)
}

/**
 * Where the button goes for the next hand: wherever puts the big blind on the
 * first seat after the last big blind that still has chips.
 *
 * Moving the button one live seat instead skips somebody's big blind whenever
 * a blind busts: lose the small blind at four-handed and the player who was
 * due the big blind posts the small one, and nobody owes it them. Three down
 * to two after the button busts, the same rule had the last big blind post it
 * again. The big blind moving one seat is the rule a dealer keeps, so a busted
 * seat can give somebody the button twice but never a blind out of turn.
 * With nobody out, it is the same as the button moving one seat.
 */
export function nextButton(
  seats: readonly { id: string; stack: number }[],
  last: Pick<HandState, 'players' | 'buttonIndex'> | null,
  buttonId: string | null,
): string {
  const live = seats.filter((p) => p.stack > 0)
  const after = (id: string | null): string => {
    const from = seats.findIndex((p) => p.id === id)
    for (let i = 1; i <= seats.length; i++) {
      const p = seats[(from + i) % seats.length]
      if (p.stack > 0) return p.id
    }
    return live[0]?.id ?? seats[0].id
  }
  if (!last || last.players.length < 2 || live.length < 2) return after(buttonId)
  const dealt = last.players.length
  const bigBlind = last.players[(last.buttonIndex + (dealt === 2 ? 1 : 2)) % dealt].id
  const at = live.findIndex((p) => p.id === after(bigBlind))
  // Heads-up the button posts the small blind, so it sits one before the big
  // blind; otherwise two before.
  const back = live.length === 2 ? 1 : 2
  return live[(at - back + live.length) % live.length].id
}

/**
 * Players who are out after the hand (`standing`) are taken off the table
 * before the next deal: chips gone, and placed below everybody still playing,
 * the bigger stack higher. Returns the finished game if that leaves one.
 */
function release(state: RoomState, now: number): RoomState | null {
  const going = state.players
    .filter((p) => p.standing && p.place === null && p.stack > 0)
    .sort((a, b) => b.stack - a.stack)
  if (going.length === 0) return null
  const staying = state.players.filter((p) => p.place === null && p.stack > 0 && !p.standing)
  const placeOf = new Map(going.map((p, i) => [p.id, staying.length + 1 + i]))
  let players = state.players.map((p) =>
    placeOf.has(p.id) ? { ...p, stack: 0, place: placeOf.get(p.id)! } : p,
  )
  if (staying.length <= 1) {
    players = players.map((p) => (p.place === null ? { ...p, place: 1 } : p))
    return schedule(
      { ...state, players, hand: state.hand, phase: 'finished' },
      finishedExpiry(state, now),
      'expire',
    )
  }
  return { ...state, players }
}

function deal(before: RoomState, now: number, rng: Rng, buttonId?: string): RoomState {
  const released = release(before, now)
  if (released?.phase === 'finished') return released
  const state = released ?? before
  if (slowEnded(state, now)) return finishOnChips(state, now)
  const live = state.players.filter((p) => p.stack > 0)
  const button = buttonId ?? nextButton(state.players, state.hand, state.buttonId)
  const blinds = blindsAt(
    { smallBlind: state.smallBlind, bigBlind: state.bigBlind, handsPerLevel: state.handsPerLevel },
    state.handIndex,
  )
  const hand = startHand({
    seats: live.map((p) => ({ id: p.id, name: p.name, stack: p.stack })),
    buttonIndex: Math.max(
      0,
      live.findIndex((p) => p.id === button),
    ),
    smallBlind: blinds.smallBlind,
    bigBlind: blinds.bigBlind,
    rng,
  })
  const next: RoomState = {
    ...state,
    hand,
    buttonId: button,
    handIndex: state.handIndex + 1,
    blindLevel: blinds.level,
  }
  // Blinds can put everybody all-in and run the hand out on the deal.
  return isHandComplete(hand) ? settle(next, now) : reschedule(next, now)
}

/**
 * The clock after somebody arrives, drops, leaves or is removed. Nothing about
 * the hand has moved, so a turn already running counts from when it began: a
 * drop can shorten it to the away clock, and coming back restores the turn's
 * own deadline, never a fresh one. Rescheduling from scratch here let a
 * reconnect every 29 seconds hold a 30-second turn open forever, and gave
 * whoever was to act a new clock each time anybody else came or went.
 */
function retime(state: RoomState, now: number): RoomState {
  const fresh = reschedule(state, now)
  if (state.dueAt === null || fresh.dueAt === null || fresh.dueKind !== state.dueKind) return fresh
  if (fresh.dueKind !== 'turn' || state.turnFrom === undefined) {
    return { ...fresh, dueAt: Math.min(state.dueAt, fresh.dueAt) }
  }
  if (state.kind === 'slow') {
    // Worked out again from when the turn began, so new quiet hours apply
    // to the turn already running, and a reconnect never resets it.
    const player = toActPlayer(fresh)
    const whole = player ? slowTurnEnd(fresh, player, state.turnFrom) : fresh.dueAt
    return { ...fresh, dueAt: Math.min(whole, fresh.dueAt), turnFrom: state.turnFrom }
  }
  const whole = state.turnFrom + state.settings.turnSeconds * 1000
  return { ...fresh, dueAt: Math.min(whole, fresh.dueAt), turnFrom: state.turnFrom }
}

function toActPlayer(state: RoomState): RoomPlayer | undefined {
  const hand = state.hand
  const toAct = hand?.players[hand.toActIndex]
  return toAct && state.players.find((p) => p.id === toAct.id)
}

/**
 * A slow game's turn: the move clock outside the player's quiet hours. Being
 * offline is the normal state here, so it changes nothing, and nor do missed
 * moves: everybody gets the whole clock until they are out. Only somebody who
 * left is moved for at once.
 */
function slowTurnEnd(state: RoomState, player: RoomPlayer, from: number): number {
  if (player.left) return from + 400
  const hours = state.settings.moveHours ?? DEFAULT_MOVE_HOURS
  return slowDeadline(from, hours * 60 * 60 * 1000, player.quiet)
}

/** The move a player set ahead of time, if it still stands for the hand as it is now. */
export function preMove(hand: HandState, handIndex: number, pre: PreAction): Action | null {
  if (pre.hand !== handIndex || pre.street !== hand.street) return null
  const legal = legalActions(hand)
  if (!legal || legal.canDraw) return null
  switch (pre.kind) {
    case 'check-fold':
      return legal.canCheck ? { type: 'check' } : { type: 'fold' }
    case 'check':
      return legal.canCheck ? { type: 'check' } : null
    case 'call':
      return legal.canCall && legal.callAmount === pre.amount ? { type: 'call' } : null
  }
}

/** Moves set for a hand or street that has gone are dropped. */
function dropStalePre(state: RoomState): RoomState {
  const hand = state.hand
  if (!state.players.some((p) => p.pre)) return state
  const players = state.players.map((p) =>
    p.pre && (!hand || p.pre.hand !== state.handIndex || p.pre.street !== hand.street)
      ? { ...p, pre: undefined }
      : p,
  )
  return { ...state, players }
}

/**
 * Set (or clear, with null) a move to make when the turn comes round: check or
 * fold, check, or call this bet. Only while you are in the hand and it is not
 * already your turn; it lapses at the end of the street, and a call lapses if
 * the bet changes.
 */
export function setPre(
  state: RoomState,
  userId: string,
  pre: { kind: PreAction['kind']; amount?: number } | null,
): Result {
  if (state.phase !== 'playing' || !state.hand) return fail('illegal')
  const player = playerFor(state, userId)
  if (!player) return fail('not-seated')
  const hand = state.hand
  const inHand = hand.players.find((p) => p.id === player.id)
  if (inHand?.status !== 'active') return fail('illegal')
  if (pre && hand.players[hand.toActIndex]?.id === player.id) return fail('illegal')
  if (pre?.kind === 'call' && (!Number.isSafeInteger(pre.amount) || pre.amount! <= 0)) {
    return fail('illegal')
  }
  const next: PreAction | undefined = pre
    ? {
        kind: pre.kind,
        hand: state.handIndex,
        street: hand.street,
        ...(pre.kind === 'call' ? { amount: pre.amount } : {}),
      }
    : undefined
  const players = state.players.map((p) => (p.id === player.id ? { ...p, pre: next } : p))
  return ok(bump({ ...state, players }))
}

/**
 * A player's quiet hours changed (in Settings, on any device). A turn already
 * running is worked out again from when it began, with the new hours.
 */
export function setQuiet(
  state: RoomState,
  userId: string,
  quiet: Quiet | null,
  now: number,
): Result {
  const player = playerFor(state, userId)
  if (!player) return fail('not-seated')
  const players = state.players.map((p) =>
    p.id === player.id ? { ...p, quiet: quiet ?? undefined } : p,
  )
  const next = { ...state, players }
  return ok(state.phase === 'playing' ? retime(next, now) : bump(next))
}

/** A slow game's player has watched up to now: the catch-up starts from here next time. */
export function markSeen(state: RoomState, userId: string): Result {
  const player = playerFor(state, userId)
  if (!player) return fail('not-seated')
  const players = state.players.map((p) =>
    p.id === player.id ? { ...p, seen: seenNow(state) } : p,
  )
  return ok(bump({ ...state, players }))
}

function seenNow(state: RoomState): { hand: number; actions: number } {
  return { hand: state.handIndex, actions: state.hand?.actions.length ?? 0 }
}

/** Whether a slow game's ending has come, between hands. */
function slowEnded(state: RoomState, now: number): boolean {
  if (state.kind !== 'slow' || state.phase !== 'playing' || !state.settings.ending) return false
  return endingReached(state.settings.ending, state.handIndex, now)
}

/** The game ends on the chips: the bigger stack higher, level stacks sharing a place. */
function finishOnChips(state: RoomState, now: number): RoomState {
  const places = placesByChips(state.players)
  const players = state.players.map((p) =>
    places.has(p.id) ? { ...p, place: places.get(p.id)!, pre: undefined } : p,
  )
  return schedule({ ...state, players, phase: 'finished' }, finishedExpiry(state, now), 'expire')
}

/** Whose turn it is, and when it runs out. The one place the clock is decided. */
function reschedule(state: RoomState, now: number): RoomState {
  const hand = state.hand
  if (state.phase !== 'playing' || !hand) return bump(state)
  if (isHandComplete(hand)) return bump(state)
  const toAct = hand.players[hand.toActIndex]
  const player = toAct && state.players.find((p) => p.id === toAct.id)
  if (!player) return bump(state)
  if (!player.bot && player.pre) {
    if (preMove(hand, state.handIndex, player.pre)) return schedule(state, now + PRE_MS, 'pre')
    // It no longer stands (the bet changed): their turn as usual.
    const players = state.players.map((p) => (p.id === player.id ? { ...p, pre: undefined } : p))
    return reschedule({ ...state, players }, now)
  }
  if (state.kind === 'slow' && !player.bot) {
    return { ...schedule(state, slowTurnEnd(state, player, now), 'turn'), turnFrom: now }
  }
  if (player.bot) {
    // Nobody is waiting on it: every person has folded or is all-in.
    const peopleIn = hand.players.some((p) => {
      const seat = state.players.find((s) => s.id === p.id)
      return seat && !seat.bot && p.status === 'active'
    })
    if (!peopleIn) return schedule(state, now + BOT_ALONE_MS, 'bot')
    const facingBet = hand.currentBet > toAct.committedThisStreet
    const street = ['preflop', 'flop', 'turn', 'river'].indexOf(hand.street)
    const seed = state.handIndex * 131 + hand.actions.length * 17 + hand.toActIndex
    return schedule(state, now + botThinkMs(seed, facingBet, Math.max(0, street)), 'bot')
  }
  const turn = state.settings.turnSeconds * 1000
  const away = !player.connected || player.timeouts >= AWAY_AFTER_TIMEOUTS
  const due = player.left ? 400 : away ? Math.min(AWAY_TURN_MS, turn) : turn
  return { ...schedule(state, now + due, 'turn'), turnFrom: now }
}

/**
 * A person's move.
 *
 * The engine applies an action to whoever is to act and never asks who sent
 * it, so this is where that question is asked: the sender must own the seat
 * whose turn it is, and the move must be one `legalActions` allows. The
 * client's buttons are a convenience; this is the rule.
 */
export function act(state: RoomState, userId: string, action: Action, now: number): Result {
  if (state.phase !== 'playing' || !state.hand) return fail('illegal')
  const player = playerFor(state, userId)
  if (!player) return fail('not-seated')
  const toAct = state.hand.players[state.hand.toActIndex]
  if (!toAct || toAct.id !== player.id) return fail('not-your-turn')
  const applied = apply(state, action)
  if (!applied) return fail('illegal')
  const players = applied.players.map((p) =>
    p.id === player.id
      ? {
          ...p,
          timeouts: 0,
          missed: 0,
          left: false,
          pre: undefined,
          // Acting means they have seen the table as it was.
          ...(state.kind === 'slow' ? { seen: seenNow(applied) } : {}),
        }
      : p,
  )
  return ok(after({ ...applied, players }, now))
}

/** Apply a move to the hand, or null if the engine refuses it. */
function apply(state: RoomState, action: Action): RoomState | null {
  const hand = state.hand!
  if (!legalActions(hand)) return null
  let next: HandState
  try {
    next = applyAction(hand, action)
  } catch {
    return null
  }
  const memory = structuredClone(state.memory)
  observeAction(memory, hand, action)
  return { ...state, hand: next, memory }
}

function after(before: RoomState, now: number): RoomState {
  const state = dropStalePre(before)
  return state.hand && isHandComplete(state.hand) ? settle(state, now) : reschedule(state, now)
}

/** The move a player makes when their time runs out: check if it is free, fold if not. */
export function timeoutAction(hand: HandState): Action {
  const legal = legalActions(hand)
  if (legal?.canDraw) return { type: 'draw', discard: [] }
  return legal?.canCheck ? { type: 'check' } : { type: 'fold' }
}

/**
 * The end of a hand: stacks back onto the seats, and anybody who busted gets
 * their place.
 *
 * Two players out on the same hand are placed by the chips they started it
 * with, the bigger stack finishing higher, which is the standard tournament
 * rule. The last player standing wins the prize and the game is over.
 */
function settle(ended: RoomState, now: number): RoomState {
  const hand = ended.hand!
  // Once a hand, at its end, so a hand the deal itself finished counts too.
  const memory = structuredClone(ended.memory)
  observeHandEnd(memory, hand)
  const state = { ...ended, memory }
  const after = new Map(hand.players.map((p) => [p.id, p.stack]))
  const busting = state.players
    .filter((p) => p.place === null && p.stack > 0 && after.get(p.id) === 0)
    .sort((a, b) => b.stack - a.stack)
  const alive = state.players.filter(
    (p) => p.place === null && (after.get(p.id) ?? p.stack) > 0,
  ).length
  const placeOf = new Map(busting.map((p, i) => [p.id, alive + 1 + i]))
  let players = state.players.map((p) => ({
    ...p,
    stack: after.get(p.id) ?? p.stack,
    place: placeOf.get(p.id) ?? p.place,
    pre: undefined,
  }))
  const history =
    state.kind === 'slow'
      ? [...(state.history ?? []), { index: state.handIndex, hand: { ...hand, deck: [] } }].slice(
          -SLOW_HISTORY,
        )
      : state.history
  if (alive <= 1) {
    players = players.map((p) => (p.place === null ? { ...p, place: 1 } : p))
    return schedule(
      { ...state, players, history, phase: 'finished' },
      finishedExpiry(state, now),
      'expire',
    )
  }
  const settled = { ...state, players, history }
  if (slowEnded(settled, now)) return finishOnChips(settled, now)
  const pause = hand.result?.showdown ? SHOWDOWN_HAND_MS : NEXT_HAND_MS
  return schedule(settled, now + pause, 'next-hand')
}

/**
 * Whether nobody seated at a live table has it open. `present` is the
 * accounts with a socket on it right now, which the server knows and the
 * state cannot: `connected` stays true when a restart drops a socket without
 * a close. Slow games are played with the table shut, so never.
 */
export function nobodyThere(state: RoomState, present: ReadonlySet<string>): boolean {
  if (state.kind === 'slow' || state.phase !== 'playing') return false
  return !state.players.some((p) => !p.bot && p.userId !== null && present.has(p.userId))
}

/** A live table between hands, waiting for somebody to come back before it deals again. */
export function held(state: RoomState): boolean {
  return state.phase === 'playing' && state.dueKind === 'expire'
}

/**
 * Whatever is due, done. The server calls this from its alarm.
 *
 * Returns the state unchanged when nothing is due yet, so an alarm that fires
 * early (or twice) is harmless. With `present`, a live table nobody has open
 * holds the next deal (`EMPTY_HOLD_MS`) instead of dealing it.
 */
export function tick(
  state: RoomState,
  now: number,
  rng: Rng,
  present?: ReadonlySet<string>,
): RoomState {
  if (state.dueAt === null || now < state.dueAt) return state
  switch (state.dueKind) {
    case 'expire':
      return schedule({ ...state, phase: 'closed' }, null, null)
    case 'start':
      return state.phase === 'lobby' ? beginQuick(state, now, rng) : state
    case 'next-hand':
      if (state.phase !== 'playing') return state
      if (present && nobodyThere(state, present)) {
        const players = state.players.map((p) =>
          p.userId && !present.has(p.userId) ? { ...p, connected: false } : p,
        )
        return schedule({ ...state, players }, now + EMPTY_HOLD_MS, 'expire')
      }
      return deal(state, now, rng)
    case 'bot': {
      const hand = state.hand
      if (!hand || isHandComplete(hand)) return reschedule(state, now)
      const toAct = hand.players[hand.toActIndex]
      const bot = state.players.find((p) => p.id === toAct?.id)
      if (!bot?.bot) return reschedule(state, now)
      // A bot that cannot decide checks or folds rather than taking the alarm
      // down with it: an alarm that throws is retried with a growing backoff,
      // and the whole table waits on it.
      let applied: RoomState | null = null
      try {
        const venue = roomVenue(state.venueId)!
        const action = decideAction(hand, tableAi(bot.ai ?? venue.ai, venue), rng, state.memory)
        applied = apply(state, action)
      } catch {
        applied = null
      }
      applied ??= apply(state, timeoutAction(hand))
      return applied ? after(applied, now) : reschedule(state, now)
    }
    case 'pre': {
      const hand = state.hand
      if (!hand || isHandComplete(hand)) return reschedule(state, now)
      const player = toActPlayer(state)
      const move = player?.pre && preMove(hand, state.handIndex, player.pre)
      if (!player || !move) return reschedule(state, now)
      const applied = apply(state, move)
      if (!applied) return reschedule(state, now)
      const players = applied.players.map((p) =>
        p.id === player.id ? { ...p, pre: undefined, timeouts: 0, missed: 0 } : p,
      )
      return after({ ...applied, players }, now)
    }
    case 'turn': {
      const hand = state.hand
      if (!hand || isHandComplete(hand)) return reschedule(state, now)
      const toAct = hand.players[hand.toActIndex]
      const applied = apply(state, timeoutAction(hand))
      if (!applied) return reschedule(state, now)
      const slow = state.kind === 'slow'
      const allowed = slowMissesAllowed(state.settings.moveHours)
      const players = applied.players.map((p) => {
        if (p.id !== toAct?.id) return p
        const movedFor = { ...p, movedFor: state.handIndex }
        if (p.left) return movedFor
        if (!slow) return { ...movedFor, timeouts: p.timeouts + 1 }
        const missed = (p.missed ?? 0) + 1
        // Out after this hand, as if they had left under the `out` rule.
        if (missed >= allowed) return { ...movedFor, missed, left: true, standing: true }
        return { ...movedFor, missed }
      })
      return after({ ...applied, players }, now)
    }
    default:
      return state
  }
}
