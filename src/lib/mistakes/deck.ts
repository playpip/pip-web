/**
 * Your mistakes, kept and brought back.
 *
 * A mistake goes in when the hand finishes and comes back after a day, then
 * three, a week, a fortnight and a month, each time you get it right. Miss it
 * and it starts again. Right after the last one, it has gone.
 *
 * **There is nothing here to be behind on.** A spot that is ready stays ready;
 * nothing counts days missed, nothing is overdue, and the deck is capped, so
 * two months away is the same thirty spots and not a pile. That is the same
 * rule the drill ratings keep (lib/drills/rating).
 *
 * **"Not sure" holds a spot where it is.** A right guess is not a lesson
 * learned, so it comes back after the same wait instead of a longer one.
 *
 * Pure: the day is handed in, as a UTC day key.
 */

import type { MistakeSpot } from './spot'

export interface MistakeCard extends MistakeSpot {
  id: string
  /** Where it was played, for saying so. */
  venueName: string
  /** Right answers in a row, which is where it is in {@link WAITS}. */
  step: number
  /** The UTC day it is ready from. */
  due: string
  /** Times it has been answered. 0: it is still your own hand, card for card. */
  seen: number
}

/** Days until a spot comes back, after each right answer in a row. */
export const WAITS = [1, 3, 7, 14, 30] as const

/** The deck keeps the mistakes that cost the most. */
export const DECK_MAX = 30

/** One sitting. */
export const SITTING = 10

/** The day `days` after this one. */
export function dayAfter(day: string, days: number): string {
  const at = new Date(`${day}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

/** What the deck would call this mistake: one hand is only ever in it once. */
export const cardId = (startedAt: number, spot: MistakeSpot): string =>
  `${startedAt}:${spot.record.handNo}`

export function addMistake(
  deck: readonly MistakeCard[],
  spot: MistakeSpot,
  from: { startedAt: number; venueName: string },
  today: string,
): MistakeCard[] {
  const id = cardId(from.startedAt, spot)
  if (deck.some((card) => card.id === id)) return [...deck]
  const next = [...deck, { ...spot, id, venueName: from.venueName, step: 0, due: today, seen: 0 }]
  if (next.length <= DECK_MAX) return next
  const least = next.reduce((a, b) => (b.move.cost < a.move.cost ? b : a))
  return next.filter((card) => card !== least)
}

/** The spots ready today, dearest first. */
export function readyCards(deck: readonly MistakeCard[], today: string): MistakeCard[] {
  return deck.filter((card) => card.due <= today).sort((a, b) => b.move.cost - a.move.cost)
}

/** When the next spot is ready, or null when one already is or there are none. */
export function nextReady(deck: readonly MistakeCard[], today: string): string | null {
  if (deck.length === 0 || deck.some((card) => card.due <= today)) return null
  return deck.reduce((a, card) => (card.due < a ? card.due : a), deck[0].due)
}

/** The deck after one of its spots has been answered. */
export function answerCard(
  deck: readonly MistakeCard[],
  id: string,
  answer: { right: boolean; unsure: boolean },
  today: string,
): MistakeCard[] {
  return deck.flatMap((card) => {
    if (card.id !== id) return [card]
    const seen = card.seen + 1
    if (!answer.right) return [{ ...card, seen, step: 0, due: dayAfter(today, WAITS[0]) }]
    const step = answer.unsure ? card.step : card.step + 1
    // Right after the longest wait: learned, and out of the deck.
    if (step > WAITS.length) return []
    return [{ ...card, seen, step, due: dayAfter(today, WAITS[Math.max(0, step - 1)]) }]
  })
}
