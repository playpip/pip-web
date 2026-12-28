/**
 * Where the deck is kept: this device, in its own key, beside the session it
 * came from (lib/review/session). Not on the profile: thirty hands would be
 * most of what every sync sends, and the games themselves are already on the
 * account.
 */

import { dailyDateKey } from '@/lib/daily'
import type { ReviewHand } from '@/lib/review/types'
import { type MistakeCard, addMistake } from './deck'
import { mistakeIn } from './spot'

const KEY = 'pip.mistakes'

/** Is this a card this version can draw? Storage is not this file's output for ever. */
function isCard(value: unknown): value is MistakeCard {
  const card = value as MistakeCard | null
  return (
    typeof card?.id === 'string' &&
    typeof card.due === 'string' &&
    typeof card.step === 'number' &&
    typeof card.seen === 'number' &&
    typeof card.move?.eventIndex === 'number' &&
    card.record?.events?.[card.move.eventIndex]?.kind === 'action'
  )
}

export function loadMistakes(): MistakeCard[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(kept) ? kept.filter(isCard) : []
  } catch {
    return []
  }
}

export function saveMistakes(deck: readonly MistakeCard[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(deck))
  } catch {
    // A full store keeps the deck it had.
  }
}

/** Starting again is starting again. */
export function clearMistakes(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing kept, nothing to clear.
  }
}

/** A finished hand: if there is a mistake in it worth asking about, keep it. */
export function keepMistake(
  hand: ReviewHand,
  from: { startedAt: number; venueName: string },
  now = new Date(),
): void {
  const spot = mistakeIn(hand)
  if (spot) saveMistakes(addMistake(loadMistakes(), spot, from, dailyDateKey(now)))
}
