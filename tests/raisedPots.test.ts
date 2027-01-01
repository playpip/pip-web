// Playing a raised pot by which seat opened it (`AiExperiment.raisedPots`, the
// version `wpf7`, issue #385): that each part reaches the decision, and where
// it must not act. What it is worth is measured with `pnpm bot-duel` and
// `pnpm exploit-sim`, not asserted here.

import test from 'ava'
import { FACING_RERAISE_TO, facingActions } from '@/lib/drills/facingRaise'
import { type FacingSeat, type RaisingSeat, facingFrom } from '@/config/facingRaise'
import { venueById } from '@/config/venues'
import { dealScene } from '@/lib/lessons/scene'
import { lineOf } from '@/lib/poker/ai/line'
import {
  createTableMemory,
  observeAction,
  ratesFor,
  readsBeforeHand,
  type TableMemory,
} from '@/lib/poker/ai/memory'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { actsAfter, defendPercentile, defendShare } from '@/lib/poker/ai/preflopRanges'
import { versionProfile } from '@/lib/poker/ai/versions'
import { cardFromString, mulberry32 } from '@/lib/poker/cards'
import { type Action, applyAction, type HandState } from '@/lib/poker/engine'

const main = venueById('mainevent')?.ai as AiProfile
const ai = (version: string): AiProfile => ({ ...versionProfile(version, main), iterations: 200 })

/** `raiser` opens and it is folded to `seat`, every action recorded as the game records it. */
function facing(
  raiser: RaisingSeat,
  seat: FacingSeat,
  hero: [string, string],
  as: 'seat' | 'raiser',
) {
  const memory = createTableMemory()
  let state = dealScene({ heroSeat: as === 'seat' ? seat : raiser, hero, hands: {} }, 7)
  const play = (move: Action) => {
    observeAction(memory, state, move)
    state = applyAction(state, move)
  }
  for (const a of facingActions(raiser, seat))
    play(a.type === 'raise' ? { type: 'raise', amount: a.to } : { type: 'fold' })
  if (as === 'raiser') {
    play({ type: 'raise', amount: FACING_RERAISE_TO[facingFrom(seat)] })
    while (state.players[state.toActIndex].id !== raiserId(state)) play({ type: 'fold' })
  }
  return { state, memory }
}

const raiserId = (state: HandState): string =>
  lineOf(state).find((a) => a.type === 'raise')?.playerId ?? ''

/** How many of 40 decisions are this one. */
const count = (
  { state, memory }: { state: HandState; memory: TableMemory },
  version: string,
  type: Action['type'],
) =>
  Array.from({ length: 40 }, (_, i) =>
    decideAction(state, ai(version), mulberry32(i + 1), memory),
  ).filter((a) => a.type === type).length

test('the big blind folds a middling hand to under the gun and plays it against the button', (t) => {
  const early = facing('utg', 'bb', ['Kc', '6d'], 'seat')
  const late = facing('btn', 'bb', ['Kc', '6d'], 'seat')
  t.true(count(early, 'wpf6', 'fold') < 5)
  t.true(count(early, 'wpf7', 'fold') > 30)
  t.true(count(late, 'wpf7', 'fold') < 5)
})

test('ace-jack on the button re-raises the cutoff instead of folding', (t) => {
  const spot = facing('co', 'btn', ['Ac', 'Jd'], 'seat')
  t.true(count(spot, 'wpf6', 'fold') > 30)
  t.true(count(spot, 'wpf7', 'raise') > 20)
})

test('an early raiser folds the bottom of its range to a re-raise, and keeps the top', (t) => {
  const weak = facing('utg', 'btn', ['2c', '2d'], 'raiser')
  t.true(count(weak, 'wpf6', 'fold') < 12)
  t.true(count(weak, 'wpf7', 'fold') > 30)
  t.is(count(facing('utg', 'btn', ['Ac', 'Ad'], 'raiser'), 'wpf7', 'fold'), 0)
})

test('a re-raise is judged by what was known before it', (t) => {
  const { state, memory } = facing('utg', 'btn', ['2c', '2d'], 'raiser')
  const id = lineOf(state).filter((a) => a.type === 'raise')[1].playerId
  const fresh = ratesFor(undefined, id)
  t.true(ratesFor(memory, id).threeBet > fresh.threeBet * 1.9)
  const before = ratesFor(readsBeforeHand(memory, state), id)
  t.is(before.threeBet, fresh.threeBet)
  t.is(before.preflopRaise, fresh.preflopRaise)
  // The table's own memory is left alone.
  t.true(ratesFor(memory, id).threeBet > fresh.threeBet)
})

test('somebody seen re-raising half their hands is still believed less', (t) => {
  const { state, memory } = facing('utg', 'btn', ['Kc', 'Jc'], 'raiser')
  const id = lineOf(state).filter((a) => a.type === 'raise')[1].playerId
  memory.players[id].threeBet = { hits: 100, chances: 200 }
  t.true(count({ state, memory }, 'wpf7', 'fold') < 5)
})

test('the blind defends more against a wider open and less at a worse price', (t) => {
  t.true(defendShare(0.42, 0.27) > defendShare(0.15, 0.27))
  t.true(defendShare(0.42, 0.4) < defendShare(0.42, 0.27))
  t.is(defendShare(0.42, 0.1), defendShare(0.42, 0.27))
  const pct = (s: string) => defendPercentile(s.split(' ').map(cardFromString))
  t.true(pct('9c 8c') > pct('Kc 4d'))
  t.true(pct('Ac Ad') > 0.99)
  t.is(pct('Kc 4d'), pct('Kh 4s'))
})

test('who acts last after the flop is read off the button', (t) => {
  const { state } = facing('co', 'btn', ['Ac', 'Jd'], 'seat')
  const [co, btn] = [raiserId(state), state.players[state.buttonIndex].id]
  t.true(actsAfter(state, btn, co))
  t.false(actsAfter(state, co, btn))
})

test('short of 25 big blinds it changes nothing', (t) => {
  const { state, memory } = facing('co', 'btn', ['Ac', 'Jd'], 'seat')
  const short: HandState = {
    ...state,
    players: state.players.map((p) => ({ ...p, stack: state.bigBlind * 18 })),
  }
  for (let i = 1; i <= 40; i++)
    t.deepEqual(
      decideAction(short, ai('wpf7'), mulberry32(i), memory),
      decideAction(short, ai('wpf6'), mulberry32(i), memory),
    )
})

test('at Downtown Casino and below it changes nothing', (t) => {
  const casino = venueById('casino')?.ai as AiProfile
  const spot = facing('co', 'btn', ['Ac', 'Jd'], 'seat')
  for (let i = 1; i <= 40; i++) {
    const [before, after] = ['wpf6', 'wpf7'].map((v) =>
      decideAction(
        spot.state,
        { ...versionProfile(v, casino), iterations: 200 },
        mulberry32(i),
        spot.memory,
      ),
    )
    t.deepEqual(after, before)
  }
})
