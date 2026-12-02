import test from 'ava'
import { VENUES } from '@/config/venues'
import { mulberry32 } from '@/lib/poker/cards'
import { legalActions, type Action } from '@/lib/poker/engine'
import {
  act,
  addBots,
  configure,
  createRoom,
  disconnect,
  join,
  leave,
  markSeen,
  setPre,
  start,
  tick,
  PRE_MS,
  SLOW_HISTORY,
  slowMissesAllowed,
  type Joiner,
  type Result,
  type RoomState,
} from '@/lib/multiplayer/room'
import { viewFor } from '@/lib/multiplayer/view'
import { parseClientMessage } from '@/lib/multiplayer/protocol'
import { settle } from '@/lib/multiplayer/ledger'
import { inQuiet, placesByChips, slowDeadline, type Quiet } from '@/lib/multiplayer/slow'

const H = 60 * 60 * 1000
const M = 60 * 1000
const london: Quiet = { from: 23 * 60, to: 8 * 60, tz: 'Europe/London' }

// --- the clock --------------------------------------------------------------

test('without quiet hours the clock is the clock', (t) => {
  t.is(slowDeadline(1000, 4 * H, undefined), 1000 + 4 * H)
  t.is(slowDeadline(1000, 4 * H, { from: 600, to: 600, tz: 'Europe/London' }), 1000 + 4 * H)
  t.is(slowDeadline(1000, 4 * H, { from: 0, to: 60, tz: 'Not/AZone' }), 1000 + 4 * H)
})

test('a turn that runs into quiet hours stops for them', (t) => {
  // 22:00 BST on a summer evening; a four-hour clock has an hour before 23:00
  // and three after 08:00.
  const from = Date.parse('2026-07-01T21:00:00Z')
  t.is(slowDeadline(from, 4 * H, london), Date.parse('2026-07-02T10:00:00Z'))
})

test('a turn that begins in quiet hours starts counting when they end', (t) => {
  const from = Date.parse('2026-07-02T01:00:00Z') // 02:00 BST
  t.is(slowDeadline(from, 1 * H, london), Date.parse('2026-07-02T08:00:00Z')) // 09:00 BST
})

test('a day-long clock counts only waking hours', (t) => {
  const from = Date.parse('2026-07-01T07:00:00Z') // 08:00 BST: 15 hours to 23:00
  // 15 hours today, 9 more from 08:00 tomorrow: 17:00 BST.
  t.is(slowDeadline(from, 24 * H, london), Date.parse('2026-07-02T16:00:00Z'))
})

test('the clocks going forward do not cost a player an hour', (t) => {
  // 28 March 2026, 22:30 GMT. The clocks go forward at 01:00 on the 29th.
  const from = Date.parse('2026-03-28T22:30:00Z')
  // 30 minutes to 23:00, quiet until 08:00 BST (07:00Z), 30 minutes more.
  t.is(slowDeadline(from, 1 * H, london), Date.parse('2026-03-29T07:30:00Z'))
})

test('nor going back give them one', (t) => {
  // 24 October 2026, 22:30 BST. The clocks go back at 02:00 on the 25th.
  const from = Date.parse('2026-10-24T21:30:00Z')
  // 30 minutes to 23:00 BST (22:00Z), quiet until 08:00 GMT (08:00Z), 30 more.
  t.is(slowDeadline(from, 1 * H, london), Date.parse('2026-10-25T08:30:00Z'))
})

test('quiet hours inside a day, and in another timezone', (t) => {
  const lunch: Quiet = { from: 12 * 60, to: 14 * 60, tz: 'America/New_York' }
  const from = Date.parse('2026-07-01T15:00:00Z') // 11:00 EDT
  t.is(slowDeadline(from, 2 * H, lunch), Date.parse('2026-07-01T19:00:00Z')) // 15:00 EDT
  t.true(inQuiet(Date.parse('2026-07-01T16:30:00Z'), lunch))
  t.false(inQuiet(Date.parse('2026-07-01T18:00:00Z'), lunch))
})

