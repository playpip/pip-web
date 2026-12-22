// Reading a river bet more sharply (`RangeReads.riverReads`, the version `wpf6`): where it
// acts, and the three places it must not. What it is worth is measured with
// `pnpm bot-duel` and `pnpm exploit-sim`, not asserted here.

import test from 'ava'
import { venueById } from '@/config/venues'
import { createTableMemory, type TableMemory } from '@/lib/poker/ai/memory'
import { type AiExperiment, type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { RANGED_AI, WPF5 } from '@/lib/poker/ai/tableAi'
import { boardStrengths, opponentRanges, shareBeaten } from '@/lib/poker/ai/weightedRange'
import { type Card, cardFromString, mulberry32 } from '@/lib/poker/cards'
import { type Action, applyAction, type HandState, startHand } from '@/lib/poker/engine'

const cards = (s: string) => s.split(' ').map(cardFromString)
const call: Action = { type: 'call' }
const check: Action = { type: 'check' }

/** Heads-up, villain on the button with every street's bet up to `bets`, hero to act after the last. */
function spot(bets: number[], hero = 'Tc 9c'): HandState {
  const [v, h] = [cards('Ah Kh'), cards(hero)]
  const deck: Card[] = [v[0], h[0], v[1], h[1], ...cards('Ks Td 6h 4c 2d')].reverse()
  let s = startHand({
    seats: [
      { id: 'villain', name: 'V', stack: 4000 },
      { id: 'hero', name: 'H', stack: 4000 },
    ],
    buttonIndex: 0,
    smallBlind: 10,
    bigBlind: 20,
    deck,
  })
  const act = (a: Action) => {
    s = applyAction(s, a)
  }
  act({ type: 'raise', amount: 60 })
  act(call)
  bets.forEach((amount, street) => {
    act(check)
    act(amount ? { type: 'bet', amount } : check)
    if (amount && street < bets.length - 1) act(call)
  })
  return s
}

/** A table that has seen the villain bet `rate` of the time after the flop. */
function seen(rate: number): TableMemory {
  const memory = createTableMemory()
  memory.players.villain = {
    preflopRaise: { hits: 0, chances: 0 },
    foldToBet: { hits: 0, chances: 0 },
    postflopAggression: { hits: rate * 500, chances: 500 },
  }
  return memory
}

function range(s: HandState, riverReads: boolean, memory?: TableMemory): Float64Array {
  const [villain, hero] = s.players
  const tuning = { wideReads: true, flattenManiacs: true, shoveReads: true, riverReads }
  return opponentRanges(s, hero, [villain], memory, 1, tuning, true)[0]
}

/** How often the hero's hand beats a range on the river. */
function wins(s: HandState, weights: Float64Array): number {
  const strengths = boardStrengths(s.community)
  const own = shareBeaten(s.players[1].hole, s.community)
  let total = 0
  let won = 0
  weights.forEach((w, c) => {
    total += w
    if (strengths[c] < own) won += w
  })
  return won / total
}

const BARRELS = [80, 180, 400]

test('a middling hand facing a third barrel is given less of a chance than before', (t) => {
  const s = spot(BARRELS)
  t.is(s.street, 'river')
  const before = wins(s, range(s, false))
  const after = wins(s, range(s, true))
  t.true(after < before, `${before.toFixed(3)} to ${after.toFixed(3)}`)
})

test('a player seen betting twice as often as most is read exactly as before', (t) => {
  const s = spot(BARRELS)
  const memory = seen(0.75)
  t.deepEqual(range(s, true, memory), range(s, false, memory))
})

test('it changes nothing before the river, or on a river nobody has bet', (t) => {
  for (const s of [spot([80]), spot([80, 180])]) t.deepEqual(range(s, true), range(s, false))
  // The hero to act first on the river after two barrels: no bet yet to believe.
  const called = applyAction(spot([80, 180]), call)
  t.is(called.street, 'river')
  t.deepEqual(range(called, true), range(called, false))
})

test('the tables fold queens under a king to a third barrel more often than they did', (t) => {
  // The fingerprint in tests/tableAi.test.ts has no river call this changes, so
  // this is what shows the switch reaches the decision.
  const s = spot(BARRELS, 'Qc Qd')
  const ai = venueById('mainevent')?.ai as AiProfile
  const folds = (experiment: AiExperiment) =>
    Array.from({ length: 60 }, (_, seed) =>
      decideAction(s, { ...ai, iterations: 200, experiment }, mulberry32(seed + 1)),
    ).filter((a) => a.type === 'fold').length
  const before = folds(WPF5)
  const after = folds(RANGED_AI)
  t.true(after > before, `${before} to ${after} of 60`)
})
