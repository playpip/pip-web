// Where the Pip Rating's scale comes from (docs/rating.md).
//
//   pnpm rating-calibrate                   # garage + rail, every proxy, 600 hands each
//   pnpm rating-calibrate --hands 1500      # hands dealt to each hero per venue
//   pnpm rating-calibrate --seed 7          # deterministic; same seed = same result
//   pnpm rating-calibrate --venue vegas,ring-high --hero regulars
//                                           # each table's own regulars, at their own table
//   pnpm rating-calibrate --kinds           # and where each hero's loss comes from, by kind
//   pnpm rating-calibrate --ai wpf5         # the tables play another AI version (ai/versions.ts)
//   pnpm rating-calibrate --wobble          # how far the rolling rating swings once it has settled,
//                                           # for a memory of 300, 600 and 1,000 decisions
//   pnpm rating-calibrate --read ranged     # an experiment: price calls and folds against the
//                                           # weighted ranges the top tables' AI reads, not the
//                                           # one selectivity number the grader ships with
//
// Seats a proxy hero at real venues against that venue's own AI, plays hands
// back to back, prices every hero call and fold exactly as the game store does
// (`scoreDecisions` then `gradeDecision`), turns each into a loss with
// `ratedLoss`, and prints the mean loss per rated decision and the rating the
// shipped scale gives it.
//
// The table's players decide as they do in the game store: through `tableAi`
// (ranged reads from `RANGED_AI_FROM_SKILL` up) and with the table's memory of
// who has done what. Named characters' own profiles and habits are not seated:
// every opponent plays the venue's profile.
//
// The proxies decide with the same equity estimate that grades them, so even
// the "beginner" agrees with the grader more often than a person new to the
// game would (scripts/coach-sim.ts says the same about the read). That is why
// three hand-written players sit beside them: one who calls whatever it is
// charged, one who folds whenever there is a price, and one who flips a coin.
// They are the floor of the scale, and the proxies are its middle.

import { blindsAt } from '@/config/blinds'
import { RING_TABLES, VENUES, type Venue } from '@/config/venues'
import { heroDecision, scoreDecisions } from '@/lib/coach'
import {
  createTableMemory,
  observeAction,
  observeHandEnd,
  type TableMemory,
} from '@/lib/poker/ai/memory'
import { decideAction, type AiProfile } from '@/lib/poker/ai/policy'
import { opponentRanges } from '@/lib/poker/ai/weightedRange'
import { estimateEquity } from '@/lib/poker/equity'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { versionProfile } from '@/lib/poker/ai/versions'
import {
  type Action,
  applyAction,
  isHandComplete,
  legalActions,
  startHand,
} from '@/lib/poker/engine'
import { mulberry32, type Rng } from '@/lib/poker/cards'
import type { HandState } from '@/lib/poker/engine'
import { gradeDecision, isGraded } from '@/lib/review/grade'
import { applyDecision, emptyCore, ratingFromLoss, rawRatingOf } from '@/lib/rating'
import { ratedDecisionsOf } from '@/lib/rating/hand'
import type { HandEvent, HandRecord } from '@/store/game'

const HERO_ID = 'hero'

type Hero = (state: HandState, rng: Rng, memory: TableMemory) => Action

const proxy =
  (profile: AiProfile): Hero =>
  (state, rng) =>
    decideAction(state, profile, rng)

const aiVersion = process.argv.includes('--ai')
  ? process.argv[process.argv.indexOf('--ai') + 1]
  : null

/** What a table's players play: as the store seats them, or the version `--ai` names. */
const seated = (venue: Venue): AiProfile =>
  aiVersion ? versionProfile(aiVersion, venue.ai) : tableAi(venue.ai, venue)

/** A table's own regular in the hero's chair: its AI as the store plays it, reads and all. */
const regular =
  (venue: Venue): Hero =>
  (state, rng, memory) =>
    decideAction(state, seated(venue), rng, memory)

/** Pays whatever it is charged and never raises. */
const station: Hero = (state) => {
  const legal = legalActions(state)
  if (!legal) return { type: 'fold' }
  return legal.canCheck ? { type: 'check' } : { type: 'call' }
}

/** Folds whenever it is charged anything. */
const folder: Hero = (state) => {
  const legal = legalActions(state)
  return legal?.canCheck ? { type: 'check' } : { type: 'fold' }
}

/** Calls or folds on a coin flip. */
const coin: Hero = (state, rng) => {
  const legal = legalActions(state)
  if (!legal) return { type: 'fold' }
  if (legal.canCheck) return { type: 'check' }
  return rng() < 0.5 ? { type: 'call' } : { type: 'fold' }
}