test('in quiet hours across midnight', (t) => {
  t.true(inQuiet(Date.parse('2026-07-01T22:30:00Z'), london)) // 23:30 BST
  t.true(inQuiet(Date.parse('2026-07-02T06:59:00Z'), london)) // 07:59 BST
  t.false(inQuiet(Date.parse('2026-07-02T07:00:00Z'), london)) // 08:00 BST
  t.false(inQuiet(Date.parse('2026-07-01T21:59:00Z'), london))
})

test('the deadline is never earlier than the clock alone, and lands outside quiet hours', (t) => {
  const rng = mulberry32(7)
  for (let i = 0; i < 300; i++) {
    const from = Date.parse('2026-01-01T00:00:00Z') + Math.floor(rng() * 365 * 24 * 60) * M
    const move = [1, 4, 12, 24][Math.floor(rng() * 4)] * H
    const due = slowDeadline(from, move, london)
    t.true(due >= from + move)
    t.false(inQuiet(due - 1, london), new Date(from).toISOString())
  }
})

test('places on the chips share a place when level', (t) => {
  const places = placesByChips([
    { id: 'a', stack: 500, place: null },
    { id: 'b', stack: 900, place: null },
    { id: 'c', stack: 500, place: null },
    { id: 'd', stack: 0, place: 4 },
  ])
  t.deepEqual([...places.entries()].sort(), [
    ['a', 2],
    ['b', 1],
    ['c', 2],
  ])
})

// --- the room ---------------------------------------------------------------

const venue = VENUES[1]
const person = (n: number, quiet?: Quiet): Joiner => ({
  userId: `user-${n}`,
  name: `Player ${n}`,
  avatar: { seed: `s${n}`, backgroundColor: 'b6e3f4' },
  ring: null,
  ...(quiet ? { quiet } : {}),
})
const must = (r: Result): RoomState => {
  if (!r.ok) throw new Error(r.error)
  return r.state
}

function slowRoom(now = 0, quiet?: Quiet): RoomState {
  const s = createRoom({ code: 'SLOWGM', kind: 'slow', venue, host: person(0, quiet), now })
  return must(join(s, person(1, quiet), now))
}

/** Whoever is to act, by account. */
const toActUser = (s: RoomState): string => {
  const id = s.hand!.players[s.hand!.toActIndex].id
  return s.players.find((p) => p.id === id)!.userId!
}

/** Everyone calls or checks, hands dealt as they come, until the game ends or `hands` are played. */
function playHands(s: RoomState, hands: number, now: number, rng: () => number): RoomState {
  for (let i = 0; i < 5000 && s.phase === 'playing' && s.handIndex <= hands; i++) {
    if (s.dueKind === 'next-hand' || s.dueKind === 'pre') {
      now = s.dueAt!
      s = tick(s, now, rng)
      continue
    }
    const legal = legalActions(s.hand!)!
    const action: Action = legal.canCheck ? { type: 'check' } : { type: 'call' }
    s = must(act(s, toActUser(s), action, now))
  }
  return s
}

test('a slow room is heads-up with a 12-hour clock and plays to the last one standing', (t) => {
  const s = createRoom({ code: 'SLOWGM', kind: 'slow', venue, host: person(0), now: 0 })
  t.is(s.maxSeats, 2)
  t.is(s.settings.moveHours, 12)
  t.deepEqual(s.settings.ending, { kind: 'last-standing' })
  t.is(s.dueKind, 'expire')
  t.is(s.dueAt, 3 * 24 * H)
})

test('a slow room takes two to four seats, slow clocks and endings, and no bots', (t) => {
  const s = slowRoom()
  t.true(configure(s, 'user-0', { seats: 4, moveHours: 1 }).ok)
  t.false(configure(s, 'user-0', { seats: 6 }).ok)
  t.false(configure(s, 'user-0', { moveHours: 3 as never }).ok)
  t.true(configure(s, 'user-0', { ending: { kind: 'hands', hands: 50 } }).ok)
  t.false(configure(s, 'user-0', { ending: { kind: 'hands', hands: 7 as never } }).ok)
  t.false(configure(s, 'user-1', { seats: 3 }).ok)
  t.false(addBots(s, 'user-0', 1, mulberry32(1)).ok)
  // A live room keeps its own rules.
  const live = createRoom({ code: 'LIVEGM', kind: 'private', venue, host: person(0), now: 0 })
  t.false(configure(live, 'user-0', { moveHours: 4 }).ok)
})

