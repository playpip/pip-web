import test from 'ava'
import { readFileSync } from 'node:fs'
import { ACCURACY, accuracyOf } from '@/lib/review/accuracy'
import type { HeroMove } from '@/lib/review/heroMove'
import type { ReviewHand } from '@/lib/review/types'

// A game's accuracy (docs/review.md, "Accuracy"): what was given up costs, by its
// share of the pot, an easy answer counts for less, and the database's copy uses
// the same sizes.

const BB = 10

/** One hand, one move, over a pot of `pot` big blinds. */
const hand = (move: Partial<HeroMove>, pot = 10): ReviewHand => ({
  record: {
    handNo: 1,
    smallBlind: BB / 2,
    bigBlind: BB,
    events: [
      {
        kind: 'action',
        playerId: 'hero',
        playerName: 'You',
        type: 'call',
        decision: { pot: (pot - 1) * BB, toCall: BB, opponents: 1, selectivity: [0], board: [] },
      },
    ],
    community: [],
    reveals: [],
    summary: '',
  },
  decisions: [],
  moves: [
    {
      eventIndex: 0,
      kind: 'price',
      action: 'call',
      verdict: 'good',
      better: null,
      cost: 0,
      ...move,
    },
  ],
})
const good = (n: number, pot?: number) => Array.from({ length: n }, () => hand({}, pot))
const wrong = (cost: number, pot?: number) =>
  hand({ verdict: 'mistake', better: 'fold', cost }, pot)

test('giving nothing up is 100, whatever the good moves were called', (t) => {
  t.is(accuracyOf(good(5)), 100)
  t.is(accuracyOf([...good(3), hand({ verdict: 'brilliant' }), hand({ verdict: 'standard' })]), 100)
})

test('a slip too small to be marked still costs a little', (t) => {
  const slip = accuracyOf([...good(4), hand({ verdict: 'standard', better: 'raise', cost: 0.3 })])!
  t.true(slip < 100)
  t.true(slip > accuracyOf([...good(4), wrong(1)])!)
})

test('an obvious right answer counts for less than a close one, and a wrong one in full', (t) => {
  const easy = hand({ equity: 0.9, required: 0.2 })
  const close = hand({ equity: 0.34, required: 0.3 })
  const miss = wrong(1)
  const withEasy = accuracyOf([easy, easy, easy, easy, miss])!
  const withClose = accuracyOf([close, close, close, close, miss])!
  t.true(withEasy < withClose)
  // Four folds nobody could get wrong do not hide one bad call.
  const e = ACCURACY.easyFloor
  const lost = Math.exp(-1 / 10 / ACCURACY.share)
  t.is(withEasy, Math.round((100 * (4 * e + lost)) / (4 * e + 1)))
  // Being obvious does not soften getting it wrong.
  t.is(
    accuracyOf([...good(4), hand({ verdict: 'mistake', cost: 1, equity: 0.9, required: 0.2 })]),
    accuracyOf([...good(4), miss]),
  )
})

test('too few judged moves is no number', (t) => {
  t.is(accuracyOf([]), null)
  t.is(accuracyOf(good(ACCURACY.minMoves - 1)), null)
  // A bet that needed folds cannot be judged, so it is not the fifth.
  const bluff = hand({ kind: 'bet', action: 'bet', verdict: 'standard' })
  t.is(accuracyOf([...good(ACCURACY.minMoves - 1), bluff]), null)
  // Nor is a hand kept before moves were stored.
  t.is(accuracyOf([...good(4), { ...hand({}), moves: undefined }]), null)
})

test('a mistake costs by its share of the pot', (t) => {
  // `share` of the pot scores 1/e, in one move of five.
  t.is(
    accuracyOf([...good(4), wrong(10 * ACCURACY.share)]),
    Math.round((100 * (4 + Math.exp(-1))) / 5),
  )
  const small = accuracyOf([...good(4), wrong(2, 40)])!
  const large = accuracyOf([...good(4, 40), wrong(2, 4)])!
  t.true(accuracyOf([...good(4), wrong(0.6)])! > accuracyOf([...good(4), wrong(3)])!)
  t.true(small < 100 && large < 100)
  t.is(accuracyOf(Array.from({ length: 5 }, () => wrong(1000))), 0)
})

test('the bigger pot counts for more', (t) => {
  t.true(accuracyOf([...good(4), wrong(20, 40)])! < accuracyOf([...good(4), wrong(5, 10)])!)
})

test('the database works out the same number', (t) => {
  const sql = readFileSync(
    new URL('../supabase/migrations/20270102180000_accuracy_v2.sql', import.meta.url),
    'utf-8',
  )
  t.true(sql.includes(`count(*) >= ${ACCURACY.minMoves} `))
  t.true(sql.includes(`least(${ACCURACY.floor}, cost / pot / ${ACCURACY.share})`))
  t.true(sql.includes(`greatest(${ACCURACY.easyFloor}, 1 - abs(`))
  t.true(sql.includes(`/ ${ACCURACY.easy})`))
})
