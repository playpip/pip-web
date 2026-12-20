import test from 'ava'
import { DEEP_MIN_HANDS, type DeepCoachInput, deepRead } from '@/lib/deepCoach'
import {
  memberReportRow,
  memberReviewRow,
  reportRowLine,
  reviewRowLine,
} from '@/lib/membership/memberCard'
import { emptySeatStats } from '@/lib/reads'
import { reportTeaser } from '@/lib/review/teaser'
import type { ReviewSession } from '@/lib/review/types'

// A member's card on the lobby (docs/membership.md → "The member card").
//
// What has to hold: the report row never says anything the report does not,
// and the review row is only offered for a finished session of the player's
// own with hands in it.

const input = (over: Partial<DeepCoachInput> = {}): DeepCoachInput => ({
  tendencies: emptySeatStats(),
  stats: {
    handsPlayed: 0,
    handsWon: 0,
    biggestPot: 0,
    showdownsWon: 0,
    tournamentsEntered: 0,
    tournamentsWon: 0,
  },
  venueRecords: {},
  rollHistory: [],
  ...over,
})

const tendencies = (handsDealt: number, vpipHands: number) => ({
  ...emptySeatStats(),
  handsDealt,
  vpipHands,
})

test('under the hand minimum the row counts towards the report', (t) => {
  const read = deepRead(input({ tendencies: tendencies(48, 20) }))
  const row = memberReportRow(read, 48)
  t.deepEqual(row, { kind: 'counting', hands: 48, of: DEEP_MIN_HANDS })
  t.is(reportRowLine(row), `It opens at ${DEEP_MIN_HANDS} hands. You have played 48.`)
})

test('with a finding the row is the report’s own top line', (t) => {
  const read = deepRead(input({ tendencies: tendencies(340, 260) }))
  const teaser = reportTeaser(read)
  const row = memberReportRow(read, 340)
  t.truthy(teaser)
  t.is(row.kind, 'finding')
  if (row.kind !== 'finding' || !teaser) return
  t.is(row.title, teaser.title)
  t.is(row.sample, teaser.sample)
  t.regex(reportRowLine(row), new RegExp(`^Counted over ${teaser.sample} ${teaser.unit}\\.`))
})

test('past the minimum with nothing found, the row says so', (t) => {
  const read = deepRead(input({ tendencies: tendencies(400, 120) }))
  t.deepEqual(read.leaks, [])
  const row = memberReportRow(read, 400)
  t.deepEqual(row, { kind: 'clear', hands: 400 })
  t.is(reportRowLine(row), 'Nothing to fix over 400 hands.')
})

const session = (over: Partial<ReviewSession> = {}): ReviewSession => ({
  venueId: 'garage',
  venueName: 'Friends’ Garage',
  accent: '#7C8CF0',
  cash: false,
  startedAt: 0,
  endedAt: 1,
  outcome: null,
  hands: [
    {
      record: {
        handNo: 1,
        smallBlind: 25,
        bigBlind: 50,
        events: [],
        community: [],
        reveals: [],
        summary: '',
      },
      decisions: [],
    },
  ],
  dropped: 0,
  ...over,
})

test('no review row without a finished session of your own with hands in it', (t) => {
  t.is(memberReviewRow(null), null)
  t.is(memberReviewRow(session({ endedAt: null })), null)
  t.is(memberReviewRow(session({ hands: [] })), null)
  t.is(memberReviewRow(session({ owner: { handle: 'ada', name: 'Ada' } })), null)
})

test('the review row names the table and opens the right review', (t) => {
  const solo = memberReviewRow(session())
  t.deepEqual(solo, {
    venueName: 'Friends’ Garage',
    hands: 1,
    toLookAt: 0,
    href: '/game/review',
  })
  if (solo) t.is(reviewRowLine(solo), '1 hand. No call or fold marked wrong.')
  const room = memberReviewRow(session({ room: { code: 'ABCD', kind: 'private' } }))
  t.is(room?.href, '/game/review?room=ABCD')
  t.is(
    reviewRowLine({ venueName: 'x', hands: 40, toLookAt: 3, href: '/game/review' }),
    '40 hands. 3 decisions to look at.',
  )
})
