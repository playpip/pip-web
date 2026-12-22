// What a decision really cost, by playing the hand on: an offline experiment
// beside the Pip Rating's grader (docs/rating.md). Nothing the game ships
// imports it and it changes no rating.
//
//   pnpm replay-grade                                # the Main Event's regulars, at home
//   pnpm replay-grade --venue casino --hero best,regulars,ai:mainevent
//   pnpm replay-grade --hands 600 --sims 160 --bb 100 --seed 1 --workers 4
//   pnpm replay-grade --json                         # every graded decision on stdout, the report on stderr
//
// The shipped grader prices calls, folds, first moves and unbet value from pot
// odds and charts. This one asks the question directly: from this spot, against
// this table's own AI, how many chips does each choice win? We wrote the
// opponents, so that has an answer, and it covers what pot odds cannot see:
// bluffs, thin bets, bet sizes, and calls that lose on later streets.
//
// ## How one decision is graded
//
// 1. **Deal hands the opponents could hold.** Each live opponent's holding is
//    drawn by how likely their own AI was to take the actions they took with it
//    (`rangeOf`): the AI is asked again at every decision they made. Nothing
//    here reads the cards they really have (tests/replayGrade.test.ts).
// 2. **Play every choice to the end** on the same cards and the same dice:
//    fold, check or call, half pot, pot, all in when it is near, and what the
//    hero did. The hero's later decisions are played by one strong player, the
//    Main Event's AI, whoever the hero is, so a mistake is charged where it was made.
// 3. **Pick a better move only if one is clearly better**, then price it on
//    fresh deals. Picking and pricing on the same deals would always find a
//    "mistake", because the luckiest of five estimates is above the truth.
// 4. **Check the advice against the truth** (`real` in the output): the same two
//    choices played on with the cards the opponents really held. The deal came
//    from the game itself, so averaged over many decisions this is fair whatever
//    step 1 got wrong. If `replay` and `real` agree, the marker can be believed.
//
// ## What it is not
//
// - Not GTO. It is the best choice against these opponents.
// - A floor on what was given away: it tries a few sizes, follows a good player
//   and not a perfect one, and says nothing when the replays cannot tell.
// - One decision's number is noisy. Read the totals and their intervals.
// - The AI in the replays runs `--iters` simulations a decision, not the
//   table's full count, and cards folded by others can be dealt again.

import { spawn } from 'node:child_process'
import os from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { type Venue, venueById } from '@/config/venues'
import { scoreDecisions } from '@/lib/coach'
import {
  createTableMemory,
  observeAction,
  observeHandEnd,
  type TableMemory,
} from '@/lib/poker/ai/memory'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { opponentRanges, shareBeaten } from '@/lib/poker/ai/weightedRange'
import { type Card, mulberry32, type Rng } from '@/lib/poker/cards'
import { CARD_AT, COMBO_A, COMBO_B, comboCards, deadMask } from '@/lib/poker/combos'
import {
  type Action,
  applyAction,
  type HandState,
  isHandComplete,
  legalActions,
  potRaiseTo,
  potSize,
  startHand,
} from '@/lib/poker/engine'
import { ratingFromLoss } from '@/lib/rating'
import { ratedDecisionsOf } from '@/lib/rating/hand'
import { gradeDecision, isGraded } from '@/lib/review/grade'
import type { HandEvent, HandRecord } from '@/store/game'
import { streamSeed } from './bot-duel'
import { handEvent, type Hero, SCRIPTED_HEROES } from './heroes'

const HERO_ID = 'hero'

/** One decision already made this hand, as it stood when it was made. */
export interface Past {
  state: HandState
  memory: TableMemory
  action: Action
}

export interface ReplayConfig {
  /** What the opponents play. */
  villain: AiProfile
  /** Who plays the hero's later decisions in a replay. */
  marker: AiProfile
  /** Replays of each choice, to pick and then again to price. */
  sims: number
  /** Replays on the opponents' real cards. */
  realSims: number
}

export interface Grade {
  /** The move the replays preferred: the hero's own when nothing was clearly better. */
  best: Action
  /** Chips it wins over the hero's move, on fresh deals. Can be negative: it is an estimate. */
  loss: number
  /** The same on the opponents' real cards. */
  real: number
}

