// What Pip's regulars do when you bet the turn: where the turn drill's calling
// band comes from (lib/drills/turnRange).
//
//   pnpm turn-calls --venue casino --spots 1500 --seed 1
//
// Two regulars play a heads-up pot. When the turn is checked to the one on the
// button, the bet is made for them, at each size in turn, and the other seat's
// own AI answers it. The answer is counted by what that seat held: a made hand
// (a pair or better with one of its own cards), a draw, or nothing.
//
// "share" is the cut that, taken strongest first through the made hands the
// range model gives them on that board, holds exactly as many of the made hands
// they had as they called or raised with.

import { RING_TABLES, VENUES } from '@/config/venues'
import { turnRange } from '@/lib/drills/turnRange'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { type Card, mulberry32 } from '@/lib/poker/cards'
import { type HandState, applyAction, isHandComplete, potSize, startHand } from '@/lib/poker/engine'
import { categoryOf, fastScore, hasSomething } from '@/lib/drills/riverRange'

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}
const want = Number(arg('spots', '600'))
const venue = [...VENUES, ...RING_TABLES].find((v) => v.id === arg('venue', 'casino'))
if (!venue) throw new Error('unknown venue')
const seated = tableAi(venue.ai, venue)
const ai: AiProfile = { ...seated, iterations: Math.min(150, seated.iterations) }
const rng = mulberry32(Number(arg('seed', '1')))
const SIZES = [1 / 2, 3 / 4, 1]

type Tally = { n: number; call: number; raise: number }
const fresh = (): Tally => ({ n: 0, call: 0, raise: 0 })
const rows = SIZES.map(() => ({
  made: fresh(),
  draw: fresh(),
  nothing: fresh(),
  places: [] as number[],
}))

/** Heads-up to a turn that has been checked to the button, or null. */
function turnSpot(): HandState | null {
  let state = startHand({
    seats: ['btn', 'bb'].map((id) => ({ id, name: id, stack: 2_000 })),
    buttonIndex: 0,
    smallBlind: 10,
    bigBlind: 20,
    rng,
  })
  while (!isHandComplete(state)) {
    const actor = state.players[state.toActIndex]
    const unbet = state.players.every((p) => p.committedThisStreet === 0)
    if (state.street === 'turn' && actor.id === 'btn' && unbet) return state
    if (state.street === 'river') return null
    state = applyAction(state, decideAction(state, ai, rng))
  }
  return null
}

for (let spots = 0; spots < want; ) {
  const state = turnSpot()
  // Deep enough that a bet of the pot can still be raised.
  if (!state || state.players.some((p) => p.stack < 2 * potSize(state))) continue
  spots++
  const board: Card[] = state.community
  const them = state.players.find((p) => p.id === 'bb')
  const you = state.players.find((p) => p.id === 'btn')
  if (!them || !you) continue
  const score = fastScore([...them.hole, ...board])
  const made = categoryOf(score) > categoryOf(fastScore(board))
  const kind = made ? 'made' : hasSomething(them.hole, board) ? 'draw' : 'nothing'
  const model = turnRange(you.hole, board, 'check').filter((c) => c.kind === 'made')
  const place = model.filter((c) => c.score > score).length / Math.max(1, model.length)
  SIZES.forEach((size, i) => {
    const amount = Math.round((potSize(state) * size) / 5) * 5
    const answer = decideAction(applyAction(state, { type: 'bet', amount }), ai, rng)
    const row = rows[i]
    const tally = row[kind]
    tally.n++
    if (answer.type === 'call') tally.call++
    if (answer.type === 'raise') tally.raise++
    if (made) row.places.push(place)
  })
}

const pct = (n: number, of: number) => `${of ? Math.round((n / of) * 100) : 0}%`
console.log(
  `${venue.id}\tbet\tmade: n, call, raise\tshare\tdraw: n, call, raise\tnothing: n, call, raise`,
)
SIZES.forEach((size, i) => {
  const { made, draw, nothing, places } = rows[i]
  const put = made.call + made.raise
  const share = [...places].sort((a, b) => a - b)[Math.max(0, put - 1)] ?? 0
  const say = (t: Tally) => `${t.n}, ${pct(t.call, t.n)}, ${pct(t.raise, t.n)}`
  console.log([size.toFixed(2), say(made), share.toFixed(2), say(draw), say(nothing)].join('\t'))
})
