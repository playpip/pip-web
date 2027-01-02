import { readFileSync } from 'node:fs'
import test from 'ava'
import { AFTER_HOURS_EXAM, KITCHEN_TABLE, LATE_TABLES, VENUES, venueById } from '@/config/venues'
import { type RoadPlayer, homeRoad, lateKeys, nextOn } from '@/lib/road/next'
import { LADDER_PLACES, ladderRoad, lateRoad } from '@/lib/road/steps'
import { refuseSitDown } from '@/lib/sitDown'

// What to do next (lib/road/next): one answer for Home's road card and for the
// roads, always something the player can really go and do.

const W = { entered: 1, won: 1, bestFinish: 1, fastestWinHands: 20 }
const won = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, W]))
const LADDER = VENUES.map((v) => v.id)
const passed = { [AFTER_HOURS_EXAM]: { best: 8, tries: 1, passed: '2027-01-02' } }
const player = (o: Partial<RoadPlayer> = {}): RoadPlayer => ({
  records: {},
  exams: {},
  member: false,
  roll: 50_000_000,
  broke: false,
  ...o,
})
const money = (n: number) => String(n)
const ladder = (p: RoadPlayer) => nextOn('ladder', ladderRoad(p.records), p, money)
const late = (p: RoadPlayer) => nextOn('late', lateRoad(p.records), p, money)

test('the next step says what, how, and what it opens', (t) => {
  const p = player({ records: { garage: { ...W, won: 0, bestFinish: 3, showdown: true } } })
  const next = ladder(p)
  t.is(next.kind, 'step')
  t.is(next.title, 'Knock someone out')
  t.regex(next.line, /chips\. Win the table and The Pub opens\./)
  t.is(next.go, "Play Friends' Garage")
  t.is(next.href, '/game/table/garage')
})

test('short of chips it is the room behind you, and out of them the Kitchen Table', (t) => {
  const records = won('garage', 'pub')
  const short = ladder(player({ records, roll: 400 }))
  t.is(short.kind, 'rebuild')
  t.is(short.href, '/game/table/pub')
  t.regex(short.line, /750.*400/)
  const broke = ladder(player({ records, roll: 20, broke: true }))
  t.is(broke.kind, 'free')
  t.is(broke.href, `/game/table/${KITCHEN_TABLE.id}`)
})

test('wherever you are on the ladder, the button opens a table you can sit at', (t) => {
  for (let n = 0; n <= LADDER_PLACES.length; n++) {
    for (const roll of [100, 400, 5_000, 300_000, 50_000_000]) {
      const p = player({ records: won(...LADDER_PLACES.slice(0, n).map((v) => v.id)), roll })
      const next = ladder(p)
      const id = next.href.split('/').at(-1) ?? ''
      const venue = venueById(id)
      t.truthy(venue, next.href)
      const input = {
        roll,
        escrow: null,
        venueRecords: won(...LADDER_PLACES.slice(0, n).map((v) => v.id)),
        challengeWins: [],
        challengesPlayed: 0,
      }
      if (venue) t.is(refuseSitDown(venue, input, 'd', false), null, `${n} won, ${roll}: ${id}`)
    }
  }
})

test('After hours asks for its keys one at a time, in the order they can be done', (t) => {
  t.is(late(player()).title, 'Win The Main Event')
  const winner = player({ records: won(...LADDER) })
  t.is(late(winner).href, '/membership?for=after-hours')
  t.is(late({ ...winner, member: true }).href, `/game/exam/${AFTER_HOURS_EXAM}`)
  const open = { ...winner, member: true, exams: passed }
  t.true(lateKeys(open).every((k) => k.done))
  t.is(late(open).kind, 'step')
  t.is(late(open).href, `/game/table/${LATE_TABLES[0].id}`)
  // The keys are the same three things the table itself asks for.
  const input = {
    roll: open.roll,
    escrow: null,
    venueRecords: won(...LADDER),
    challengeWins: [],
    challengesPlayed: 0,
    exams: passed,
  }
  t.is(refuseSitDown(LATE_TABLES[0], input, 'd', true), null)
})

test('Home shows the ladder until After hours is the next thing', (t) => {
  t.is(homeRoad(player()), 'ladder')
  const winner = player({ records: won(...LADDER) })
  t.is(homeRoad(winner), 'ladder', 'The Invitational is still ahead')
  t.is(homeRoad({ ...winner, member: true, exams: passed }), 'late')
  const all = won(...LADDER, 'invitational')
  t.is(homeRoad(player({ records: all })), 'late', 'nothing left but the way in')
  t.is(homeRoad(player({ records: { ...all, ...won(...LATE_TABLES.map((v) => v.id)) } })), 'ladder')
})

test('Home and the roads ask the same question', (t) => {
  for (const file of ['RoadCard', 'LadderRoad']) {
    const src = readFileSync(
      new URL(`../src/components/road/${file}.tsx`, import.meta.url),
      'utf-8',
    )
    t.regex(src, /nextOn\(late \? 'late' : 'ladder', bends, player, money\)/, file)
  }
})
