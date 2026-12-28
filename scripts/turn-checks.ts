// Does the turn drill's answer earn chips at Pip's own tables? The check on
// lib/drills/turnRange, which counts the turn exactly and leaves the river's
// betting out.
//
//   pnpm turn-checks --venue mainevent --spots 150 --plays 12 --seed 1
//
// Each spot the drill would ask is dealt at a real table, with the other hand
// drawn from the drill's own range, and played out twice from the same cards and
// the same random stream: once betting, once checking. After that move both
// seats are the room's own AI. "worth" is what betting made over checking, as a
// share of the pot, against what the drill said it would.

import { RING_TABLES, VENUES } from '@/config/venues'
import { drillAt } from '@/lib/drills'
import { categoryOf, fastScore, hasSomething } from '@/lib/drills/riverRange'
import { turnRange } from '@/lib/drills/turnRange'
import type { Drill } from '@/lib/drills/types'
import { OPEN_TO, type SceneAction, dealScene, playActions } from '@/lib/lessons/scene'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { cardToString, mulberry32 } from '@/lib/poker/cards'
import {
  type Action,
  type HandState,
  applyAction,
  isHandComplete,
  potSize,
} from '@/lib/poker/engine'

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}
const spots = Number(arg('spots', '100'))
/** Only the spots with this answer: the bets swing more, so they need more of them. */
const only = arg('only', '')
const plays = Number(arg('plays', '10'))
const venue = [...VENUES, ...RING_TABLES].find((v) => v.id === arg('venue', 'mainevent'))
if (!venue) throw new Error('unknown venue')
const seated = tableAi(venue.ai, venue)
const ai: AiProfile = { ...seated, iterations: Math.min(120, seated.iterations) }
const rng = mulberry32(Number(arg('seed', '1')))

const BEFORE: SceneAction[] = [
  { seat: 'utg', type: 'fold' },
  { seat: 'mp', type: 'fold' },
  { seat: 'co', type: 'fold' },
  { seat: 'btn', type: 'raise', to: OPEN_TO },
  { seat: 'sb', type: 'fold' },
  { seat: 'bb', type: 'call' },
  { seat: 'bb', type: 'check' },
]

function finish(start: HandState, move: Action, seed: number): number {
  const stream = mulberry32(seed)
  let state = applyAction(start, move)
  while (!isHandComplete(state)) state = applyAction(state, decideAction(state, ai, stream))
  return state.players[0].stack
}

const groups = new Map<string, { won: number[]; said: number[] }>()
/** What you hold, as the range model reads theirs. */
const kind = (drill: Drill) => {
  if (drill.answer === 'bet') return 'bet'
  const hero = drill.hands?.[0].cards ?? []
  const made = categoryOf(fastScore([...hero, ...drill.board])) > categoryOf(fastScore(drill.board))
  return `check: ${made ? 'a pair or better' : hasSomething(hero, drill.board) ? 'a draw' : 'nothing'}`
}

for (let done = 0; done < spots; ) {
  const { drill } = drillAt('when-to-check', Math.floor(rng() * 2 ** 32))
  if (!drill?.turnBet || (only && drill.answer !== only)) continue
  done++
  const hero = drill.hands?.[0].cards ?? []
  const bet = drill.line?.[0].action === 'bet'
  const range = turnRange(hero, drill.board, bet ? 'bet' : 'check')
  const worth: number[] = []
  for (let i = 0; i < plays; i++) {
    const theirs = range[Math.floor(rng() * range.length)].hole
    const at = Math.floor(rng() * 2 ** 32)
    const pair = (cards: readonly (typeof hero)[number][]) =>
      [cardToString(cards[0]), cardToString(cards[1])] as const
    const state = playActions(
      dealScene(
        {
          heroSeat: 'btn',
          hero: pair(hero),
          hands: { bb: pair(theirs) },
          board: drill.board.map(cardToString),
        },
        at,
      ),
      [
        ...BEFORE,
        ...(bet
          ? ([
              { seat: 'btn', type: 'bet', to: 60 },
              { seat: 'bb', type: 'call' },
            ] as const)
          : ([{ seat: 'btn', type: 'check' }] as const)),
        { seat: 'bb', type: 'check' },
      ],
    )
    const pot = potSize(state)
    const amount = Math.round((pot * drill.turnBet.bet) / drill.turnBet.pot)
    const gain = finish(state, { type: 'bet', amount }, at) - finish(state, { type: 'check' }, at)
    worth.push(gain / pot)
  }
  for (const key of [kind(drill), `${drill.answer}, ${drill.settledBy}`]) {
    const group = groups.get(key) ?? { won: [], said: [] }
    groups.set(key, group)
    // One number a spot: its plays share a board, so they are not separate evidence.
    group.won.push(worth.reduce((a, b) => a + b, 0) / worth.length)
    group.said.push(drill.turnBet.gain / drill.turnBet.pot)
  }
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
console.log(`${venue.id}\tspots\tbet over check, of the pot\tthe drill said`)
for (const [key, { won, said }] of [...groups].sort()) {
  const m = mean(won)
  const sd = Math.sqrt(mean(won.map((x) => (x - m) ** 2)))
  const half = (1.96 * sd) / Math.sqrt(won.length)
  console.log(
    [key, won.length, `${m.toFixed(2)} ±${half.toFixed(2)}`, mean(said).toFixed(2)].join('\t'),
  )
}
