import test from 'ava'
import { cardFromString, mulberry32 } from '@/lib/poker/cards'
import { createMatchRunner, matchIsExact, matchRunouts } from '@/lib/poker/oddsMatch'
import { EMPTY_SPOT, encodeSpot, parseSpot } from '@/lib/poker/oddsLink'

// One hand against another on /poker-odds-calculator, and the link that
// carries a spot.

const cards = (...names: string[]) => names.map(cardFromString)

const finish = (runner: ReturnType<typeof createMatchRunner>) => {
  while (!runner.finished) runner.step(5_000)
  const quote = runner.quote
  if (!quote) throw new Error('no quote')
  return quote
}

test('aces against kings before the flop is about 82 to 18', (t) => {
  const runner = createMatchRunner(
    { hole: cards('As', 'Ah'), villain: cards('Kd', 'Kc') },
    { rng: mulberry32(7) },
  )
  t.false(runner.exact)
  const quote = finish(runner)
  // The known answer is 81.9% with ties split. Sampled, so inside its own band.
  t.true(Math.abs(quote.equity - 0.819) < quote.band / 100 + 0.004, `got ${quote.equity}`)
  t.true(quote.band > 0 && quote.band < 1)
  t.is(quote.showdowns, runner.total)
})

test('with a flop down every run-out is dealt, and the two hands add up', (t) => {
  const board = cards('Qs', '7d', '2c')
  const input = { hole: cards('As', 'Ah'), villain: cards('Kd', 'Kc'), community: board }
  t.true(matchIsExact(input))
  t.is(matchRunouts(input), 990)
  const mine = finish(createMatchRunner(input))
  const theirs = finish(
    createMatchRunner({ hole: input.villain, villain: input.hole, community: board }),
  )
  t.true(mine.exact)
  t.is(mine.band, 0)
  t.is(mine.showdowns, 990)
  t.true(Math.abs(mine.equity + theirs.equity - 1) < 1e-9)
  t.true(mine.equity > 0.9, 'an overpair against an underpair on a dry flop')
})

test('on the river there is one answer', (t) => {
  const quote = finish(
    createMatchRunner({
      hole: cards('As', 'Ah'),
      villain: cards('Kd', 'Kc'),
      community: cards('Ks', '7d', '2c', '9h', '3s'),
    }),
  )
  t.is(quote.showdowns, 1)
  t.is(quote.equity, 0)
})

test('a tie is half the pot', (t) => {
  const quote = finish(
    createMatchRunner({
      hole: cards('As', 'Kh'),
      villain: cards('Ad', 'Kc'),
      community: cards('Qs', '7d', '2c', '9h', '3h'),
    }),
  )
  t.is(quote.equity, 0.5)
  t.is(quote.tie, 1)
})

test('a spot survives the trip through a link', (t) => {
  const spot = {
    hole: cards('As', 'Ah'),
    villain: cards('Kd', 'Kc'),
    board: cards('Qs', '7d', '2c'),
    opponents: 1,
    versus: true,
  }
  t.is(encodeSpot(spot), 'h=AsAh&v=KdKc&b=Qs7d2c')
  t.deepEqual(parseSpot(`?${encodeSpot(spot)}`), spot)
  const field = { ...EMPTY_SPOT, hole: cards('Ts', '9s'), opponents: 4 }
  t.is(encodeSpot(field), 'h=Ts9s&o=4')
  t.deepEqual(parseSpot(encodeSpot(field)), field)
  t.is(encodeSpot(EMPTY_SPOT), '')
})

test('a link somebody typed is checked, not trusted', (t) => {
  t.deepEqual(parseSpot(''), EMPTY_SPOT)
  // Not cards, an odd length, too many.
  t.deepEqual(parseSpot('h=ZzAh').hole, [])
  t.deepEqual(parseSpot('h=AsA').hole, [])
  t.deepEqual(parseSpot('h=AsAhKd').hole, [])
  // The same card twice anywhere empties the lot.
  t.deepEqual(parseSpot('h=AsAh&v=AsKc'), EMPTY_SPOT)
  // A half-dealt board is no board.
  t.deepEqual(parseSpot('h=AsAh&b=Qs7d').board, [])
  // Opponents outside the range fall back to one.
  t.is(parseSpot('h=AsAh&o=40').opponents, 1)
  t.is(parseSpot('h=AsAh&o=abc').opponents, 1)
  // Case is forgiven: people type "asah".
  t.deepEqual(parseSpot('h=asah').hole, cards('As', 'Ah'))
})
