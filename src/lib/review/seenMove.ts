/**
 * Anybody's move, graded on what they could see when they made it.
 *
 * Will, 2026-12-22: a "Mistake" has to mean the same thing whoever it is on.
 * Your own moves were graded on your view of the hand and everybody else's
 * with every card face up, so a sensible call read as a mistake because you
 * happened to be holding better.
 *
 * The record keeps a snapshot of the player's own view only (`HeroDecision`).
 * For anybody else the hand is **dealt again through the engine**, from the
 * stacks, cards and moves on the record, and `heroDecision` takes the same
 * snapshot from their seat. So nothing here does pot arithmetic of its own, it
 * works on hands kept before this existed, and nothing more is stored. After
 * each move the chips are checked against the ones recorded: a hand that does
 * not come out the same gets no grade rather than a wrong one.
 *
 * From there it is exactly the player's own path (`scoreDecisions`,
 * `buildHeroMoves`), so the same spot earns the same rating from either seat.
 *
 * Worked out for the step being looked at, not stored: one or two estimates,
 * with the fast showdown so an arrow key does not wait on them.
 */

import { heroDecision, scoreDecisions } from '@/lib/coach'
import type { HandRecord } from '@/lib/handRecord'
import { type Card, cardToString, shuffledDeck } from '@/lib/poker/cards'
import {
  type Action,
  applyAction,
  type HandState,
  legalActions,
  potSize,
  startHand,
} from '@/lib/poker/engine'
import { gradeDecision, isGraded } from './grade'
import { buildHeroMoves, type HeroMove } from './heroMove'

function cardsOf(record: HandRecord, id: string): readonly Card[] {
  return (
    record.hole?.find((h) => h.playerId === id)?.cards ??
    record.reveals.find((r) => r.playerId === id)?.cards ??
    []
  )
}

/** Every seat's number in `map` is the one the engine arrived at. */
function agrees(
  state: HandState,
  map: Record<string, number>,
  of: 'stack' | 'committedThisStreet',
) {
  return state.players.every((p) => map[p.id] === undefined || map[p.id] === p[of])
}

/**
 * The hand as it stood when `eventIndex` was about to be played, or null when
 * it cannot be dealt again faithfully. Cards nobody saw are stand-ins, so only
 * read cards off this for a player whose cards are on the record.
 */
export function stateBefore(record: HandRecord, eventIndex: number): HandState | null {
  const { start, seats } = record
  if (!start || !seats?.length || record.mystery) return null
  // Only the seats dealt in, in seat order: a busted seat has no chips anywhere.
  const dealt = seats
    .map((s) => ({
      id: s.id,
      name: s.name,
      stack: (start.stacks[s.id] ?? 0) + (start.committed[s.id] ?? 0),
    }))
    .filter((s) => s.stack > 0)
  const buttonIndex = dealt.findIndex((s) => s.id === record.buttonId)
  if (dealt.length < 2 || buttonIndex < 0) return null

  // The deck, stacked: hole cards round by round, then the board that came.
  const holes = dealt.map((s) => cardsOf(record, s.id))
  if (holes.some((h) => h.length > 2)) return null
  const known = new Set([...holes.flat(), ...record.community].map(cardToString))
  const spare = shuffledDeck(() => 0).filter((c) => !known.has(cardToString(c)))
  const draws: Card[] = []
  for (let round = 0; round < 2; round++) {
    for (const hole of holes) draws.push(hole[round] ?? spare.pop()!)
  }
  draws.push(...record.community)

  try {
    let state = startHand({
      seats: dealt,
      buttonIndex,
      smallBlind: record.smallBlind,
      bigBlind: record.bigBlind,
      // Drawn from the end. A hand that ended early never reaches the spares.
      deck: [...spare, ...draws.reverse()],
    })
    if (!agrees(state, start.stacks, 'stack')) return null
    for (let i = 0; i < eventIndex; i++) {
      const ev = record.events[i]
      if (ev?.kind !== 'action') continue
      if (ev.type === 'draw' || state.players[state.toActIndex]?.id !== ev.playerId) return null
      const action: Action =
        ev.type === 'bet' || ev.type === 'raise'
          ? { type: ev.type, amount: ev.amount ?? 0 }
          : { type: ev.type }
      state = applyAction(state, action)
      if (ev.pot !== undefined && ev.pot !== potSize(state)) return null
      if (ev.stacks && !agrees(state, ev.stacks, 'stack')) return null
      if (ev.committed && !agrees(state, ev.committed, 'committedThisStreet')) return null
    }
    const event = record.events[eventIndex]
    if (event?.kind !== 'action') return null
    return state.players[state.toActIndex]?.id === event.playerId ? state : null
  } catch {
    return null
  }
}

/**
 * - a `HeroMove`: graded, as the player's own moves are.
 * - `'open'`: nothing to grade, such as a check with an ordinary hand.
 * - `null`: nobody can say, because the hand cannot be dealt again or this
 *   player's cards were never seen.
 */
export type SeenMove = HeroMove | 'open' | null

const kept = new WeakMap<HandRecord, Map<number, SeenMove>>()

/** The move at `eventIndex`, whoever made it, on what they could see. */
export function seenMoveAt(record: HandRecord, eventIndex: number): SeenMove {
  let moves = kept.get(record)
  if (!moves) {
    moves = new Map()
    kept.set(record, moves)
  }
  const hit = moves.get(eventIndex)
  if (hit !== undefined) return hit
  const move = work(record, eventIndex)
  moves.set(eventIndex, move)
  return move
}

function work(record: HandRecord, eventIndex: number): SeenMove {
  const event = record.events[eventIndex]
  if (event?.kind !== 'action') return null
  const cards = cardsOf(record, event.playerId)
  if (cards.length !== 2) return null
  const state = stateBefore(record, eventIndex)
  if (!state) return null
  const decision = heroDecision(state, event.playerId, legalActions(state)?.callAmount ?? 0)
  if (!decision) return null

  // The same hand from this seat, holding this one decision and only this
  // player's cards: the graders cannot reach for anybody else's.
  const view: HandRecord = {
    ...record,
    hole: undefined,
    reveals: [{ playerId: event.playerId, playerName: event.playerName, cards: [...cards] }],
    events: record.events.map((ev, i) =>
      ev.kind === 'action' ? { ...ev, decision: i === eventIndex ? decision : undefined } : ev,
    ),
  }
  const scored = scoreDecisions(view, { fastShowdown: true })
  const graded = scored.filter(isGraded).map((s) => gradeDecision(s, record.bigBlind))
  return buildHeroMoves(view, scored, graded, true)[0] ?? 'open'
}