test('a slow turn lasts the move clock, and skips the mover’s quiet hours', (t) => {
  const now = Date.parse('2026-07-01T21:00:00Z') // 22:00 BST
  let s = slowRoom(now, london)
  s = must(configure(s, 'user-0', { moveHours: 4 }))
  s = must(start(s, 'user-0', now, mulberry32(3)))
  t.is(s.dueKind, 'turn')
  t.is(s.dueAt, Date.parse('2026-07-02T10:00:00Z'))
  // Going offline changes nothing in a slow game.
  const off = disconnect(s, toActUser(s), now + H)
  t.is(off.dueAt, s.dueAt)
})

/**
 * One step of a game where `sleeper` never moves: their clock runs out, the
 * other player checks or calls, and anything else due (a deal, a move made
 * for somebody who left) happens when it is due.
 */
function step(s: RoomState, sleeper: string, rng: () => number, now: number) {
  const hand = s.hand
  const mover = s.dueKind === 'turn' && hand && hand.toActIndex >= 0 ? toActUser(s) : null
  if (mover === null || mover === sleeper) {
    const at = Math.max(now, s.dueAt!)
    return { s: tick(s, at, rng), now: at }
  }
  const legal = legalActions(hand!)!
  const action: Action = legal.canCheck ? { type: 'check' } : { type: 'call' }
  return { s: must(act(s, mover, action, now)), now }
}

/**
 * The sleeper's turns run out and the other player checks or calls, until the
 * sleeper has missed `misses` in a row or the game ends. Returns the state and
 * the time.
 */
function miss(
  s: RoomState,
  sleeper: string,
  misses: number,
  rng: () => number,
  now = 0,
): { s: RoomState; now: number } {
  for (let i = 0; i < 400 && s.phase === 'playing'; i++) {
    const me = s.players.find((p) => p.userId === sleeper)!
    if ((me.missed ?? 0) >= misses) break
    ;({ s, now } = step(s, sleeper, rng, now))
  }
  return { s, now }
}

test('a missed move checks or folds, and the next turn still gets the whole clock', (t) => {
  const rng = mulberry32(5)
  let s = must(start(slowRoom(), 'user-0', 0, rng))
  const sleeper = toActUser(s)
  let now: number
  ;({ s, now } = miss(s, sleeper, 1, rng))
  const me = s.players.find((p) => p.userId === sleeper)!
  t.is(me.missed, 1)
  t.false(me.left)
  // Find their next turn: nobody plays it for them.
  const theirTurn = (x: RoomState) =>
    x.dueKind === 'turn' && x.hand!.toActIndex >= 0 && toActUser(x) === sleeper
  for (let i = 0; i < 50 && s.phase === 'playing' && !theirTurn(s); i++) {
    ;({ s, now } = step(s, sleeper, rng, now))
  }
  t.true(theirTurn(s))
  t.is(s.dueAt! - s.turnFrom!, 12 * H)
  t.true(viewFor(s, sleeper).lastChance)
  t.false(viewFor(s, sleeper === 'user-0' ? 'user-1' : 'user-0').lastChance)
  // Opening the game is not a move: the count stands.
  const back = must(join(s, person(Number(sleeper.slice(5))), now + 100))
  t.is(back.players.find((p) => p.userId === sleeper)!.missed, 1)
  // A move of their own clears it.
  const moved = must(act(back, sleeper, { type: 'fold' }, now + 200))
  t.is(moved.players.find((p) => p.userId === sleeper)!.missed, 0)
  t.false(viewFor(moved, sleeper).lastChance)
})

