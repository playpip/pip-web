// What a game's accuracy comes out at for players of known strength
// (docs/review.md, "Accuracy"). The formula in lib/review/accuracy was drawn
// from this.
//
//   pnpm accuracy-sim                        # every scripted player at three tables
//   pnpm accuracy-sim --hero beginner        # one of them
//   pnpm accuracy-sim --hero regulars        # each table's own regulars, at their own table
//   pnpm accuracy-sim --venue mainevent      # one table
//   pnpm accuracy-sim --hands 800 --game 30  # hands dealt, and hands to a game
//
// Hands are dealt and graded as `pnpm rating-calibrate` does it, and the moves
// are the ones the review stores (`buildHeroMoves`).

import { blindsAt } from '@/config/blinds'
import { RING_TABLES, VENUES, type Venue } from '@/config/venues'
import { scoreDecisions } from '@/lib/coach'
import type { HandRecord } from '@/lib/handRecord'
import {
  createTableMemory,
  observeAction,
  observeHandEnd,
  type TableMemory,
} from '@/lib/poker/ai/memory'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { mulberry32, type Rng } from '@/lib/poker/cards'
import { applyAction, isHandComplete, startHand } from '@/lib/poker/engine'
import { gradeDecision, isGraded } from '@/lib/review/grade'
import { accuracyOf } from '@/lib/review/accuracy'
import { buildHeroMoves } from '@/lib/review/heroMove'
import type { ReviewHand } from '@/lib/review/types'
import type { HandEvent } from '@/store/game'
import { handEvent, type Hero, SCRIPTED_HEROES } from './heroes'

const HERO_ID = 'hero'

const text = (name: string): string | null => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : null
}
const HANDS = Number(text('hands') ?? 300)
const GAME = Number(text('game') ?? 30)
const SEED = Number(text('seed') ?? 1)

const seated = (venue: Venue): AiProfile => {
  const ai = tableAi(venue.ai, venue)
  return { ...ai, experiment: { fastShowdown: true, ...ai.experiment } }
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
) {
  let state = startHand({ seats, buttonIndex, ...blinds, rng })
  const events: HandEvent[] = []
  while (!isHandComplete(state)) {
    const actor = state.players[state.toActIndex]
    const action =
      actor?.id === HERO_ID ? hero(state, rng, memory) : decideAction(state, villain, rng, memory)
    if (actor) {
      observeAction(memory, state, action)
      events.push(handEvent(state, action, HERO_ID))
    }
    state = applyAction(state, action)
  }
  observeHandEnd(memory, state)
  const record: HandRecord = {
    handNo,
    ...blinds,
    events,
    community: state.community.slice(),
    reveals: state.players
      .filter((p) => p.id === HERO_ID)
      .map((p) => ({ playerId: p.id, playerName: p.name, cards: p.hole.slice() })),
    summary: '',
  }
  return { record, stacks: new Map(state.players.map((p) => [p.id, p.stack])) }
}

/** `HANDS` hands, graded as the review keeps them. */
function play(venue: Venue, hero: Hero): ReviewHand[] {
  const out: ReviewHand[] = []
  const villain = seated(venue)
  for (let t = 0; out.length < HANDS; t++) {
    const rng = mulberry32((SEED + t * 2654435761) >>> 0)
    const seats = Array.from({ length: venue.seats }, (_, i) => ({
      id: i === 0 ? HERO_ID : `ai${i}`,
      name: i === 0 ? 'Hero' : `AI ${i}`,
      stack: venue.startingStack ?? venue.buyIn,
    }))
    const memory = createTableMemory()
    let button = Math.floor(rng() * seats.length)
    for (let h = 0; h < 400 && out.length < HANDS; h++) {
      const live = seats.filter((s) => s.stack > 0)
      if (live.length === 1 || !live.some((s) => s.id === HERO_ID)) break
      const blinds =
        venue.escalation === false
          ? { smallBlind: venue.smallBlind, bigBlind: venue.bigBlind }
          : blindsAt(venue, h)
      const { record, stacks } = playHand(
        live.map((s) => ({ ...s })),
        button % live.length,
        { smallBlind: blinds.smallBlind, bigBlind: blinds.bigBlind },
        h + 1,
        hero,
        villain,
        rng,
        memory,
      )
      const scored = scoreDecisions(record, { max: 8, fastShowdown: true })
      const graded = scored.filter(isGraded).map((s) => gradeDecision(s, record.bigBlind))
      out.push({
        record,
        decisions: graded,
        moves: buildHeroMoves(record, scored, graded, true),
      })
      for (const s of seats) s.stack = stacks.get(s.id) ?? s.stack
      button++
    }
  }
  return out
}

const only = text('hero')
const ids = (text('venue') ?? 'garage,casino,mainevent').split(',')
for (const venue of [...VENUES, ...RING_TABLES].filter((v) => ids.includes(v.id))) {
  const regular: Hero = (state, rng, memory) => decideAction(state, seated(venue), rng, memory)
  const heroes: [string, Hero][] = [...Object.entries(SCRIPTED_HEROES), ['regulars', regular]]
  for (const [name, hero] of heroes) {
    if (only && name !== only) continue
    const hands = play(venue, hero)
    const games: number[] = []
    for (let i = 0; i + GAME <= hands.length; i += GAME) {
      const accuracy = accuracyOf(hands.slice(i, i + GAME))
      if (accuracy !== null) games.push(accuracy)
    }
    // Table, player, accuracy over every hand, and the lowest and highest game.
    console.log(
      [venue.id, name, accuracyOf(hands), Math.min(...games), Math.max(...games)].join('\t'),
    )
  }
}
