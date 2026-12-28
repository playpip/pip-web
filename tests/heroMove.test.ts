import test from 'ava'
import { type HeroDecision, scoreDecisions } from '@/lib/coach'
import type { HandRecord } from '@/lib/handRecord'
import { cardFromString } from '@/lib/poker/cards'
import { highlightsOfHand } from '@/lib/review/highlights'
import { type GradedDecision, gradeDecision, isGraded } from '@/lib/review/grade'
import {
  buildHeroMoves,
  countMoves,
  handVerdict,
  hasMistake,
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

test('the Mistakes list holds exactly the hands the mistake count counted', (t) => {
  // A Pool Hall review said 3 mistakes and listed 6 hands (2026-12-27): the
  // list went by the pot's price alone, the count by the whole verdict.
  const slip: GradedDecision = {
    eventIndex: 0,
    street: 'preflop',
    folded: true,
    required: 0.3,
    equity: 0.6,
    toCall: 100,
    pot: 250,
    margin: 200,
    bb: -2,
    grade: 'slip',
    verdict: 'wrong',
  }
  const move = (over: Partial<HeroMove>): HeroMove => ({
    eventIndex: 0,
    kind: 'open',
    action: 'fold',
    verdict: 'good',
    better: null,
    cost: 0,
    ...over,
  })
  const r = record(AIR, 'fold', spot())
  // The price says call, the opening chart says fold: the review calls it good.
  const goodFold = { record: r, decisions: [slip], moves: [move({})] }
  // A missed bet and a loose open, neither of which is a priced call or fold.
  const missedBet = {
    record: r,
    decisions: [],
    moves: [move({ kind: 'value', action: 'check', verdict: 'blunder', better: 'bet', cost: 4 })],
  }
  const looseOpen = {
    record: r,
    decisions: [],
    moves: [move({ action: 'raise', verdict: 'mistake', better: 'fold', cost: 1 })],
  }
  const hands = [goodFold, missedBet, looseOpen]
  const counts = countMoves({ hands })
  t.is(counts.mistake + counts.blunder, 2)
  t.deepEqual(hands.filter(hasMistake), [missedBet, looseOpen])
  t.deepEqual(hands.map(handVerdict), ['good', 'blunder', 'mistake'])
  t.deepEqual(highlightsOfHand(goodFold, 0), [], 'no chip calls that fold wrong either')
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
