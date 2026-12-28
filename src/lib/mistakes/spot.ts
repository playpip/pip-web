/**
 * One of your own mistakes, cut down to a question.
 *
 * The review says what the better move was. This takes the same graded move
 * (lib/review/heroMove), keeps the hand only up to the moment it was your turn,
 * and asks again.
 *
 * **Nothing you could not see comes with it.** The events stop at your move,
 * the only hole cards kept are yours, and the board is the board as it stood.
 * So a spot cannot give away how the hand turned out, and it is small enough to
 * keep thirty of.
 *
 * **The answer is the review's.** `better` is the move it named, and the
 * grading is never done a second way: a changed spot (`variantOf`) goes back
 * through the same graders and is only used if they say the same thing.
 *
 * Pure: no storage and no clock.
 */

import { scoreDecisions } from '@/lib/coach'
import type { HandActionEvent, HandEvent, HandRecord } from '@/lib/handRecord'
import { type Card, RANKS, SUITS, type Suit, mulberry32 } from '@/lib/poker/cards'
import { gradeDecision, isGraded } from '@/lib/review/grade'
import { HERO_ID } from '@/lib/review/handState'
import { type BetterMove, type HeroMove, buildHeroMoves, heroMovesOf } from '@/lib/review/heroMove'
import type { ReviewHand, ReviewSession } from '@/lib/review/types'

export interface MistakeSpot {
  /** The hand up to and including your move, which is the last event. */
  record: HandRecord
  /** Your move, as the review graded it. */
  move: HeroMove
}

/** What the player can answer. The better move is always one of them. */
export type MistakeAnswer = BetterMove | 'check'

function isMistake(move: HeroMove): boolean {
  return (move.verdict === 'mistake' || move.verdict === 'blunder') && move.better !== null
}

/**
 * Can this move be asked again?
 *
 * **A fold before the flop that the pot's price says was a call is left out.**
 * docs/rating.md measured what that price misses with deep stacks: such a call
 * is right on its odds and loses over the streets that follow. The review marks
 * it with its numbers beside it; drilling it until it sticks would be teaching
 * the habit of calling too many raises, against the facing-a-raise chart.
 */
function askable(record: HandRecord, move: HeroMove): boolean {
  if (!isMistake(move) || record.mystery) return false
  const event = record.events[move.eventIndex]
  if (event?.kind !== 'action' || !event.decision) return false
  // The table as it stood has to be on the record, or there is nothing to draw.
  if (!record.start || !record.seats?.length) return false
  const preflop = event.decision.board.length === 0
  return !(move.kind === 'price' && preflop && move.better === 'call')
}

/** The hand cut at `move`, with only what the table needs to be drawn there. */
function cut(record: HandRecord, move: HeroMove): HandRecord {
  const upTo = record.events.slice(0, move.eventIndex + 1)
  // The table before your move is read off the last action before it, so that
  // one keeps its stacks and the rest do not need theirs.
  const before = upTo.findLastIndex((ev, i) => ev.kind === 'action' && i < move.eventIndex)
  const events = upTo.map((ev, i): HandEvent => {
    if (ev.kind === 'board') return ev
    const { pot, stacks, committed, decision, ...plain } = ev
    if (i === move.eventIndex) return { ...plain, decision }
    return i === before ? { ...plain, pot, stacks, committed } : plain
  })
  const mine = record.reveals.filter((r) => r.playerId === HERO_ID)
  const community = upTo.flatMap((ev) => (ev.kind === 'board' ? [ev.cards] : [])).at(-1) ?? []
  // Anybody not dealt in (knocked out earlier) is not at this table.
  const dealt = record.start?.stacks
  return {
    handNo: record.handNo,
    smallBlind: record.smallBlind,
    bigBlind: record.bigBlind,
    events,
    community,
    reveals: mine.map(({ playerId, playerName, cards }) => ({ playerId, playerName, cards })),
    seats: record.seats?.filter((s) => dealt === undefined || s.id in dealt),
    buttonId: record.buttonId,
    start: record.start,
    summary: '',
  }
}

/** The mistake in this hand worth asking about again: the one that cost most, or null. */
export function mistakeIn(hand: ReviewHand): MistakeSpot | null {
  const wrong = heroMovesOf(hand).filter((move) => askable(hand.record, move))
  if (wrong.length === 0) return null
  const move = wrong.reduce((a, b) => (b.cost > a.cost ? b : a))
  return { record: cut(hand.record, move), move }
}

/** Every mistake in a session that can be played again, one a hand, in the order they happened. */
export function sessionMistakes(session: Pick<ReviewSession, 'hands' | 'owner'>): MistakeSpot[] {
  // Somebody else's game holds somebody else's mistakes.
  if (session.owner) return []
  return session.hands.flatMap((hand) => mistakeIn(hand) ?? [])
}

