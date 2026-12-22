// The scripted players the rating's measurements seat (docs/rating.md), and one
// action as the hand record keeps it. Shared by `pnpm rating-calibrate` and
// `pnpm replay-grade`, so both measure the same players.

import { heroDecision } from '@/lib/coach'
import type { TableMemory } from '@/lib/poker/ai/memory'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import type { Rng } from '@/lib/poker/cards'
import { type Action, type HandState, legalActions } from '@/lib/poker/engine'
import type { HandEvent } from '@/store/game'

export type Hero = (state: HandState, rng: Rng, memory: TableMemory) => Action

const proxy =
  (profile: AiProfile): Hero =>
  (state, rng) =>
    decideAction(state, profile, rng)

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
export const SCRIPTED_HEROES: Record<string, Hero> = {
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

/** The action about to be taken, as the store records it, with the hero's read when it is theirs. */
export function handEvent(state: HandState, action: Action, heroId: string): HandEvent {
  const actor = state.players[state.toActIndex]
  const callAmount = legalActions(state)?.callAmount
  return {
    kind: 'action',
    playerId: actor.id,
    playerName: actor.name,
    type: action.type,
    amount:
      action.type === 'call'
        ? callAmount
        : action.type === 'bet' || action.type === 'raise'
          ? action.amount
          : undefined,
    decision: actor.id === heroId ? heroDecision(state, heroId, callAmount ?? 0) : undefined,
  }
}