/** Hands considered for each opponent, and how often their AI is asked about each. */
const CANDIDATES = 120
const ASKS = 4
/** Share of candidates drawn evenly, so the first guess at a range cannot rule a hand out. */
const EVEN = 0.2
/** Rounds the picking replays are split into; a choice that is clearly behind is dropped after one. */
const ROUNDS = 4
/** Standard errors a move has to be ahead by to be preferred, or behind by to be dropped. */
const CLEAR = 1.5

const aggressive = (a: Action) => a.type === 'bet' || a.type === 'raise'

/** The choices worth trying here, the hero's own first. */
export function choices(state: HandState, taken: Action): Action[] {
  const legal = legalActions(state)
  if (!legal) return [taken]
  const out: Action[] = [taken]
  if (legal.canCheck) {
    if (taken.type !== 'check') out.push({ type: 'check' })
  } else {
    if (taken.type !== 'fold') out.push({ type: 'fold' })
    if (taken.type !== 'call') out.push({ type: 'call' })
  }
  if (legal.canBet || legal.canRaise) {
    const type = legal.canBet ? 'bet' : 'raise'
    const sizes = [potRaiseTo(state, 0.5), potRaiseTo(state, 1)]
    if (legal.maxRaiseTo <= potRaiseTo(state, 3)) sizes.push(legal.maxRaiseTo)
    for (const size of sizes) {
      const amount = Math.max(legal.minRaiseTo, Math.min(size, legal.maxRaiseTo))
      // Within a sixth of a size already there is the same bet.
      const same = out.some((a) => aggressive(a) && Math.abs((a.amount ?? 0) / amount - 1) < 1 / 6)
      if (!same) out.push({ type, amount })
    }
  }
  return out
}

/** How alike two actions are, 0 to 1: another kind is nothing alike, another size partly. */
function alike(a: Action, b: Action): number {
  if (aggressive(a) !== aggressive(b)) return 0
  if (!aggressive(a)) return a.type === b.type ? 1 : 0
  const ratio = (a.amount ?? 1) / (b.amount ?? 1)
  return ratio > 2 / 3 && ratio < 1.5 ? 1 : 0.25
}

function withHole(state: HandState, index: number, hole: Card[]): HandState {
  return { ...state, players: state.players.map((p, i) => (i === index ? { ...p, hole } : p)) }
}

/** A draw from a list of weights. */
function drawer(weights: ArrayLike<number>): (rng: Rng) => number {
  const upTo = new Float64Array(weights.length)
  let total = 0
  for (let i = 0; i < weights.length; i++) {
    total += weights[i]
    upTo[i] = total
  }
  return (rng) => {
    const x = rng() * total
    let lo = 0
    let hi = upTo.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (upTo[mid] > x) hi = mid
      else lo = mid + 1
    }
    return lo
  }
}

/**
 * Holdings one opponent could have, as a draw. Candidates come from the AI's
 * own reading of the action (`opponentRanges`) mixed with even ones, and are
 * then weighted by how often this opponent's AI, asked again with that holding,
 * does what they did. The candidates' own likelihood is divided out, so the
 * reading only decides where to look.
 */
function rangeOf(
  state: HandState,
  index: number,
  past: readonly Past[],
  memory: TableMemory,
  villain: AiProfile,
  rng: Rng,
): (rng: Rng) => number {
  const hero = state.players[state.toActIndex]
  const opponent = state.players[index]
  const theirs = past.filter((p) => p.state.players[p.state.toActIndex].id === opponent.id)
  const [read] = opponentRanges(state, hero, [opponent], memory, 1, { wideReads: true }, true)
  let sum = 0
  let live = 0
  for (const w of read) {
    sum += w
    if (w > 0) live++
  }
  if (theirs.length === 0) return drawer(read.map((w) => (w > 0 ? 1 : 0)))
  const look = read.map((w) => (w > 0 ? ((1 - EVEN) * w) / sum + EVEN / live : 0))
  const draw = drawer(look)
  const combos: number[] = []
  const weights: number[] = []
  for (let i = 0; i < CANDIDATES; i++) {
    const combo = draw(rng)
    let weight = 1 / look[combo]
    for (const p of theirs) {
      const asked = withHole(p.state, p.state.toActIndex, comboCards(combo))
      let hits = 0
      for (let k = 0; k < ASKS; k++) {
        hits += alike(decideAction(asked, villain, rng, p.memory), p.action)
      }
      // Never quite nothing: four asks cannot show that somebody never does it.
      weight *= (hits + 0.1) / (ASKS + 0.1)
    }
    combos.push(combo)
    weights.push(weight)
  }
  const pick = drawer(weights)
  return (r) => combos[pick(r)]
}

