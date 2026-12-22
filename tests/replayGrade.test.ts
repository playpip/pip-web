// The replay grader (`pnpm replay-grade`): what makes it a fair marker is
// asserted here. How much any player gives away is a measurement, not a test.

import test from 'ava'
import {
  choices,
  gradeByReplay,
  nameMove,
  type Past,
  per100,
  type ReplayConfig,
} from '../scripts/replay-grade'
import { venueById } from '@/config/venues'
import { createTableMemory, observeAction } from '@/lib/poker/ai/memory'
import type { AiProfile } from '@/lib/poker/ai/policy'
import { type Card, cardFromString } from '@/lib/poker/cards'
import {
  type Action,
  applyAction,
  type HandState,
  legalActions,
  startHand,
} from '@/lib/poker/engine'

const cards = (s: string) => s.split(' ').map(cardFromString)
const base = venueById('casino')?.ai as AiProfile
const quick = { ...base, iterations: 30, experiment: { fastShowdown: true } }
const cfg: ReplayConfig = { villain: quick, marker: quick, sims: 60, realSims: 10 }

/** Heads-up on the river, the hero facing a pot-sized bet: seat 1 is the hero. */
function river(hero: string, villain: string, board: string) {
  const [h, v] = [cards(hero), cards(villain)]
  // Dealt from the end of the deck, a card a player a round, seat 0 first.
  const deck: Card[] = [v[0], h[0], v[1], h[1], ...cards(board)].reverse()
  let state = startHand({
    seats: [
      { id: 'villain', name: 'V', stack: 2000 },
      { id: 'hero', name: 'H', stack: 2000 },
    ],
    buttonIndex: 0,
    smallBlind: 10,
    bigBlind: 20,
    deck,
  })
  const memory = createTableMemory()
  const past: Past[] = []
  const act = (action: Action) => {
    past.push({ state, memory: structuredClone(memory), action })
    observeAction(memory, state, action)
    state = applyAction(state, action)
  }
  act({ type: 'call' })
  act({ type: 'check' })
  for (let street = 0; street < 2; street++) {
    act({ type: 'check' })
    act({ type: 'check' })
  }
  act({ type: 'check' })
  act({ type: 'bet', amount: 40 })
  return { state, past, memory }
}

const NUTS = ['As Ks', '9h 9d', 'Qs Js Ts 4d 2c'] as const

/** The same spot with the villain's cards swapped everywhere they are written down. */
function swapVillain(spot: ReturnType<typeof river>, hole: string): ReturnType<typeof river> {
  const swap = (s: HandState): HandState => ({
    ...s,
    players: s.players.map((p) => (p.id === 'villain' ? { ...p, hole: cards(hole) } : p)),
  })
  return {
    ...spot,
    state: swap(spot.state),
    past: spot.past.map((p) => ({ ...p, state: swap(p.state) })),
  }
}

test('folding the nuts is caught, and costs at least the pot', (t) => {
  const { state, past, memory } = river(...NUTS)
  const g = gradeByReplay(state, { type: 'fold' }, past, memory, cfg, 1)
  t.not(g.best.type, 'fold')
  // 40 in the pot and a 40 bet that a royal flush can never lose to.
  t.true(g.loss >= 80 - 1e-9, `loss ${g.loss}`)
  t.true(g.real >= 80 - 1e-9, `real ${g.real}`)
})

test('folding a hand that beats nothing is never improved by calling', (t) => {
  // The board pairs nothing and three-deuce plays under every other holding.
  const { state, past, memory } = river('3c 2d', 'Ah Kd', 'Qs Js 9h 8d 5c')
  const g = gradeByReplay(state, { type: 'fold' }, past, memory, cfg, 1)
  t.not(g.best.type, 'call')
})

test('the marker never sees the cards the opponents really hold', (t) => {
  // Same action, other hidden cards: the advice and its price are the same
  // to the last bit. Only the check against the truth may move.
  const spot = river('Qh 7h', '9h 9d', 'Qs Jd 6s 4d 2c')
  const other = swapVillain(spot, 'Ac Ad')
  const grade = (s: typeof spot) =>
    gradeByReplay(s.state, { type: 'fold' }, s.past, s.memory, cfg, 3)
  const a = grade(spot)
  const b = grade(other)
  t.deepEqual(b.best, a.best)
  t.is(b.loss, a.loss)
  // The premise: there was advice to compare.
  t.not(a.best.type, 'fold')
})

test('the same seed is the same grade, and the spot is left as it was', (t) => {
  const { state, past, memory } = river(...NUTS)
  const was = structuredClone({ state, memory })
  const grade = () => gradeByReplay(state, { type: 'call' }, past, memory, cfg, 9)
  t.deepEqual(grade(), grade())
  t.deepEqual({ state, memory }, was)
})

test('every choice offered is legal, and none is offered twice', (t) => {
  const facing = river(...NUTS).state
  const checked = river(...NUTS).past[7].state
  for (const [state, taken] of [
    [facing, { type: 'fold' }],
    [facing, { type: 'raise', amount: legalActions(facing)?.minRaiseTo }],
    [checked, { type: 'check' }],
  ] as [HandState, Action][]) {
    const all = choices(state, taken)
    t.deepEqual(all[0], taken)
    for (const a of all) t.notThrows(() => applyAction(state, a), JSON.stringify(a))
    t.is(new Set(all.map((a) => `${a.type}${a.amount ?? ''}`)).size, all.length)
  }
})

test('a bet is named by what it holds', (t) => {
  const bet: Action = { type: 'bet', amount: 40 }
  const at = (hero: string) => river(hero, '9h 9d', 'Qs Js Ts 4d 2c').past[6].state
  t.is(nameMove(at('As Ks'), bet), 'value bet')
  t.is(nameMove(at('5h 3h'), bet), 'bluff')
  t.is(nameMove(at('5h 3h'), { type: 'check' }), 'check')
})

test('per 100 hands, with an interval that is nothing when every hand is alike', (t) => {
  t.deepEqual(per100([0.5, 0.5, 0.5]), { mean: 50, ci95: 0 })
})