test('leaving a slow game is leaving for good, whatever the room’s leaving rule', (t) => {
  const rng = mulberry32(5)
  let s = must(start(slowRoom(), 'user-0', 0, rng))
  t.is(s.settings.leaving, 'keep-seat')
  const quitter = toActUser(s)
  s = leave(s, quitter, 1_000)
  const gone = s.players.find((p) => p.userId === quitter)!
  t.true(gone.left)
  t.true(gone.standing)
  t.true(gone.quit)
  // Opening it again is watching, not playing.
  s = must(join(s, person(Number(quitter.slice(-1))), 2_000))
  t.true(s.players.find((p) => p.userId === quitter)!.left)
  // Their turn is folded at once, and heads-up that ends the game at the next deal.
  let now = 2_000
  for (let i = 0; i < 20 && s.phase === 'playing'; i++) {
    now = s.dueAt!
    s = tick(s, now, rng)
  }
  t.is(s.phase, 'finished')
  t.is(s.players.find((p) => p.userId === quitter)!.place, 2)
  t.is(s.players.find((p) => p.userId !== quitter)!.place, 1)
})

test('two moves missed in a row and you are out of the game', (t) => {
  const rng = mulberry32(5)
  let s = must(start(slowRoom(), 'user-0', 0, rng))
  const sleeper = toActUser(s)
  let now: number
  ;({ s, now } = miss(s, sleeper, 2, rng))
  const gone = s.players.find((p) => p.userId === sleeper)!
  t.true(gone.left)
  t.true(gone.standing)
  // Heads-up, so taking them off the table at the next deal ends it.
  for (let i = 0; i < 20 && s.phase === 'playing'; i++) ({ s, now } = step(s, sleeper, rng, now))
  t.is(s.phase, 'finished')
  const out = s.players.find((p) => p.userId === sleeper)!
  t.is(out.place, 2)
  t.is(out.stack, 0)
  t.is(s.players.find((p) => p.userId !== sleeper)!.place, 1)
})

test('the hour clock allows four misses', (t) => {
  t.is(slowMissesAllowed(1), 4)
  t.is(slowMissesAllowed(4), 2)
  t.is(slowMissesAllowed(24), 2)
  const rng = mulberry32(5)
  let s = must(configure(slowRoom(), 'user-0', { moveHours: 1 }))
  s = must(start(s, 'user-0', 0, rng))
  const sleeper = toActUser(s)
  ;({ s } = miss(s, sleeper, 3, rng))
  const me = s.players.find((p) => p.userId === sleeper)!
  if (s.phase !== 'playing') return t.pass()
  t.is(me.missed, 3)
  t.false(me.left)
  t.falsy(me.standing)
  ;({ s } = miss(s, sleeper, 4, rng))
  const gone = s.players.find((p) => p.userId === sleeper)!
  t.true(gone.left || gone.place !== null)
})

test('a hand the server moved in for you is marked, so it is not rated', (t) => {
  const rng = mulberry32(5)
  let s = must(start(slowRoom(), 'user-0', 0, rng))
  const sleeper = toActUser(s)
  const hand = s.handIndex
  s = tick(s, s.dueAt!, rng)
  t.is(s.players.find((p) => p.userId === sleeper)!.movedFor, hand)
  t.is(s.players.find((p) => p.userId !== sleeper)!.movedFor, undefined)
})

test('check/fold made ahead of time is made when the turn comes', (t) => {
  const rng = mulberry32(9)
  let s = must(start(slowRoom(), 'user-0', 0, rng))
  const first = toActUser(s)
  const other = first === 'user-0' ? 'user-1' : 'user-0'
  // Not your turn: you may set one. Your turn: you just act.
  t.false(setPre(s, first, { kind: 'check-fold' }).ok)
  s = must(setPre(s, other, { kind: 'check-fold' }))
  // Nobody else sees it.
  t.deepEqual(viewFor(s, other).pre?.kind, 'check-fold')
  t.is(viewFor(s, first).pre, null)
  // Heads-up preflop, the button raises; the pre-action folds.
  const legal = legalActions(s.hand!)!
  s = must(act(s, first, { type: 'raise', amount: legal.minRaiseTo }, 10))
  t.is(s.dueKind, 'pre')
  t.is(s.dueAt, 10 + PRE_MS)
  const before = s.handIndex
  s = tick(s, s.dueAt!, rng)
  // Folded: heads-up, that ends the hand.
  t.is(s.handIndex, before)
  t.is(s.dueKind, 'next-hand')
  t.is(s.players.find((p) => p.userId === other)!.pre, undefined)
})

