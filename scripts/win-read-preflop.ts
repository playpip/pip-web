// How accurate the player's win % is before the flop, when somebody is already
// in and others have still to act. The postflop twin is `pnpm win-read`.
//
//   pnpm win-read-preflop                  # The Main Event, 400 spots, 100bb
//   pnpm win-read-preflop mainevent 400 12 # venue, spot count, stacks in big blinds
//
// At each such decision in bot-vs-bot hands the actor calls, the bots finish
// the betting round, and the truth is the actor's equity against the actual
// cards of whoever is still in. "everybody" prices every player who has not
// folded; "field" is `showdownField`, which the win % and the coach use and
// which leaves out the players yet to act when the actor faces an all-in.
// Bias is estimate minus truth.
import { createTableMemory, observeAction } from '@/lib/poker/ai/memory'
import { decideAction, opponentSelectivity } from '@/lib/poker/ai/policy'
import { type Card, mulberry32, RANKS, SUITS } from '@/lib/poker/cards'
import {
  applyAction,
  type HandState,
  isHandComplete,
  legalActions,
  startHand,
} from '@/lib/poker/engine'
import { estimateEquity } from '@/lib/poker/equity'
import { determineWinners } from '@/lib/poker/handEval'
import { showdownField } from '@/lib/poker/heroEquity'
import { venueById } from '@/config/venues'

const venue = venueById(process.argv[2] ?? 'mainevent')
if (!venue) throw new Error(`no venue ${process.argv[2]}`)
const want = Number(process.argv[3] ?? 400)
const stackBb = Number(process.argv[4] ?? 100)
const ai = { ...venue.ai, iterations: 300 }
const rng = mulberry32(3)
const key = (c: Card) => c.rank + c.suit
const live = (s: HandState, id: string) =>
  s.players.filter((p) => p.id !== id && p.status !== 'folded' && p.status !== 'out')

function allInEquity(s: HandState, meId: string): number {
  const me = s.players.find((p) => p.id === meId)
  const opps = live(s, meId)
  if (!me || opps.length === 0) return 1
  const known = new Set([...me.hole, ...opps.flatMap((o) => o.hole)].map(key))
  const deck: Card[] = []
  for (const rank of RANKS)
    for (const suit of SUITS) if (!known.has(rank + suit)) deck.push({ rank, suit })
  let share = 0
  const runs = 300
  for (let i = 0; i < runs; i++) {
    for (let k = 0; k < 5; k++) {
      const j = k + Math.floor(rng() * (deck.length - k))
      ;[deck[k], deck[j]] = [deck[j], deck[k]]
    }
    const { winners } = determineWinners(
      [{ id: meId, hole: me.hole }, ...opps.map((o) => ({ id: o.id, hole: o.hole }))],
      deck.slice(0, 5),
      s.variant,
    )
    if (winners.includes(meId)) share += 1 / winners.length
  }
  return share / runs
}

/** The actor calls, and calls again if raised; the bots finish the betting round. */
function truth(
  start: HandState,
  meId: string,
  memory: ReturnType<typeof createTableMemory>,
): number | null {
  let s = structuredClone(start)
  if (!legalActions(s)?.canCall) return null
  s = applyAction(s, { type: 'call' })
  while (!isHandComplete(s) && s.street === 'preflop') {
    if (s.players[s.toActIndex].id === meId) {
      s = applyAction(s, legalActions(s)?.canCall ? { type: 'call' } : { type: 'check' })
    } else {
      s = applyAction(s, decideAction(s, ai, rng, structuredClone(memory)))
    }
  }
  return allInEquity(s, meId)
}

const rows: Record<string, number[][]> = {
  'facing an all-in': [],
  'facing a raise': [],
  'facing a limp': [],
}
const memory = createTableMemory()
let spots = 0
for (let h = 0; spots < want; h++) {
  let s = startHand({
    variant: venue.variant,
    seats: Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, name: 'x', stack: 2 * stackBb })),
    buttonIndex: h % 6,
    smallBlind: 1,
    bigBlind: 2,
    rng,
  })
  while (!isHandComplete(s)) {
    const me = s.players[s.toActIndex]
    const everybody = live(s, me.id)
    const acted = new Set((s.actions ?? []).map((a) => a.playerId))
    const inAlready = everybody.filter((o) => o.status === 'allin' || acted.has(o.id))
    const spot =
      s.street === 'preflop' &&
      !acted.has(me.id) &&
      inAlready.length > 0 &&
      inAlready.length < everybody.length
    const t = spot ? truth(s, me.id, memory) : null
    if (t !== null) {
      const state = s
      const est = (field: HandState['players']) =>
        estimateEquity({
          hole: me.hole,
          community: [],
          opponents: field.length,
          opponentSelectivity: field.map((o) => opponentSelectivity(state, o)),
          iterations: 600,
          rng,
          variant: state.variant,
        }).equity
      const kind = inAlready.some((o) => o.status === 'allin')
        ? 'facing an all-in'
        : s.currentBet > s.bigBlind
          ? 'facing a raise'
          : 'facing a limp'
      rows[kind].push([t, est(everybody), est(inAlready), est(showdownField(s, me.id))])
      spots++
    }
    const a = decideAction(s, ai, rng, memory)
    observeAction(memory, s, a)
    s = applyAction(s, a)
  }
}
for (const [name, r] of Object.entries(rows)) {
  if (r.length === 0) continue
  const bias = (i: number) => r.reduce((a, x) => a + (x[i] - x[0]), 0) / r.length
  const mae = (i: number) => r.reduce((a, x) => a + Math.abs(x[i] - x[0]), 0) / r.length
  const mean = r.reduce((a, x) => a + x[0], 0) / r.length
  console.log(`${name} (${r.length} spots) true mean ${mean.toFixed(3)}`)
  for (const [i, label] of [
    [1, 'everybody'],
    [2, 'only those in'],
    [3, 'field'],
  ] as const)
    console.log(
      `  ${label.padEnd(14)} bias ${bias(i) >= 0 ? '+' : ''}${bias(i).toFixed(3)}  mean abs err ${mae(i).toFixed(3)}`,
    )
}
