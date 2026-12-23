import test from 'ava'
import type { GradedDecision } from '@/lib/review/grade'
import { tallySession } from '@/lib/review/session'
import { countMoves } from '@/lib/review/heroMove'
import { headlineOf, MOVE_ROWS, outcomeLine, summariseSession } from '@/lib/review/summary'
import type { ReviewHand, ReviewSession } from '@/lib/review/types'

// The screen a review opens on (docs/review.md → "It opens on a summary").
//
// What has to hold: every number is the tally's, every graded move is counted
// once under the five ratings the felt uses, and the sentence at the top is a
// count, never a percentage.

let at = 0
const decision = (grade: GradedDecision['grade'], bb: number): GradedDecision => ({
  // One event each: a hand's moves are kept one per event.
  eventIndex: at++,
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

test('the moves are counted once each, all five in order, zeros included', (t) => {
  const s = session([
    hand(200, [decision('sound', 2), decision('sharp', 4)]),
    hand(-300, [decision('costly', -6)]),
    hand(0, [decision('close', 0)]),
  ])
  const summary = summariseSession(s)
  t.deepEqual(
    summary.moves.map((m) => [m.verdict, m.label, m.count]),
    [
      ['brilliant', 'Brilliant', 1],
      ['good', 'Good', 1],
      ['standard', 'Standard', 1],
      ['mistake', 'Mistake', 0],
      ['blunder', 'Blunder', 1],
    ],
  )
  t.is(summary.moves.length, MOVE_ROWS.length)
  const counted = summary.moves.reduce((n, m) => n + m.count, 0)
  t.is(counted, summary.tally.priced, 'the rows add up to the tally’s priced decisions')
  t.deepEqual(summary.tally, tallySession(s))
})

test('the stack starts at nought and ends on the tally’s chips', (t) => {
  const summary = summariseSession(session([hand(200), hand(-300), hand(50)]))
  t.deepEqual(summary.stack, [0, 200, -100, -50])
  t.is(summary.stack.at(-1), summary.tally.chips)
})

test('the headline is a count, and says nothing it has not counted', (t) => {
  const of = (hands: ReviewHand[]) => headlineOf(countMoves(session(hands)))
  t.is(of([hand(0)]), 'No move in this session could be graded.')
  t.is(of([hand(0, [decision('close', 0)])]), 'You made no mistakes in 1 graded move.')
  t.is(
    of([hand(0, [decision('sound', 2), decision('sharp', 3)])]),
    'You made no mistakes in 2 graded moves.',
  )
  t.is(
    of([hand(0, [decision('sound', 2), decision('slip', -1.5), decision('costly', -5)])]),
    'You made 1 mistake and 1 blunder in 3 graded moves.',
  )
  for (const line of [of([hand(0, [decision('sound', 2), decision('slip', -1)])])]) {
    t.notRegex(line, /%|big blind|price/)
  }
})

test('somebody else’s game is told in their name', (t) => {
  const s = session([hand(0, [decision('sound', 2), decision('slip', -1)])], {
    owner: { handle: 'ada', name: 'Ada' },
  })
  t.regex(summariseSession(s).headline, /^Ada made 1 mistake in 2/)
})

test('the outcome line reads the way the hand list always did', (t) => {
  const money = (n: number) => n.toLocaleString('en-GB')
  t.is(outcomeLine(session([], { endedAt: null }), money), 'Still at the table')
  // Over with no result: a multiplayer game you stood up from.
  t.is(outcomeLine(session([]), money), 'Left before the end')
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
