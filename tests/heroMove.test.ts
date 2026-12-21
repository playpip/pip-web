import test from 'ava'
import { type HeroDecision, scoreDecisions } from '@/lib/coach'
import type { HandRecord } from '@/lib/handRecord'
import { cardFromString } from '@/lib/poker/cards'
import { type GradedDecision, gradeDecision, isGraded } from '@/lib/review/grade'
import {
  buildHeroMoves,
  countMoves,
  type HeroMove,
  heroMoveLine,
  heroMovesOf,
} from '@/lib/review/heroMove'

// Your own moves, graded on what you could see, with the better move named
// (docs/review.md → "Your moves are graded on what you could see").
//
// What has to hold: the verdict is the decision, never the result; a mistake
// names the move that was better; a bet that needed folds gets no verdict and
// no better move; and no line uses a word a new player has not met.

const BB = 100
const cards = (...s: string[]) => s.map(cardFromString)
const RIVER = cards('Ad', 'Ac', 'Kh', '8s', '3d')

function spot(over: Partial<HeroDecision> = {}): HeroDecision {
  return {
    pot: 20 * BB,
    toCall: 0,
    opponents: 1,
    selectivity: [0.3],
    board: RIVER,
    committed: 0,
    ...over,
  }
}

function record(
  hole: ReturnType<typeof cards>,
  type: 'check' | 'bet' | 'call' | 'fold',
  decision: HeroDecision,
  amount?: number,
): HandRecord {
  return {
    handNo: 7,
    smallBlind: BB / 2,
    bigBlind: BB,
    events: [{ kind: 'action', playerId: 'you', playerName: 'You', type, amount, decision }],
    community: RIVER,
    reveals: [{ playerId: 'you', playerName: 'You', cards: hole }],
    summary: '',
  }
}

function movesOf(r: HandRecord): HeroMove[] {
  const scored = scoreDecisions(r)
  const graded = scored.filter(isGraded).map((s) => gradeDecision(s, r.bigBlind))
  return buildHeroMoves(r, scored, graded)
}

const QUADS = cards('As', 'Ah')
const AIR = cards('7c', '2d')

test('checking a hand that cannot lose is a mistake, and the better move is a bet', (t) => {
  const [move] = movesOf(record(QUADS, 'check', spot({ checkedTo: { last: true } })))
  t.is(move.kind, 'value')
  t.is(move.better, 'bet')
  t.true(move.verdict === 'mistake' || move.verdict === 'blunder')
  t.regex(heroMoveLine(move), /Betting was better/)
})

test('betting it is good, with nothing better to name', (t) => {
  const [move] = movesOf(record(QUADS, 'bet', spot({ checkedTo: { last: true } }), 10 * BB))
  t.is(move.verdict, 'good')
  t.is(move.better, null)
})

test('calling a big bet with nothing is wrong, and the better move is a fold', (t) => {
  const [move] = movesOf(record(AIR, 'call', spot({ toCall: 20 * BB })))
  t.is(move.kind, 'price')
  t.is(move.better, 'fold')
  t.true(move.cost > 0)
  t.regex(heroMoveLine(move), /Folding was better\.$/)
})

test('folding the best hand to a small bet is wrong, and the better move is a call', (t) => {
  const [move] = movesOf(record(QUADS, 'fold', spot({ toCall: 2 * BB })))
  t.is(move.better, 'call')
  t.regex(heroMoveLine(move), /Calling was better\.$/)
})

test('a bet that was behind if called gets no verdict and no better move', (t) => {
  const [move] = movesOf(record(AIR, 'bet', spot(), 10 * BB))
  t.is(move.kind, 'bet')
  t.is(move.verdict, 'standard')
  t.is(move.better, null)
  t.is(move.cost, 0)
  t.regex(heroMoveLine(move), /No clear best move/)
})

test('a hand kept before moves were stored still grades its calls and folds', (t) => {
  const decision: GradedDecision = {
    eventIndex: 3,
    street: 'river',
    folded: false,
    required: 0.4,
    equity: 0.1,
    toCall: 500,
    pot: 750,
    margin: -375,
    bb: -3.75,
    grade: 'slip',
    verdict: 'wrong',
  }
  const hand = { record: record(AIR, 'check', spot()), decisions: [decision] }
  const [move] = heroMovesOf(hand)
  t.is(move.verdict, 'mistake')
  t.is(move.better, 'fold')
  t.deepEqual(countMoves({ hands: [hand] }), {
    brilliant: 0,
    good: 0,
    standard: 0,
    mistake: 1,
    blunder: 0,
  })
})

test('no line uses poker shorthand', (t) => {
  const lines = [
    record(QUADS, 'check', spot({ checkedTo: { last: true } })),
    record(AIR, 'call', spot({ toCall: 20 * BB })),
    record(QUADS, 'fold', spot({ toCall: 2 * BB })),
    record(AIR, 'bet', spot(), 10 * BB),
  ]
    .flatMap(movesOf)
    .map(heroMoveLine)
  t.true(lines.length >= 4)
  for (const line of lines) {
    t.notRegex(line, /equity|range|priced|big blind|\bbb\b|EV|pot odds/i)
  }
})
