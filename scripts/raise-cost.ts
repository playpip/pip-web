// What re-raising, calling and folding are worth when somebody has raised
// before you: the check on the facing-a-raise chart (config/facingRaise,
// docs/poker-engine.md → "The facing-a-raise chart").
//
//   pnpm raise-cost                                  # the Main Event's AI, every cut
//   pnpm raise-cost --venue casino --deals 60 --cut early/position   # one cut, for running side by side
//
// A seat raises to two and a half big blinds with a hand its opening chart
// raises. The same deal is then played three ways: you re-raise (three times
// it in position, four from the big blind), call, or fold. After that move
// every seat, yours included, is the table's own AI with the same random
// stream, so the only thing that differs is the move.

import {
  FACING_SPOTS,
  type FacingFrom,
  facingAnswer,
  facingFrom,
  raisedFrom,
  raisingHands,
} from '@/config/facingRaise'
import { HAND_BANDS, chartHand, comboCount, handCards } from '@/config/startingHands'
import { RING_TABLES, VENUES } from '@/config/venues'
import { FACING_RERAISE_TO, facingActions } from '@/lib/drills/facingRaise'
import { LESSON_BLINDS, LESSON_STACK, dealScene, playActions } from '@/lib/lessons/scene'
import { createTableMemory, observeAction } from '@/lib/poker/ai/memory'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { SUITS, cardToString, mulberry32 } from '@/lib/poker/cards'
import { type Action, type HandState, applyAction, isHandComplete } from '@/lib/poker/engine'

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}
const deals = Number(arg('deals', '100'))
const seed = Number(arg('seed', '1'))
const only = arg('cut', '')
const venue = [...VENUES, ...RING_TABLES].find((v) => v.id === arg('venue', 'mainevent'))
if (!venue) throw new Error('unknown venue')
const seated = tableAi(venue.ai, venue)
const ai: AiProfile = { ...seated, iterations: Math.min(120, seated.iterations) }

function result(start: HandState, move: Action, playSeed: number) {
  const rng = mulberry32(playSeed)
  const memory = createTableMemory()
  observeAction(memory, start, move)
  let state = applyAction(start, move)
  while (!isHandComplete(state)) {
    const action = decideAction(state, ai, rng, memory)
    observeAction(memory, state, action)
    state = applyAction(state, action)
  }
  return (state.players[0].stack - LESSON_STACK) / LESSON_BLINDS.big
}

/** The two cards in random suits. `handCards` picks the same pair every time. */
function dealt(hand: string, rng: () => number): readonly [string, string] {
  const [a, b] = handCards(hand)
  const suits = [...SUITS].sort(() => rng() - 0.5)
  const second = a.suit === b.suit ? suits[0] : suits[1]
  return [cardToString({ ...a, suit: suits[0] }), cardToString({ ...b, suit: second })]
}

const HANDS = Array.from({ length: 169 }, (_, i) => chartHand(Math.floor(i / 13), i % 13)).filter(
  // A hand no seat raises first in with is never asked about.
  (hand) => HAND_BANDS[hand] !== undefined,
)

const rows = new Map<string, { raise: number[]; call: number[]; weight: number[] }>()
for (const { raiser, seat } of FACING_SPOTS) {
  const you: FacingFrom = facingFrom(seat)
  const cut = `${raisedFrom(raiser)}/${you}`
  if (only && cut !== only) continue
  const range = raisingHands(raiser).flatMap((h) => Array(comboCount(h)).fill(h) as string[])
  for (const hand of HANDS) {
    const answer = facingAnswer(raiser, seat, hand)
    // Counted twice: with its group, and on its own.
    const counted = [`${cut}\tall ${answer}`, `${cut}\t${hand} (${answer})`].map((key) => {
      const row = rows.get(key) ?? { raise: [], call: [], weight: [] }
      rows.set(key, row)
      return row
    })
    const rng = mulberry32((seed * 7_919 + HANDS.indexOf(hand) * 104_729) >>> 0)
    for (let n = 0; n < deals; ) {
      const hero = dealt(hand, rng)
      const theirs = dealt(range[Math.floor(rng() * range.length)], rng)
      if (theirs.some((c) => hero.includes(c))) continue
      n++
      const at = Math.floor(rng() * 2 ** 32)
      const state = playActions(
        dealScene({ heroSeat: seat, hero, hands: { [raiser]: theirs } }, at),
        facingActions(raiser, seat),
      )
      const folded = seat === 'bb' ? -1 : 0
      const raised = result(state, { type: 'raise', amount: FACING_RERAISE_TO[you] }, at) - folded
      const called = result(state, { type: 'call' }, at) - folded
      for (const row of counted) {
        row.raise.push(raised)
        row.call.push(called)
        row.weight.push(comboCount(hand))
      }
    }
  }
}

const summary = (xs: number[], w: number[]) => {
  const total = w.reduce((a, b) => a + b, 0)
  const mean = xs.reduce((a, x, i) => a + x * w[i], 0) / total
  const se = Math.sqrt(xs.reduce((a, x, i) => a + (w[i] * (x - mean)) ** 2, 0)) / total
  return `${mean.toFixed(2)} ±${(1.96 * se).toFixed(2)}`
}
console.log('raise from/you\thand\traise-fold\tcall-fold\traise-call')
for (const [key, row] of rows) {
  const diff = row.raise.map((x, i) => x - row.call[i])
  console.log(
    [
      key,
      summary(row.raise, row.weight),
      summary(row.call, row.weight),
      summary(diff, row.weight),
    ].join('\t'),
  )
}