test('a call set ahead lapses when the bet changes', (t) => {
  const rng = mulberry32(11)
  let s = slowRoom()
  s = must(configure(s, 'user-0', { seats: 3 }))
  s = must(join(s, person(2), 0))
  s = must(start(s, 'user-0', 0, rng))
  // The last to act preflop sets a call for the big blind, then somebody raises.
  const order = s.hand!.players.map((p) => s.players.find((q) => q.id === p.id)!.userId!)
  const first = toActUser(s)
  const later = order.find((u) => u !== first && u !== toActUser(s))!
  const callNow = legalActions(s.hand!)!.callAmount
  const mine = s.hand!.players.find((p) => p.id === s.players.find((q) => q.userId === later)!.id)!
  const owed = s.hand!.currentBet - mine.committedThisStreet
  if (owed <= 0) return t.pass()
  s = must(setPre(s, later, { kind: 'call', amount: owed }))
  const legal = legalActions(s.hand!)!
  s = must(act(s, first, { type: 'raise', amount: legal.minRaiseTo + callNow }, 1))
  // Whenever their turn comes, it is theirs to take: the call no longer stands.
  for (let i = 0; i < 5 && toActUser(s) !== later; i++) {
    const l = legalActions(s.hand!)!
    s = must(act(s, toActUser(s), l.canCheck ? { type: 'check' } : { type: 'call' }, 2))
  }
  if (toActUser(s) !== later) return t.pass()
  t.is(s.dueKind, 'turn')
  t.is(s.players.find((p) => p.userId === later)!.pre, undefined)
})

test('a game played to a hand count ends on the chips', (t) => {
  const rng = mulberry32(21)
  let s = slowRoom()
  s = must(configure(s, 'user-0', { ending: { kind: 'hands', hands: 20 } }))
  s = must(start(s, 'user-0', 0, rng))
  s = playHands(s, 25, 0, rng)
  t.is(s.phase, 'finished')
  if (s.players.every((p) => p.stack > 0)) t.is(s.handIndex, 20)
  t.true(s.players.some((p) => p.place === 1))
  // The result shows on Home for a week.
  t.is(s.dueKind, 'expire')
  t.true(s.dueAt! >= 7 * 24 * H && s.dueAt! < 7 * 24 * H + H)
})

test('a game played to a date finishes the hand in play, then ends', (t) => {
  const rng = mulberry32(23)
  let s = slowRoom()
  t.false(
    start(must(configure(s, 'user-0', { ending: { kind: 'date', at: 5 } })), 'user-0', 10, rng).ok,
  )
  s = must(configure(s, 'user-0', { ending: { kind: 'date', at: 10 * H } }))
  s = must(start(s, 'user-0', 0, rng))
  s = playHands(s, 3, 0, rng)
  t.is(s.phase, 'playing')
  const hand = s.handIndex
  s = playHands(s, hand, 11 * H, rng)
  t.is(s.phase, 'finished')
  t.is(s.handIndex, hand)
})

test('a slow game keeps its last hands, and each player sees only their own cards in them', (t) => {
  const rng = mulberry32(31)
  let s = slowRoom()
  s = must(start(s, 'user-0', 0, rng))
  // Fold every hand at once: no showdowns, so nobody else's cards are ever shown.
  for (let i = 0; i < 400 && s.phase === 'playing' && s.handIndex <= SLOW_HISTORY + 4; i++) {
    if (s.dueKind === 'next-hand') s = tick(s, s.dueAt!, rng)
    else s = must(act(s, toActUser(s), { type: 'fold' }, 0))
  }
  t.is(s.history!.length, SLOW_HISTORY)
  for (const user of ['user-0', 'user-1']) {
    const view = viewFor(s, user)
    for (const { hand: h } of view.history) {
      t.is(h.deck.length, 0)
      for (const p of h.players) if (p.id !== view.you) t.is(p.hole.length, 0)
    }
  }
})

