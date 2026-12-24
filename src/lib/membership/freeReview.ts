// One full review a day, free (Will, 2026-12-21).
//
// **Why it exists.** The session review was the membership's from the day it
// shipped, and a player who was not a member finished a game with no review
// button and nothing to say how they had played. Nobody can want a thing they
// have never seen. So the review's summary (how the session went, the count of
// each rating, the hands worth opening) is free for every session, and going
// through a session move by move is free once a UTC day. The free member table
// (`taste.ts`) is the same shape: a whole thing a day, never a slice of one.
//
// **It is spent by a tap**, on Start review or one of the picked hands, never
// by a page view. The record is the day and the session it was spent on, so
// going back into the same session that day is not a second one. A different
// session that day shows its summary and a line about the membership.
//
// Pure and storage-free, like `taste.ts`. The record lives on the persisted
// profile (`freeReview`) and is merged on sync so a spent one stays spent.

/** Today's free review, once spent: the UTC day, and which session it opened. */
export interface FreeReviewRecord {
  /** UTC day key, e.g. "2026-12-21" (`dailyDateKey`). */
  date: string
  /** The session's `startedAt`, so the same session reopens that day. */
  session: number
}

/**
 * Where a player without the membership stands on this session today.
 *
 * - `ready`: today's free review is unspent.
 * - `open`: it was spent on this session, so it is still theirs to go through.
 * - `used`: it was spent on another session today.
 */
export type FreeReviewState = 'ready' | 'open' | 'used'

export function freeReviewState(
  record: FreeReviewRecord | null | undefined,
  today: string,
  session: number,
): FreeReviewState {
  if (!record || record.date !== today) return 'ready'
  return record.session === session ? 'open' : 'used'
}

/**
 * Spend today's free review on this session. Returns the record to store, the
 * same record if it is already open on this session, or `null` if today's was
 * spent on another.
 */
export function spendFreeReview(
  record: FreeReviewRecord | null | undefined,
  today: string,
  session: number,
): FreeReviewRecord | null {
  const state = freeReviewState(record, today, session)
  if (state === 'open') return record ?? null
  if (state === 'ready') return { date: today, session }
  return null
}

/**
 * Two devices' records, merged for sync.
 *
 * The later day wins, and on the same day the record already there wins, so a
 * spent review stays spent: signing in on a second device is not a way to get
 * another. A malformed record on either side is read as no record.
 */
export function mergeFreeReview(left: unknown, right: unknown): FreeReviewRecord | null {
  const a = isFreeReviewRecord(left) ? left : null
  const b = isFreeReviewRecord(right) ? right : null
  if (!a) return b
  if (!b) return a
  if (a.date !== b.date) return a.date > b.date ? a : b
  return a
}

/** Is this a well-formed record? A synced row is not this store's output. */
export function isFreeReviewRecord(value: unknown): value is FreeReviewRecord {
  if (!value || typeof value !== 'object') return false
  const r = value as Record<string, unknown>
  return (
    typeof r.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    typeof r.session === 'number' &&
    Number.isFinite(r.session)
  )
}

/** What the free review is called everywhere it is offered. One place so they agree. */
export const FREE_REVIEW_COPY = {
  /** The membership page and the comparison: what a free player gets. */
  line: 'One full game review a day, and the summary of every game',
  /** The comparison's free column. */
  short: 'One a day',
  /** Under Start review, while today's is unspent. */
  note: 'One full review a day is free. This is today’s.',
  /** Above the list of games, while today's is unspent. */
  list: 'Every summary is free, and one full review a day.',
  /** In place of Start review, once today's went on another game. */
  used: 'You’ve had today’s free review. Members review every game.',
  /** The button under that line. */
  action: 'See the membership',
  /** When the free one comes back. */
  back: 'Your next free review is tomorrow.',
} as const