// The proxy players `sim.ts` and `coach-sim.ts` calibrate against.
const HEROES: Record<string, Hero> = {
  'calls everything': station,
  'folds to any bet': folder,
  'coin flip': coin,
  beginner: proxy({ tightness: 0.2, aggression: 0.3, bluff: 0.04, iterations: 200, skill: 0.5 }),
  casual: proxy({ tightness: 0.3, aggression: 0.4, bluff: 0.06, iterations: 300, skill: 0.7 }),
  competent: proxy({
    tightness: 0.35,
    aggression: 0.5,
    bluff: 0.08,
    iterations: 400,
    skill: 0.85,
  }),
  best: proxy({ tightness: 0.4, aggression: 0.55, bluff: 0.1, iterations: 600, skill: 1 }),
}

const rangedRead = process.argv.includes('--read')
  ? process.argv[process.argv.indexOf('--read') + 1] === 'ranged'
  : false

/**
 * The hero's equity facing a bet, against each opponent's weighted range as
 * the ranged tables' AI reads it at full skill (`opponentRanges`, every part
 * of the second round of tuning, re-raises by percentile). Facing an all in
 * before the flop the field is whoever has paid the price, as in `decideAction`.
 */
function rangedEquity(state: HandState, memory: TableMemory, rng: Rng): number {
  const hero = state.players[state.toActIndex]
  const live = state.players.filter(
    (p) => p.id !== hero.id && p.status !== 'folded' && p.status !== 'out',
  )
  let lastRaiser: string | undefined
  for (const a of state.actions)
    if (a.street === 'preflop' && a.type === 'raise') lastRaiser = a.playerId
  const facingShove =
    state.street === 'preflop' && live.some((p) => p.id === lastRaiser && p.status === 'allin')
  const field = facingShove
    ? live.filter((p) => p.status === 'allin' || p.committedThisStreet >= state.currentBet)
    : live
  return estimateEquity({
    hole: hero.hole,
    community: state.community,
    opponents: field.length,
    iterations: 600,
    rng,
    fastShowdown: true,
    opponentRanges: opponentRanges(
      state,
      hero,
      field,
      memory,
      1,
      { wideReads: true, flattenManiacs: true, shoveReads: true },
      true,
    ),
  }).equity
}

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? Number(process.argv[i + 1]) : fallback
}

function playHand(
  seats: { id: string; name: string; stack: number }[],
  buttonIndex: number,
  blinds: { smallBlind: number; bigBlind: number },
  handNo: number,
  hero: Hero,
  villain: AiProfile,
  rng: Rng,
  memory: TableMemory,
): {
  record: HandRecord
  finished: { id: string; stack: number }[]
  ranged: Map<number, number>
} {
  let state = startHand({ seats, buttonIndex, ...blinds, rng })
  const events: HandEvent[] = []
  // `--read ranged`: the hero's equity by the ranged read, by event index.
  const ranged = new Map<number, number>()
  const readRng = mulberry32((handNo * 7919 + buttonIndex) >>> 0)
  let guard = 0
  while (!isHandComplete(state)) {
    if (++guard > 400) throw new Error('hand never completed')
    const prev = state
    const actor = prev.players[prev.toActIndex]
    const legal = legalActions(prev)
    const action =
      actor?.id === HERO_ID ? hero(prev, rng, memory) : decideAction(prev, villain, rng, memory)
    if (actor) {
      if (
        rangedRead &&
        actor.id === HERO_ID &&
        (legal?.callAmount ?? 0) > 0 &&
        (action.type === 'call' || action.type === 'fold')
      )
        ranged.set(events.length, rangedEquity(prev, memory, readRng))
      observeAction(memory, prev, action)
      events.push({
        kind: 'action',
        playerId: actor.id,
        playerName: actor.name,
        type: action.type,
        amount:
          action.type === 'call'
            ? legal?.callAmount
            : action.type === 'bet' || action.type === 'raise'
              ? action.amount
              : undefined,
        decision:
          actor.id === HERO_ID ? heroDecision(prev, HERO_ID, legal?.callAmount ?? 0) : undefined,
      })
    }
    state = applyAction(prev, action)
  }
  observeHandEnd(memory, state)
  const record: HandRecord = {
    handNo,
    smallBlind: blinds.smallBlind,
    bigBlind: blinds.bigBlind,
    events,
    community: state.community.slice(),
    reveals: state.players
      .filter((p) => p.id === HERO_ID)
      .map((p) => ({ playerId: p.id, playerName: p.name, cards: p.hole.slice() })),
    summary: '',
  }
  return { record, finished: state.players.map((p) => ({ id: p.id, stack: p.stack })), ranged }
}

