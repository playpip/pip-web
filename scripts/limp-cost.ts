// What a limp gives up, in big blinds: where the Pip Rating's limp costs come
// from (docs/rating.md → "What a limp costs").
//
//   pnpm limp-cost                          # the Card Room, 100 big blinds, every seat
//   pnpm limp-cost --venue pub,casino --bb 20,33 --deals 3000 --seed 7
//
// It folds round to the hero. The same deal is then played three ways: the
// hero limps, raises to two and a half big blinds (all in at fifteen or
// fewer), or folds. After that first move every seat, the hero's included, is
// the table's own AI, with the same random stream each time, so the only
// thing that differs is the move. Hands are drawn by where they sit in the
// opening chart, `deals` for each kind.

import { BAND_ORDER, HAND_BANDS } from '@/config/startingHands'
import { holeKey } from '@/config/handNames'
import { PREMIUM_HANDS } from '@/config/positions'
import { RING_TABLES, VENUES } from '@/config/venues'
import { createTableMemory, observeAction } from '@/lib/poker/ai/memory'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { mulberry32 } from '@/lib/poker/cards'
import {
  type Action,
  applyAction,
  type HandState,
  isHandComplete,
  legalActions,
  startHand,
} from '@/lib/poker/engine'

const SMALL = 50
const BB = 100

const list = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return (i > 0 ? process.argv[i + 1] : fallback).split(',')
}
const deals = Number(list('deals', '1000')[0])
const seed = Number(list('seed', '1')[0])

/** The hand's place in the chart: premium, then the band that first opens it, then none. */
function kindOf(state: HandState, id: string): string {
  const hand = holeKey(state.players.find((p) => p.id === id)?.hole ?? []) ?? ''
  if ((PREMIUM_HANDS as readonly string[]).includes(hand)) return 'premium'
  return HAND_BANDS[hand] ?? 'none'
}

/** Folded to the hero, with `behind` players left to act. */
function foldedTo(behind: number, stackBb: number, dealSeed: number): HandState {
  let state = startHand({
    seats: Array.from({ length: 6 }, (_, i) => ({
      id: `s${i}`,
      name: `s${i}`,
      stack: stackBb * BB,
    })),
    buttonIndex: 0,
    smallBlind: SMALL,
    bigBlind: BB,
    rng: mulberry32(dealSeed),
  })
  for (let i = 5; i > behind; i--) state = applyAction(state, { type: 'fold' })
  return state
}

/** The hero's result in big blinds once the hand is played out after `move`. */
function result(start: HandState, move: Action, ai: AiProfile, playSeed: number, stackBb: number) {
  const id = start.players[start.toActIndex].id
  const rng = mulberry32(playSeed)
  const memory = createTableMemory()
  observeAction(memory, start, move)
  let state = applyAction(start, move)
  while (!isHandComplete(state)) {
    const action = decideAction(state, ai, rng, memory)
    observeAction(memory, state, action)
    state = applyAction(state, action)
  }
  return (state.players.find((p) => p.id === id)?.stack ?? 0) / BB - stackBb
}

const summary = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (xs.length - 1))
  return `${mean.toFixed(2)} ±${((1.96 * sd) / Math.sqrt(xs.length)).toFixed(2)}`
}

console.log('venue\tbb\tbehind\thand\traise-limp\tfold-limp')
for (const id of list('venue', 'cardroom')) {
  const venue = [...VENUES, ...RING_TABLES].find((v) => v.id === id)
  if (!venue) throw new Error(`unknown venue "${id}"`)
  const seated = tableAi(venue.ai, venue)
  const ai = { ...seated, iterations: Math.min(120, seated.iterations) }
  for (const stackBb of list('bb', '100').map(Number)) {
    for (const behind of list('behind', '5,3,2,1').map(Number)) {
      for (const kind of ['premium', ...BAND_ORDER, 'none']) {
        const raise: number[] = []
        const fold: number[] = []
        for (let n = 0; raise.length < deals; n++) {
          const dealSeed = (seed * 1_000_003 + n * 2_654_435_761) >>> 0
          const start = foldedTo(behind, stackBb, dealSeed)
          const hero = start.players[start.toActIndex]
          if (kindOf(start, hero.id) !== kind) continue
          const all = legalActions(start)?.maxRaiseTo ?? 0
          const play = (move: Action) => result(start, move, ai, dealSeed ^ 0x5bd1e995, stackBb)
          const limped = play({ type: 'call' })
          raise.push(play({ type: 'raise', amount: stackBb <= 15 ? all : 2.5 * BB }) - limped)
          fold.push((behind === 1 ? -SMALL / BB : 0) - limped)
        }
        console.log([id, stackBb, behind, kind, summary(raise), summary(fold)].join('\t'))
      }
    }
  }
}