/** The rest of the board, drawn from the cards nobody is holding. */
function boardFrom(dead: Uint8Array, count: number, rng: Rng): Card[] {
  const out: Card[] = []
  while (out.length < count) {
    const c = Math.floor(rng() * 52)
    if (dead[c]) continue
    dead[c] = 1
    out.push(CARD_AT[c])
  }
  return out
}

/** The spot with every live opponent dealt a holding from their range and a fresh board to come. */
function redeal(
  state: HandState,
  ranges: ReadonlyMap<number, (rng: Rng) => number>,
  rng: Rng,
): HandState {
  const hero = state.players[state.toActIndex]
  for (let attempt = 0; ; attempt++) {
    const dead = deadMask([...hero.hole, ...state.community])
    const holes = new Map<number, Card[]>()
    for (const [index, draw] of ranges) {
      const combo = draw(rng)
      // Two opponents drew the same card: deal again, and past any sensible
      // number of tries (two near-certain hands sharing a card) take any cards.
      const clash = dead[COMBO_A[combo]] || dead[COMBO_B[combo]]
      if (clash && attempt < 200) break
      if (clash) {
        holes.set(index, boardFrom(dead, 2, rng))
        continue
      }
      dead[COMBO_A[combo]] = 1
      dead[COMBO_B[combo]] = 1
      holes.set(index, comboCards(combo))
    }
    if (holes.size < ranges.size) continue
    return {
      ...state,
      players: state.players.map((p, i) => ({ ...p, hole: holes.get(i) ?? p.hole })),
      deck: boardFrom(dead, 5 - state.community.length, rng),
    }
  }
}

/** The spot as it really is, with only the board to come dealt again. */
function realDeal(state: HandState, rng: Rng): HandState {
  const dead = deadMask([...state.players.flatMap((p) => p.hole), ...state.community])
  return { ...state, deck: boardFrom(dead, 5 - state.community.length, rng) }
}

const copyMemory = (m: TableMemory): TableMemory => structuredClone(m)

/** Take `action` and play the hand out; the hero's chips at the end, less what they had. */
function playOut(
  spot: HandState,
  action: Action,
  memory: TableMemory,
  cfg: ReplayConfig,
  seed: number,
): number {
  if (action.type === 'fold') return 0
  const heroIndex = spot.toActIndex
  const mem = copyMemory(memory)
  // A stream a chair, so two choices meet the same dice until they differ.
  const rngs = spot.players.map((_, i) => mulberry32(streamSeed(seed, i, 1)))
  observeAction(mem, spot, action)
  let s = applyAction(spot, action)
  while (!isHandComplete(s) && s.players[heroIndex].status !== 'folded') {
    const i = s.toActIndex
    const next = decideAction(s, i === heroIndex ? cfg.marker : cfg.villain, rngs[i], mem)
    observeAction(mem, s, next)
    s = applyAction(s, next)
  }
  return s.players[heroIndex].stack - spot.players[heroIndex].stack
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)

/** How many standard errors a mean of paired differences is from nothing. */
function standing(xs: readonly number[]): number {
  const m = mean(xs)
  const variance = xs.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, xs.length - 1)
  return m === 0 ? 0 : m / Math.sqrt(Math.max(variance, 1e-9) / xs.length)
}

