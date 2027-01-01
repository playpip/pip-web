// How a venue's AI plays a raised pot before the flop: every seat's first
// answer to a raise, and the raiser's answer to a re-raise. 100bb, 2.5bb open.
//   pnpm raised-pots mainevent
//   pnpm raised-pots mainevent 1200 wpf6     # another AI version (lib/poker/ai/versions.ts)
import { FACING_SPOTS, facingFrom, raisingHands } from '@/config/facingRaise'
import { chartHand, comboCount, handCards } from '@/config/startingHands'
import { venueById } from '@/config/venues'
import { FACING_RERAISE_TO, facingActions } from '@/lib/drills/facingRaise'
import { type SceneAction, dealScene } from '@/lib/lessons/scene'
import { type TableMemory, createTableMemory, observeAction } from '@/lib/poker/ai/memory'
import { decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { versionProfile } from '@/lib/poker/ai/versions'
import { cardToString, mulberry32 } from '@/lib/poker/cards'
import { type Action, type HandState, applyAction } from '@/lib/poker/engine'

const venue = venueById(process.argv[2] ?? 'mainevent')
if (!venue) throw new Error('unknown venue')
const version = process.argv[4]
const ai = version ? versionProfile(version, venue.ai) : tableAi(venue.ai, venue)
const N = Number(process.argv[3] ?? 1200)
const rng = mulberry32(1)
const all = Array.from({ length: 169 }, (_, i) => chartHand(Math.floor(i / 13), i % 13))
const deck = (hands: readonly string[]) =>
  hands.flatMap((h) => Array<string>(comboCount(h)).fill(h))
const pick = (hands: string[]) =>
  handCards(hands[Math.floor(rng() * hands.length)]).map(cardToString) as [string, string]
/** Play a move and record it, as the game does: a fresh table's reads, plus this hand. */
const played = (state: HandState, move: Action, memory: TableMemory) => {
  observeAction(memory, state, move)
  return applyAction(state, move)
}
const opened = (state: HandState, moves: readonly SceneAction[], memory: TableMemory) =>
  moves.reduce(
    (s, m) =>
      played(s, m.type === 'raise' ? { type: 'raise', amount: m.to } : { type: 'fold' }, memory),
    state,
  )
const act = (state: HandState, memory: TableMemory) => decideAction(state, ai, rng, memory).type
const show = (n: Record<string, number>) =>
  ['fold', 'call', 'raise']
    .map((k) => `${Math.round((100 * (n[k] ?? 0)) / N)}%`.padStart(5))
    .join(' ')

console.log(
  `${venue.id}, ${N} deals a row\n                       fold  call raise | the raiser, re-raised: fold call raise`,
)
for (const { raiser, seat } of FACING_SPOTS) {
  const answer: Record<string, number> = {}
  const opener: Record<string, number> = {}
  const open = deck(raisingHands(raiser))
  const any = deck(all)
  for (let i = 0; i < N; i++) {
    const seed = Math.floor(rng() * 2 ** 32)
    const before = facingActions(raiser, seat)
    const seen = createTableMemory()
    const a = act(
      opened(dealScene({ heroSeat: seat, hero: pick(any), hands: {} }, seed), before, seen),
      seen,
    )
    answer[a] = (answer[a] ?? 0) + 1
    const memory = createTableMemory()
    let s = opened(
      dealScene({ heroSeat: raiser, hero: pick(open), hands: {} }, seed),
      before,
      memory,
    )
    const me = s.players[0].id
    let move: Action = { type: 'raise', amount: FACING_RERAISE_TO[facingFrom(seat)] }
    do {
      s = played(s, move, memory)
      move = { type: 'fold' }
    } while (s.players[s.toActIndex].id !== me)
    const b = act(s, memory)
    opener[b] = (opener[b] ?? 0) + 1
  }
  console.log(`${raiser} raises, ${seat}`.padEnd(20), show(answer), '|'.padEnd(24), show(opener))
}