test('acting marks how far you have watched, and so does saying so', (t) => {
  const rng = mulberry32(41)
  let s = must(start(slowRoom(), 'user-0', 0, rng))
  const first = toActUser(s)
  s = must(act(s, first, { type: 'call' }, 0))
  t.deepEqual(viewFor(s, first).seen, { hand: 1, actions: 1 })
  const other = first === 'user-0' ? 'user-1' : 'user-0'
  t.is(viewFor(s, other).seen, null)
  s = must(markSeen(s, other))
  t.deepEqual(viewFor(s, other).seen, { hand: 1, actions: 1 })
})

test('quiet hours show only at a slow table', (t) => {
  const s = slowRoom(0, london)
  t.deepEqual(viewFor(s, 'user-0').players[1].quiet, london)
  const live = must(
    join(
      createRoom({ code: 'LIVEGM', kind: 'private', venue, host: person(0, london), now: 0 }),
      person(1, london),
      0,
    ),
  )
  t.is(viewFor(live, 'user-0').players[1].quiet, undefined)
})

// --- the wire ---------------------------------------------------------------

test('the protocol reads pre-actions, catching up, quiet hours and slow settings', (t) => {
  t.deepEqual(parseClientMessage(JSON.stringify({ t: 'pre', pre: { kind: 'check-fold' } })), {
    t: 'pre',
    pre: { kind: 'check-fold' },
  })
  t.deepEqual(parseClientMessage(JSON.stringify({ t: 'pre', pre: null })), { t: 'pre', pre: null })
  t.deepEqual(parseClientMessage(JSON.stringify({ t: 'pre', pre: { kind: 'call', amount: 40 } })), {
    t: 'pre',
    pre: { kind: 'call', amount: 40 },
  })
  t.is(parseClientMessage(JSON.stringify({ t: 'pre', pre: { kind: 'call' } })), null)
  t.is(parseClientMessage(JSON.stringify({ t: 'pre', pre: { kind: 'raise' } })), null)
  t.deepEqual(parseClientMessage(JSON.stringify({ t: 'seen' })), { t: 'seen' })

  const hello = {
    t: 'hello',
    token: 'x',
    name: 'A',
    avatar: { seed: 'a', backgroundColor: 'ffffff' },
    ring: null,
  }
  const withQuiet = parseClientMessage(JSON.stringify({ ...hello, quiet: london }))
  t.deepEqual(withQuiet?.t === 'hello' && withQuiet.quiet, london)
  const badQuiet = parseClientMessage(
    JSON.stringify({ ...hello, quiet: { from: 2000, to: 0, tz: 'Europe/London' } }),
  )
  t.true(badQuiet?.t === 'hello' && badQuiet.quiet === undefined)

  t.deepEqual(
    parseClientMessage(
      JSON.stringify({
        t: 'configure',
        settings: { moveHours: 4, ending: { kind: 'date', at: 1_800_000_000_000 } },
      }),
    ),
    { t: 'configure', settings: { moveHours: 4, ending: { kind: 'date', at: 1_800_000_000_000 } } },
  )
  t.is(parseClientMessage(JSON.stringify({ t: 'configure', settings: { moveHours: 2 } })), null)
})

test('level stacks sharing first split the prize, and an open game’s buy-in is not forgotten', (t) => {
  const rng = mulberry32(51)
  let s = must(start(slowRoom(), 'user-0', 0, rng))
  const opened = settle({}, viewFor(s, 'user-0'), 0)
  t.is(opened.delta, -s.buyIn)
  // Seven weeks later the game is still on: no second buy-in.
  const later = settle(opened.ledger, viewFor(s, 'user-0'), 50 * 24 * H)
  t.is(later.delta, 0)
  // Finished level.
  s = {
    ...s,
    phase: 'finished',
    players: s.players.map((p) => ({ ...p, place: 1 })),
  }
  const end = settle(later.ledger, viewFor(s, 'user-0'), 50 * 24 * H)
  t.true(end.won)
  t.is(end.delta, Math.floor(s.prize / 2))
})

