import test from 'ava'
import { VENUES } from '@/config/venues'
import { mulberry32 } from '@/lib/poker/cards'
import { joinedPush } from '@/lib/multiplayer/nudges'
import { parseClientMessage } from '@/lib/multiplayer/protocol'
import {
  closeRoom,
  createRoom,
  disconnect,
  IDLE_EXPIRE_MS,
  join,
  leave,
  type Result,
  type RoomKind,
  type RoomState,
  start,
} from '@/lib/multiplayer/room'
import { cardFor, liveCardHolder, liveCardStale } from '@/lib/multiplayer/slowCard'

const must = (r: Result): RoomState => {
  if (!r.ok) throw new Error(r.error)
  return r.state
}
const person = (n: number) => ({
  userId: `user-${n}`,
  name: `P${n}`,
  avatar: { seed: `s${n}`, backgroundColor: 'b6e3f4' },
  ring: null,
})
const open = (kind: RoomKind = 'private') =>
  createRoom({ code: 'ABCDEF', kind, venue: VENUES[1], host: person(0), now: 0 })

test('a host can be away while people join, come back, and deal', (t) => {
  let s = disconnect(open(), 'user-0', 1000)
  t.is(s.phase, 'lobby')
  s = must(join(s, person(1), 2000))
  t.is(s.hostUserId, 'user-0')
  s = must(join(s, person(0), 3000))
  t.is(s.players.length, 2)
  t.is(must(start(s, 'user-0', 4000, mulberry32(1))).phase, 'playing')
})

test("a live room is in its host's index until the deal, and nobody else's", (t) => {
  t.is(liveCardHolder(null), null)
  const s = must(join(open(), person(1), 0))
  t.is(liveCardHolder(s), 'user-0')
  // Standing up passes it on; the last one out leaves it nobody's.
  const passed = leave(s, 'user-0', 0)
  t.is(liveCardHolder(passed), 'user-1')
  t.is(liveCardHolder(leave(passed, 'user-1', 0)), null)
  t.is(liveCardHolder(must(start(s, 'user-0', 0, mulberry32(1)))), null)
  // Slow games have their own index.
  t.is(liveCardHolder(open('slow')), null)
})

test('only a live card is marked live, and only it goes stale', (t) => {
  const live = cardFor(open(), 'user-0', { watching: false, now: 0 })
  const slow = cardFor(open('slow'), 'user-0', { watching: false, now: 0 })
  t.true(live.live)
  t.is(slow.live, undefined)
  t.false(liveCardStale(live, IDLE_EXPIRE_MS))
  t.true(liveCardStale(live, IDLE_EXPIRE_MS + 1))
  t.false(liveCardStale(slow, IDLE_EXPIRE_MS + 1))
})

test('what the host is told when somebody joins', (t) => {
  const news = { code: 'ABCDEF', name: 'Sam', slow: false, seated: 2, maxSeats: 4, dealt: false }
  const live = joinedPush(news)!
  t.is(live.copy.title, 'Sam joined your table')
  t.is(live.copy.body, '2 of 4 seated. Deal when you’re ready.')
  t.is(live.url, '/game/room?code=ABCDEF')
  t.true(live.live)
  // They are waiting for it, so quiet hours do not stop it. A slow game's can wait.
  t.true(live.always)
  const slow = joinedPush({ ...news, slow: true, dealt: true })!
  t.is(slow.copy.title, 'Sam joined your slow game')
  t.is(slow.copy.body, 'Every seat is taken, so the game has started.')
  t.false(slow.live)
  t.false(slow.always)
  // Two people joining are two notifications.
  t.not(joinedPush({ ...news, seated: 3 })!.tag, live.tag)
  t.is(joinedPush({ ...news, name: '' }), null)
  t.is(joinedPush({ ...news, code: 'nope' }), null)
  t.is(joinedPush(null), null)
})

test('the host can close the room for everybody, before the deal only', (t) => {
  t.deepEqual(parseClientMessage(JSON.stringify({ t: 'close' })), { t: 'close' })
  for (const kind of ['private', 'slow'] as const) {
    const s = must(join(open(kind), person(1), 0))
    t.deepEqual(closeRoom(s, 'user-1'), { ok: false, error: 'not-host' })
    const closed = must(closeRoom(s, 'user-0'))
    t.is(closed.phase, 'closed')
    t.is(closed.dueAt, null)
    t.is(liveCardHolder(closed), null)
    t.false(join(closed, person(2), 0).ok)
    const dealt = must(start(s, 'user-0', 0, mulberry32(1)))
    t.deepEqual(closeRoom(dealt, 'user-0'), { ok: false, error: 'started' })
  }
})