/** Your move: the last event of the cut hand. */
export function moveEvent(spot: MistakeSpot): HandActionEvent {
  const event = spot.record.events[spot.move.eventIndex]
  if (event?.kind !== 'action') throw new Error('A mistake with no move in it')
  return event
}

/** Your two cards. */
export function holeOf(spot: MistakeSpot): readonly Card[] {
  return spot.record.reveals.find((r) => r.playerId === HERO_ID)?.cards ?? []
}

/** What it costs to call. 0 when nobody has bet. */
export const toCall = (spot: MistakeSpot): number => moveEvent(spot).decision?.toCall ?? 0

/**
 * The answers on offer.
 *
 * Only moves the grader can tell apart: facing a bet it prices a call against a
 * fold and says nothing about a raise, so a raise is not on the bar to be
 * marked wrong for no reason anybody could give.
 */
export function answersFor(spot: MistakeSpot): readonly MistakeAnswer[] {
  switch (spot.move.kind) {
    case 'open':
      return ['fold', 'call', 'raise']
    case 'shove':
      return ['fold', 'allin']
    case 'value':
      return ['check', 'bet']
    default:
      return ['fold', 'call']
  }
}

export const isRight = (spot: MistakeSpot, answer: MistakeAnswer): boolean =>
  answer === spot.move.better

/** Who bet or raised last before your move, for saying what you are facing. */
export function facing(
  spot: MistakeSpot,
): { name: string; type: 'bet' | 'raise'; to: number } | null {
  if (toCall(spot) === 0) return null
  const events = spot.record.events.slice(0, spot.move.eventIndex)
  const lastBoard = events.findLastIndex((ev) => ev.kind === 'board')
  const bet = events
    .slice(lastBoard + 1)
    .findLast(
      (ev): ev is HandActionEvent =>
        ev.kind === 'action' && (ev.type === 'bet' || ev.type === 'raise'),
    )
  return bet
    ? { name: bet.playerName, type: bet.type as 'bet' | 'raise', to: bet.amount ?? 0 }
    : null
}

// --- the same spot with other cards ------------------------------------------

const moved = (card: Card, by: number, suits: Record<Suit, Suit>): Card | null => {
  const rank = RANKS[RANKS.indexOf(card.rank) + by]
  return rank ? { rank, suit: suits[card.suit] } : null
}

/** Move every card the player can see by the same amount, or null when one falls off the end. */
function shifted(spot: MistakeSpot, by: number, suits: Record<Suit, Suit>): HandRecord | null {
  let fell = false
  const all = (cards: readonly Card[]): Card[] =>
    cards.map((card) => {
      const next = moved(card, by, suits)
      if (!next) fell = true
      return next ?? card
    })
  const { record } = spot
  const next: HandRecord = {
    ...record,
    community: all(record.community),
    reveals: record.reveals.map((r) => ({ ...r, cards: all(r.cards) })),
    events: record.events.map((ev) => {
      if (ev.kind === 'board') return { ...ev, cards: all(ev.cards) }
      if (!ev.decision) return ev
      return { ...ev, decision: { ...ev.decision, board: all(ev.decision.board) } }
    }),
  }
  return fell ? null : next
}

/** The review's own graders, run on a cut hand. */
function regrade(record: HandRecord, eventIndex: number): HeroMove | null {
  const scored = scoreDecisions(record, { fastShowdown: true })
  const graded = scored.filter(isGraded).map((s) => gradeDecision(s, record.bigBlind))
  return (
    buildHeroMoves(record, scored, graded, true).find((m) => m.eventIndex === eventIndex) ?? null
  )
}

/**
 * The same decision with different cards: every card you can see moves up or
 * down a rank or two, and the suits change places.
 *
 * So what comes back is the idea, not a hand you remember the answer to. It is
 * graded again, and only used when it is still a mistake with the same better
 * move, for the same kind of reason. When no shift holds, the suits alone
 * change, which changes nothing about the hand.
 */
export function variantOf(spot: MistakeSpot, seed: number): MistakeSpot {
  const rng = mulberry32(seed)
  const pick = <T>(items: readonly T[]): T[] => {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }
  const to = pick(SUITS)
  const suits = Object.fromEntries(SUITS.map((s, i) => [s, to[i]])) as Record<Suit, Suit>
  for (const by of pick([1, -1, 2, -2])) {
    const record = shifted(spot, by, suits)
    if (!record) continue
    const again = regrade(record, spot.move.eventIndex)
    if (
      again &&
      isMistake(again) &&
      again.better === spot.move.better &&
      again.kind === spot.move.kind
    ) {
      return { record, move: again }
    }
  }
  return { record: shifted(spot, 0, suits) ?? spot.record, move: spot.move }
}
