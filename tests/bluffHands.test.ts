import test from 'ava'
import { bluffGrades } from '@/config/bluffHands'

// The post `grading-a-bluff` prints these grades from the function, but its
// prose argues from their order: the bluff that is folded to grades best, the
// same bluff called is a loss, and the value bet folded to is the smallest gain.
// If the grading changes so that stops being true, the post has to be rewritten.

test('the bluff that works outgrades every other version of the bet', (t) => {
  const g = bluffGrades()
  t.is(g.airFolds.verdict, 'brilliant')
  t.true(g.airFolds.bb > g.valueCalled.bb)
  t.true(g.airFolds.bb > g.valueFolds.bb)
})

test('the called bluff loses and the value bets win', (t) => {
  const g = bluffGrades()
  t.true(g.airCalled.bb < 0)
  t.true(g.valueCalled.bb > 0)
  t.true(g.valueFolds.bb > 0)
  t.true(g.valueFolds.bb < g.valueCalled.bb, 'folding to top pair wins least of the value bets')
})

test('both hands are dealt out exactly, and the queens sit between them', (t) => {
  const g = bluffGrades()
  for (const move of Object.values(g)) t.true(move.exact)
  t.true(g.airFolds.equity < 1 / 3, 'the page says "under about a third"')
  t.true(g.valueCalled.equity > 0.5)
})