/** Grade the action the player to act took. Deterministic for a seed. */
export function gradeByReplay(
  state: HandState,
  taken: Action,
  past: readonly Past[],
  memory: TableMemory,
  cfg: ReplayConfig,
  seed: number,
): Grade {
  const rng = mulberry32(streamSeed(seed, 0, 2))
  const ranges = new Map<number, (rng: Rng) => number>()
  state.players.forEach((p, i) => {
    if (i === state.toActIndex || p.status === 'folded' || p.status === 'out') return
    ranges.set(i, rangeOf(state, i, past, memory, cfg.villain, rng))
  })

  // Pick, on one set of deals. Each rival keeps its winnings over the hero's move, deal by deal.
  let rivals = choices(state, taken)
    .slice(1)
    .map((action) => ({ action, over: [] as number[] }))
  const each = Math.ceil(cfg.sims / ROUNDS)
  for (let r = 0; r < ROUNDS && rivals.length > 0; r++) {
    for (let k = 0; k < each; k++) {
      const spot = redeal(state, ranges, rng)
      const playSeed = Math.floor(rng() * 2 ** 32)
      const own = playOut(spot, taken, memory, cfg, playSeed)
      for (const rival of rivals)
        rival.over.push(playOut(spot, rival.action, memory, cfg, playSeed) - own)
    }
    rivals = rivals.filter((x) => standing(x.over) > -CLEAR)
  }
  const ahead = rivals
    .filter((x) => standing(x.over) > CLEAR)
    .sort((a, b) => mean(b.over) - mean(a.over))[0]
  if (!ahead) return { best: taken, loss: 0, real: 0 }

  // Price it, on deals that had no part in picking it, and then on the real cards.
  const price = (n: number, deal: () => HandState) => {
    const over: number[] = []
    for (let k = 0; k < n; k++) {
      const spot = deal()
      const playSeed = Math.floor(rng() * 2 ** 32)
      over.push(
        playOut(spot, ahead.action, memory, cfg, playSeed) -
          playOut(spot, taken, memory, cfg, playSeed),
      )
    }
    return mean(over)
  }
  return {
    best: ahead.action,
    loss: price(cfg.sims, () => redeal(state, ranges, rng)),
    real: price(cfg.realSims, () => realDeal(state, rng)),
  }
}

// --- a run -------------------------------------------------------------------

/** A bet with a hand that beats under half of random ones is a bluff, and one over four fifths is value. */
const BLUFF_BELOW = 0.5
const VALUE_FROM = 0.8

/** What a move was, in a player's words. */
export function nameMove(state: HandState, action: Action): string {
  if (!aggressive(action)) return action.type
  if (state.street === 'preflop') return 'raise'
  const beats = shareBeaten(state.players[state.toActIndex].hole, state.community)
  return beats < BLUFF_BELOW ? 'bluff' : beats < VALUE_FROM ? 'thin bet' : 'value bet'
}

interface GradedMove {
  street: string
  did: string
  better: string
  /** All in big blinds. */
  pot: number
  loss: number
  real: number
}

export interface HandGrades {
  moves: GradedMove[]
  /** Big blinds the hero won. */
  won: number
  /** The shipped grader on the same hand: big blinds given away and staked. */
  shipped: { loss: number; stake: number }
}

interface RunInput {
  venueId: string
  hero: string
  hands: number
  sims: number
  realSims: number
  iters: number
  stackBb: number
  seed: number
}

/** Hands at one table before a new one, with empty memories, is opened. */
const SESSION = 50

function venueOf(id: string): Venue {
  const venue = venueById(id)
  if (!venue) throw new Error(`unknown venue "${id}"`)
  if ((venue.variant ?? 'holdem') !== 'holdem')
    throw new Error(`${venue.name} is not Hold'em; replay-grade plays Hold'em venues only`)
  return venue
}

function heroOf(name: string, venue: Venue): Hero {
  const at = name === 'regulars' ? venue : name.startsWith('ai:') ? venueOf(name.slice(3)) : null
  if (at) {
    const profile = tableAi(at.ai, at)
    return (state, rng, memory) => decideAction(state, profile, rng, memory)
  }
  const hero = SCRIPTED_HEROES[name]
  if (!hero)
    throw new Error(
      `unknown hero "${name}"; known: regulars, ai:<venue>, ${Object.keys(SCRIPTED_HEROES).join(', ')}`,
    )
  return hero
}

/** A venue's AI for a replay: fewer sims, and the showdown code that decides the same, sooner. */
function quick(venue: Venue, iters: number): AiProfile {
  const profile = tableAi(venue.ai, venue)
  return {
    ...profile,
    iterations: Math.min(profile.iterations, iters),
    experiment: { ...profile.experiment, fastShowdown: true },
  }
}

