import test from 'ava'
import type { GradedDecision } from '@/lib/review/grade'
import { tallySession } from '@/lib/review/session'
import { GRADE_ROWS, headlineOf, outcomeLine, summariseSession } from '@/lib/review/summary'
import type { ReviewHand, ReviewSession } from '@/lib/review/types'

// The screen a review opens on (docs/review.md → "It opens on a summary").
//
// What has to hold: every number is the tally's, every grade is counted once,
// and the sentence at the top is a count, never a percentage.

const decision = (grade: GradedDecision['grade'], bb: number): GradedDecision => ({
  eventIndex: 0,
  street: 'flop',
  folded: false,
  required: 0.3,
  equity: 0.5,
  toCall: 100,
  pot: 300,
  margin: bb * 50,
  bb,
  grade,
  verdict:
    grade === 'close' ? 'unknowable' : grade === 'slip' || grade === 'costly' ? 'wrong' : 'right',
})

const hand = (heroDelta: number, decisions: GradedDecision[] = []): ReviewHand => ({
  record: {
    handNo: 1,
    smallBlind: 25,
    bigBlind: 50,
    events: [],
    community: [],
    reveals: [],
    summary: '',
    heroDelta,
  },
  decisions,
})

const session = (hands: ReviewHand[], over: Partial<ReviewSession> = {}): ReviewSession => ({
  venueId: 'garage',
  venueName: 'Friends’ Garage',
  accent: '#7C8CF0',
  cash: false,
  startedAt: 0,
  endedAt: 1,
  outcome: null,
  hands,
  dropped: 0,
  ...over,
})

test('the grades are counted once each, all five in order, zeros included', (t) => {
  const s = session([
    hand(200, [decision('sound', 2), decision('sharp', 4)]),
    hand(-300, [decision('costly', -6)]),
    hand(0, [decision('close', 0)]),
  ])
  const summary = summariseSession(s)
  t.deepEqual(
    summary.grades.map((g) => [g.grade, g.count]),
    [
      ['sharp', 1],
      ['sound', 1],
      ['close', 1],
      ['slip', 0],
      ['costly', 1],
    ],
  )
  t.is(summary.grades.length, GRADE_ROWS.length)
  const counted = summary.grades.reduce((n, g) => n + g.count, 0)
  t.is(counted, summary.tally.priced, 'the rows add up to the tally’s priced decisions')
  t.deepEqual(summary.tally, tallySession(s))
})

test('the stack starts at nought and ends on the tally’s chips', (t) => {
  const summary = summariseSession(session([hand(200), hand(-300), hand(50)]))
  t.deepEqual(summary.stack, [0, 200, -100, -50])
  t.is(summary.stack.at(-1), summary.tally.chips)
})

test('the headline is a count, and says nothing it has not counted', (t) => {
  const of = (hands: ReviewHand[]) => headlineOf(tallySession(session(hands)))
  t.is(of([hand(0)]), 'No call or fold in this session came down to the price.')
  t.is(
    of([hand(0, [decision('close', 0)])]),
    'Every call and fold the price could weigh was too close to call either way.',
  )
  t.is(
    of([hand(0, [decision('sound', 2), decision('sharp', 3)])]),
    'You got all 2 calls and folds the price could settle right.',
  )
  t.is(
    of([hand(0, [decision('sound', 2), decision('slip', -1.5), decision('costly', -5)])]),
    'You got 1 of 3 calls and folds right, and gave up 6.5 big blinds on the rest.',
  )
  for (const line of [of([hand(0, [decision('sound', 2), decision('slip', -1)])])]) {
    t.notRegex(line, /%/)
  }
})

test('somebody else’s game is told in their name', (t) => {
  const s = session([hand(0, [decision('sound', 2), decision('slip', -1)])], {
    owner: { handle: 'ada', name: 'Ada' },
  })
  t.regex(summariseSession(s).headline, /^Ada got 1 of 2/)
})

test('the outcome line reads the way the hand list always did', (t) => {
  const money = (n: number) => n.toLocaleString('en-GB')
  t.is(outcomeLine(session([]), money), 'Still at the table')
  t.is(outcomeLine(session([], { outcome: { kind: 'won', seats: 6 } }), money), 'You took it down')
  t.is(
    outcomeLine(session([], { outcome: { kind: 'busted', place: 4, seats: 6 } }), money),
    'Knocked out 4th of 6',
  )
  t.is(
    outcomeLine(session([], { outcome: { kind: 'stood-up', rollDelta: 1240 } }), money),
    'Stood up +1,240',
  )
})
