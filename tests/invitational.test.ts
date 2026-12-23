// The Invitational and the rooms above the nosebleeds: who gets in, and the one
// way a table this dear could break the economy.

import test from 'ava'
import { rosterFor } from '@/config/cast'
import { SOUVENIRS } from '@/config/shop'
import { RING_TABLES, THE_INVITATIONAL, VENUES, seatChoices } from '@/config/venues'
import { rewardFor, yourTable } from '@/lib/dailyReward'
import { nextUp } from '@/lib/nextUp'
import { refuseSitDown, type SitDownInput } from '@/lib/sitDown'
import type { VenueRecord } from '@/store/profile'

const RICH = 96_000_000
const won = (...ids: string[]): Record<string, VenueRecord> =>
  Object.fromEntries(
    ids.map((id) => [id, { entered: 1, won: 1, bestFinish: 1, fastestWinHands: 20 }]),
  )
const CLEARED = won(...VENUES.map((v) => v.id))
const player = (roll: number, venueRecords: Record<string, VenueRecord> = {}): SitDownInput => ({
  roll,
  escrow: null,
  venueRecords,
  challengeWins: [],
  challengesPlayed: 0,
})
const refusal = (p: SitDownInput) => refuseSitDown(THE_INVITATIONAL, p, 'd', true)

test('chips alone do not open it, and neither does turning up', (t) => {
  t.is(refusal(player(RICH)), 'not-invited')
  t.is(refusal(player(100)), 'not-invited', 'the invitation is asked about before the money')
  const entered = { mainevent: { entered: 9, won: 0, bestFinish: 2, fastestWinHands: null } }
  t.is(refusal(player(RICH, entered)), 'not-invited')
})

test('a Main Event winner gets in for the buy-in', (t) => {
  t.is(refusal(player(THE_INVITATIONAL.buyIn, won('mainevent'))), null)
  t.is(refusal(player(THE_INVITATIONAL.buyIn - 1, won('mainevent'))), 'cannot-afford')
})

test('it is not a rung, so the daily reward never pays out in its buy-ins', (t) => {
  t.false(VENUES.some((v) => v.id === THE_INVITATIONAL.id))
  for (const records of [CLEARED, { ...CLEARED, ...won(THE_INVITATIONAL.id) }]) {
    t.is(yourTable(records).id, 'mainevent')
  }
  t.is(rewardFor(1, yourTable(CLEARED).buyIn, false).chips, 1_000_000)
})

test('it pays a buy-in a chair, seats its own regulars, and sells its souvenir', (t) => {
  t.is(THE_INVITATIONAL.prize, THE_INVITATIONAL.buyIn * THE_INVITATIONAL.seats)
  t.is(seatChoices(THE_INVITATIONAL), null)
  t.true(rosterFor(THE_INVITATIONAL).length >= THE_INVITATIONAL.seats - 1)
  t.truthy(SOUVENIRS.find((s) => s.requiresVenueWin === THE_INVITATIONAL.id)?.blurb)
})

test('Home points at it once the ladder is cleared, until it is won', (t) => {
  t.is(nextUp(player(RICH, CLEARED), 'd').kind, 'invitational')
  t.not(nextUp(player(9_999_999, CLEARED), 'd').kind, 'invitational')
  t.is(nextUp(player(RICH, won('garage')), 'd').kind, 'ladder')
  const all = { ...CLEARED, ...won(THE_INVITATIONAL.id) }
  t.not(nextUp(player(RICH, all), 'd').kind, 'invitational')
})

test('every Rail room is 100 big blinds deep and dearer than the last', (t) => {
  RING_TABLES.forEach((room, i) => {
    t.is(room.buyIn, room.bigBlind * 100, room.id)
    if (i === 0) return
    t.true(room.buyIn > RING_TABLES[i - 1].buyIn, room.id)
    t.true((room.ai.skill ?? 1) > (RING_TABLES[i - 1].ai.skill ?? 1), room.id)
  })
})