/** One table's worth of hands, every hero decision graded. Depends on its index alone. */
export function runSession(input: RunInput, session: number): HandGrades[] {
  const venue = venueOf(input.venueId)
  const hero = heroOf(input.hero, venue)
  const table = tableAi(venue.ai, venue)
  const cfg: ReplayConfig = {
    villain: quick(venue, input.iters),
    marker: quick(venueOf('mainevent'), input.iters),
    sims: input.sims,
    realSims: input.realSims,
  }
  const bigBlind = 20
  const stack = input.stackBb * bigBlind
  const memory = createTableMemory()
  const out: HandGrades[] = []
  const count = Math.min(SESSION, input.hands - session * SESSION)
  for (let h = 0; h < count; h++) {
    const deal = session * SESSION + h
    // The dice at the table and the marker's are separate, so every setting
    // of the marker grades the same hands.
    const rng = mulberry32(streamSeed(input.seed, deal, 0))
    let state = startHand({
      seats: Array.from({ length: venue.seats }, (_, i) => ({
        id: i === 0 ? HERO_ID : `ai${i}`,
        name: i === 0 ? 'Hero' : `AI ${i}`,
        stack,
      })),
      buttonIndex: h % venue.seats,
      smallBlind: bigBlind / 2,
      bigBlind,
      rng,
    })
    const events: HandEvent[] = []
    const past: Past[] = []
    const moves: GradedMove[] = []
    while (!isHandComplete(state)) {
      const isHero = state.players[state.toActIndex].id === HERO_ID
      const action = isHero ? hero(state, rng, memory) : decideAction(state, table, rng, memory)
      const before = copyMemory(memory)
      if (isHero) {
        const g = gradeByReplay(
          state,
          action,
          past,
          before,
          cfg,
          streamSeed(input.seed, deal, 100 + past.length),
        )
        moves.push({
          street: state.street,
          did: nameMove(state, action),
          better: g.best === action ? '' : nameMove(state, g.best),
          pot: potSize(state) / bigBlind,
          loss: g.loss / bigBlind,
          real: g.real / bigBlind,
        })
      }
      events.push(handEvent(state, action, HERO_ID))
      past.push({ state, memory: before, action })
      observeAction(memory, state, action)
      state = applyAction(state, action)
    }
    observeHandEnd(memory, state)
    const me = state.players[0]
    const record: HandRecord = {
      handNo: h + 1,
      smallBlind: bigBlind / 2,
      bigBlind,
      events,
      community: state.community.slice(),
      reveals: [{ playerId: me.id, playerName: me.name, cards: me.hole.slice() }],
      summary: '',
    }
    const graded = scoreDecisions(record, { max: 8, rng: mulberry32(deal + 1) })
      .filter(isGraded)
      .map((s) => gradeDecision(s, bigBlind))
    const shipped = { loss: 0, stake: 0 }
    for (const d of ratedDecisionsOf(record, graded)) {
      shipped.loss += d.loss
      shipped.stake += d.stake
    }
    out.push({ moves, won: (me.stack - stack) / bigBlind, shipped })
  }
  return out
}

const IS_ENTRY =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href

if (IS_ENTRY && process.env.REPLAY_SESSIONS) {
  const { input, sessions } = JSON.parse(process.env.REPLAY_SESSIONS) as {
    input: RunInput
    sessions: number[]
  }
  process.stdout.write(JSON.stringify(sessions.map((s) => runSession(input, s))), () =>
    process.exit(0),
  )
}

async function runParallel(input: RunInput, workers: number): Promise<HandGrades[]> {
  const sessions = Math.ceil(input.hands / SESSION)
  const results: HandGrades[][] = []
  await Promise.all(
    Array.from({ length: Math.min(workers, sessions) }, (_, w) => {
      const mine = Array.from({ length: sessions }, (_, s) => s).filter((s) => s % workers === w)
      return new Promise<void>((resolve, reject) => {
        const child = spawn(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url)], {
          env: { ...process.env, REPLAY_SESSIONS: JSON.stringify({ input, sessions: mine }) },
          stdio: ['ignore', 'pipe', 'inherit'],
        })
        let text = ''
        child.stdout.on('data', (d) => {
          text += d
        })
        child.on('error', reject)
        child.on('close', (code) => {
          if (code !== 0) return reject(new Error(`worker exited ${code}`))
          for (const [i, hands] of (JSON.parse(text) as HandGrades[][]).entries())
            results[mine[i]] = hands
          resolve()
        })
      })
    }),
  )
  return results.flat()
}

/** Big blinds per 100 hands, with the 95% interval from the spread between hands. */
export function per100(xs: readonly number[]): { mean: number; ci95: number } {
  const m = mean(xs)
  const variance = xs.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, xs.length - 1)
  return { mean: 100 * m, ci95: 196 * Math.sqrt(variance / Math.max(1, xs.length)) }
}