// --- the catch-up -------------------------------------------------------------

test('every hand of a slow game is rebuilt move by move, ending where it really did', async (t) => {
  const { rebuild, catchUpFrames } = await import('@/lib/multiplayer/catchUp')
  const rng = mulberry32(61)
  let s = slowRoom()
  s = must(start(s, 'user-0', 0, rng))
  let rebuilt = 0
  let hands = 0
  for (let i = 0; i < 3000 && s.phase === 'playing' && hands < 60; i++) {
    if (s.dueKind === 'next-hand' || s.dueKind === 'pre') {
      s = tick(s, s.dueAt!, rng)
      continue
    }
    const legal = legalActions(s.hand!)!
    // A mix of lines: some showdowns, some folds, some raises.
    const r = rng()
    const action: Action =
      r < 0.15
        ? { type: 'fold' }
        : r < 0.3 && (legal.canRaise || legal.canBet)
          ? { type: legal.canBet ? 'bet' : 'raise', amount: legal.minRaiseTo }
          : legal.canCheck
            ? { type: 'check' }
            : { type: 'call' }
    const before = s.handIndex
    s = must(act(s, toActUser(s), action, 0))
    if (s.history!.length && s.history!.at(-1)!.index === before && s.dueKind === 'next-hand') {
      hands++
      const real = s.history!.at(-1)!.hand
      for (const user of ['user-0', 'user-1']) {
        const view = viewFor(s, user)
        const frames = rebuild(view.history.at(-1)!.hand, view.you)
        t.truthy(frames, `hand ${before}`)
        if (!frames) continue
        t.is(frames.length, real.actions.length + 1)
        // Never a card you may not see, in any frame.
        for (const f of frames) {
          t.is(f.deck.length, 0)
          for (const p of f.players) {
            const shownAtEnd = view.history.at(-1)!.hand.players.find((q) => q.id === p.id)!.hole
            if (p.id !== view.you) t.deepEqual(p.hole, f.result ? shownAtEnd : [])
          }
        }
        rebuilt++
      }
    }
  }
  t.true(rebuilt > 20)
  // Somebody who has seen nothing since the deal is shown every hand kept.
  const fresh = viewFor(
    { ...s, players: s.players.map((p) => ({ ...p, seen: undefined })) },
    'user-0',
  )
  t.true(catchUpFrames(fresh).length > 10)
  // Somebody who has just acted has nothing to catch up on.
  const lastActor = s.hand!.actions.at(-1)!.playerId
  const mine = viewFor(s, s.players.find((p) => p.id === lastActor)!.userId!)
  t.is(catchUpFrames(mine).length, 0)
})

test('a slow game deals itself when its last seat fills, so the host can send the code and go', (t) => {
  const rng = mulberry32(71)
  const open = createRoom({ code: 'SLOWGM', kind: 'slow', venue, host: person(0), now: 0 })
  // Without a deck to deal with, a join only seats (a live room's host still deals).
  t.is(must(join(open, person(1), 5)).phase, 'lobby')
  const dealt = must(join(open, person(1), 5, rng))
  t.is(dealt.phase, 'playing')
  t.is(dealt.startedAt, 5)
  t.is(dealt.dueKind, 'turn')
  // Not full yet: still waiting.
  const three = must(configure(open, 'user-0', { seats: 3 }))
  t.is(must(join(three, person(1), 5, rng)).phase, 'lobby')
  // A live private room never deals itself.
  const live = createRoom({ code: 'LIVEGM', kind: 'private', venue, host: person(0), now: 0 })
  const two = must(configure(live, 'user-0', { seats: 2 }))
  t.is(must(join(two, person(1), 5, rng)).phase, 'lobby')
})