function measure(venue: Venue, hero: Hero, hands: number, seed: number) {
  const losses: number[] = []
  let potBb = 0
  let core = emptyCore()
  let dealt = 0
  const kinds = new Map<string, { n: number; loss: number }>()
  // `--wobble`: the rolling rating after each decision, for three memories.
  const windows = [300, 600, 1000].map((n) => ({
    n,
    sum: 0,
    weight: 0,
    seen: 0,
    at: [] as number[],
  }))
  const startingStack = venue.startingStack ?? venue.buyIn
  for (let t = 0; dealt < hands; t++) {
    const rng = mulberry32((seed + t * 2654435761) >>> 0)
    const seats = Array.from({ length: venue.seats }, (_, i) => ({
      id: i === 0 ? HERO_ID : `ai${i}`,
      name: i === 0 ? 'Hero' : `AI ${i}`,
      stack: startingStack,
    }))
    // A new table each time the hero sits down, as in the store.
    const memory = createTableMemory()
    const villain = seated(venue)
    let button = Math.floor(rng() * seats.length)
    for (let h = 0; h < 400 && dealt < hands; h++) {
      const live = seats.filter((s) => s.stack > 0)
      if (live.length === 1 || !live.some((s) => s.id === HERO_ID)) break
      const blinds =
        venue.escalation === false
          ? { smallBlind: venue.smallBlind, bigBlind: venue.bigBlind }
          : blindsAt(venue, h)
      const { record, finished, ranged } = playHand(
        live.map((s) => ({ ...s })),
        button % live.length,
        blinds,
        h + 1,
        hero,
        villain,
        rng,
        memory,
      )
      dealt++
      const graded = scoreDecisions(record, { max: 8 })
        .filter(isGraded)
        .map((s) => {
          const equity = ranged.get(s.eventIndex)
          return equity === undefined
            ? s
            : { ...s, equity, margin: s.scale * (equity - s.required) }
        })
        .map((s) => gradeDecision(s, record.bigBlind))
      for (const d of ratedDecisionsOf(record, graded)) {
        losses.push(d.loss)
        const k = kinds.get(d.kind) ?? { n: 0, loss: 0 }
        kinds.set(d.kind, { n: k.n + 1, loss: k.loss + d.loss })
        potBb += d.stake
        core = applyDecision(core, d.kind, d.loss, d.stake)
        for (const w of windows) {
          const decay = 1 - 1 / w.n
          w.sum = w.sum * decay + d.loss
          w.weight = w.weight * decay + d.stake
          // Settled: three memories in, so the start has faded.
          if (++w.seen > w.n * 3) w.at.push(ratingFromLoss(w.sum / w.weight))
        }
      }
      for (const p of finished) {
        const seat = seats.find((s) => s.id === p.id)
        if (seat) seat.stack = p.stack
      }
      button++
    }
  }
  const mean = losses.reduce((a, b) => a + b, 0) / Math.max(1, losses.length)
  const total = losses.reduce((a, b) => a + b, 0)
  return {
    decisions: losses.length,
    mean,
    perHand: total / Math.max(1, dealt),
    perPot: total / Math.max(1, potBb),
    // The play's own number: the experience cap is about time, not skill.
    ewRating: rawRatingOf(core),
    // The middle 80% of the settled rolling rating, per memory.
    wobble: windows.map((w) => {
      const sorted = [...w.at].sort((a, b) => a - b)
      const q = (f: number) => sorted[Math.floor(f * (sorted.length - 1))] ?? 0
      return `${w.n}: ${q(0.1)} to ${q(0.9)} (${q(0.9) - q(0.1)} wide, ${sorted.length} points)`
    }),
    // Each kind's decisions, and its share of everything given away.
    kinds: [...kinds]
      .sort((a, b) => b[1].loss - a[1].loss)
      .map(([kind, k]) => `${kind} ${k.n} ${((100 * k.loss) / Math.max(total, 1e-9)).toFixed(0)}%`),
  }
}

const hands = arg('hands', 600)
const seed = arg('seed', 1)
const only = process.argv.includes('--hero')
  ? process.argv[process.argv.indexOf('--hero') + 1]
  : null
const venueIds = process.argv.includes('--venue')
  ? process.argv[process.argv.indexOf('--venue') + 1].split(',')
  : ['garage', 'pub', RING_TABLES[0].id]
const venues = [...VENUES, ...RING_TABLES].filter((v) => venueIds.includes(v.id))

// The ladder's and the Rail's own regulars, seated as the hero: `ai:<id>` at
// any table, or `--hero regulars` for each table's own at their own table.
for (const v of [...VENUES, ...RING_TABLES]) HEROES[`ai:${v.id}`] = regular(v)

for (const venue of venues) {
  const heroes: [string, Hero][] =
    only === 'regulars' ? [['regulars', regular(venue)]] : Object.entries(HEROES)
  for (const [name, hero] of heroes) {
    if (only && name !== only) continue
    const r = measure(venue, hero, hands, seed)
    console.log(
      [
        venue.id,
        name,
        r.decisions,
        r.mean.toFixed(4),
        r.perHand.toFixed(4),
        r.perPot.toFixed(4),
        ratingFromLoss(r.perPot),
        r.ewRating,
      ].join('\t'),
    )
    if (process.argv.includes('--kinds')) console.log(`  ${r.kinds.join(', ')}`)
    if (process.argv.includes('--wobble')) console.log(`  rolling rating, ${r.wobble.join('; ')}`)
  }
}