const show = (x: { mean: number; ci95: number }) =>
  `${x.mean.toFixed(1)} (${(x.mean - x.ci95).toFixed(1)} to ${(x.mean + x.ci95).toFixed(1)})`

/** The report goes to stderr so `--json` can own stdout. */
const print = (line: string) => process.stderr.write(`${line}\n`)

function report(name: string, hands: HandGrades[]): void {
  const total = (f: (m: GradedMove) => number) =>
    hands.map((h) => h.moves.reduce((a, m) => a + f(m), 0))
  const moves = hands.flatMap((h) => h.moves)
  const shippedLoss = hands.reduce((a, h) => a + h.shipped.loss, 0)
  const shippedStake = hands.reduce((a, h) => a + h.shipped.stake, 0)
  print(`\n${name}: ${hands.length} hands, ${moves.length} decisions`)
  print(`  given away, bb/100   replay ${show(per100(total((m) => m.loss)))}`)
  print(`                       real   ${show(per100(total((m) => m.real)))}`)
  print(
    `  shipped grader       ${((100 * shippedLoss) / hands.length).toFixed(1)} bb/100, ${((100 * shippedLoss) / Math.max(1, shippedStake)).toFixed(2)}% of the stake, rates ${ratingFromLoss(shippedLoss / Math.max(1, shippedStake))}`,
  )
  print(`  won at the table     ${show(per100(hands.map((h) => h.won)))} bb/100`)
  const bluffs = moves.filter((m) => m.did === 'bluff')
  const missed = moves.filter((m) => m.better === 'bluff' && m.did !== 'bluff')
  const cost = (ms: GradedMove[], f: 'loss' | 'real') =>
    ((100 * ms.reduce((a, m) => a + m[f], 0)) / hands.length).toFixed(1)
  const badBluffs = bluffs.filter((m) => m.better !== '')
  print(
    `  bluffs               ${bluffs.length} made, ${badBluffs.length} better not made that way: ${cost(badBluffs, 'loss')} bb/100 (real ${cost(badBluffs, 'real')}); ${missed.length} missed: ${cost(missed, 'loss')} (real ${cost(missed, 'real')})`,
  )
  const kinds = new Map<string, GradedMove[]>()
  for (const m of moves) {
    if (!m.better) continue
    const key = `${m.street}: ${m.did} → ${m.better === m.did ? `${m.better}, another size` : m.better}`
    kinds.set(key, [...(kinds.get(key) ?? []), m])
  }
  const sum = (ms: GradedMove[]) => ms.reduce((a, m) => a + m.loss, 0)
  print('  biggest leaks, bb/100 (what they did → what won more)')
  for (const [key, ms] of [...kinds].sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 10)) {
    print(
      `    ${key.padEnd(46)}${String(ms.length).padStart(5)} times ${cost(ms, 'loss').padStart(7)}  real ${cost(ms, 'real').padStart(7)}`,
    )
  }
}

if (IS_ENTRY && !process.env.REPLAY_SESSIONS) {
  const args = process.argv.slice(2)
  const flag = (name: string) => {
    const i = args.indexOf(`--${name}`)
    return i >= 0 ? args[i + 1] : undefined
  }
  const venueId = flag('venue') ?? 'mainevent'
  const workers = Math.max(1, Number(flag('workers') ?? os.cpus().length))
  for (const hero of (flag('hero') ?? 'regulars').split(',')) {
    const input: RunInput = {
      venueId,
      hero,
      hands: Number(flag('hands') ?? 200),
      sims: Number(flag('sims') ?? 160),
      realSims: Number(flag('real') ?? 40),
      iters: Number(flag('iters') ?? 60),
      stackBb: Number(flag('bb') ?? 100),
      seed: Number(flag('seed') ?? 1),
    }
    heroOf(hero, venueOf(venueId)) // a bad name fails here, before any worker starts
    const t0 = Date.now()
    const hands = await runParallel(input, workers)
    if (args.includes('--json')) {
      console.log(JSON.stringify({ input, hands }))
    }
    report(`${hero} at ${venueOf(venueId).name}`, hands)
    print(`  ${((Date.now() - t0) / 1000).toFixed(0)}s on ${workers} workers`)
  }
}
