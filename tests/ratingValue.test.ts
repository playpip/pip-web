import test from 'ava'
import type { HeroDecision } from '@/lib/coach'
import type { HandEvent, HandRecord } from '@/lib/handRecord'
import { cardFromString } from '@/lib/poker/cards'
import { validateHands } from '@/lib/rating'
import { ratedDecisionsOf } from '@/lib/rating/hand'
import { VALUE, gradeValueSpots, missedValue } from '@/lib/rating/value'

// A missed value bet (lib/rating/value): checked to you with a hand well
// ahead, a bet costs nothing and counts, a check costs a share of the pot.

const BB = 100
const cards = (...s: string[]) => s.map(cardFromString)
const QUADS = cards('As', 'Ah')
const AIR = cards('7c', '2d')
const RIVER = cards('Ad', 'Ac', 'Kh', '8s', '3d')

function spot(over: Partial<HeroDecision> = {}): HeroDecision {
  return {
    pot: 20 * BB,
    toCall: 0,
    opponents: 1,
    selectivity: [0.3],
    board: RIVER,
    committed: 0,
    checkedTo: { last: true },
    ...over,
  }
}

function record(hole: ReturnType<typeof cards>, type: 'check' | 'bet', d = spot()): HandRecord {
  return {
    handNo: 7,
    smallBlind: BB / 2,
    bigBlind: BB,
    events: [
      {
        kind: 'action',
        playerId: 'you',
        playerName: 'You',
        type,
        amount: type === 'bet' ? 10 * BB : undefined,
        decision: d,
      },
    ],
    community: RIVER,
    reveals: [{ playerId: 'you', playerName: 'You', cards: hole }],
    summary: '',
  }
}

test('checking back the river with a hand that cannot lose costs the full share', (t) => {
  const [g] = gradeValueSpots(record(QUADS, 'check'))
  t.is(g.kind, 'river-value')
  t.is(g.stake, 20)
  t.true(Math.abs(g.loss - VALUE.share * 20) < 0.01)
})

test('betting it costs nothing, and counts', (t) => {
  const [g] = gradeValueSpots(record(QUADS, 'bet'))
  t.deepEqual(
    { kind: g.kind, loss: g.loss, stake: g.stake },
    { kind: 'river-value', loss: 0, stake: 20 },
  )
})

test('a check with players still to act costs less', (t) => {
  const [g] = gradeValueSpots(record(QUADS, 'check', spot({ checkedTo: { last: false } })))
  t.true(Math.abs(g.loss - VALUE.share * VALUE.earlier * 20) < 0.01)
})

test('a hand that is not well ahead is not graded, check or bet', (t) => {
  t.deepEqual(gradeValueSpots(record(AIR, 'check')), [])
  t.deepEqual(gradeValueSpots(record(AIR, 'bet')), [])
})

test('a snapshot without the checked-to mark is not graded', (t) => {
  t.deepEqual(gradeValueSpots(record(QUADS, 'check', spot({ checkedTo: undefined }))), [])
})

test('the cost starts from nothing at the line', (t) => {
  t.is(missedValue(VALUE.ahead - 0.01, true), 0)
  t.is(missedValue(VALUE.ahead, true), 0)
  t.true(missedValue(VALUE.ahead + 0.01, true) < 0.02)
  t.is(missedValue(1, true), VALUE.share)
})

test('a huge pot stays inside what the server accepts', (t) => {
  const rated = ratedDecisionsOf(record(QUADS, 'check', spot({ pot: 500 * BB })), [])
  t.is(rated.length, 1)
  const NOW = Date.UTC(2026, 11, 7)
  t.true(validateHands([{ at: NOW, decisions: rated }], 0, NOW).ok)
})
