'use client'

// Where a finished hand meets the Pip Rating (docs/rating.md). Called by the
// game store with the hand's graded calls and folds; the store never learns
// who is signed in or whether the rating is on screen.

import { dailyDateKey } from '@/lib/daily'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { adoptServer, ratingEnabled, type RatedDecision } from './local'
import { enqueue, readQueue } from './queue'
import { submitRating } from './remote'

/** How long after a hand to send, so a session goes up in a few requests, not one per hand. */
const SEND_AFTER_MS = 20_000
let timer: ReturnType<typeof setTimeout> | null = null

/**
 * One finished hand's rated decisions in (`ratedDecisionsOf`): the device's
 * rating moves and the hand is queued. A guest's queue waits on the device
 * until they sign in; without it, the server would start them again from one
 * hand and the device would adopt that.
 */
export function rateHand(decisions: readonly RatedDecision[]): void {
  if (decisions.length === 0) return
  useProfile.getState().recordRatedDecisions([...decisions], dailyDateKey())
  if (!ratingEnabled()) return
  enqueue({ at: Date.now(), decisions: [...decisions] })
  if (useSync.getState().status !== 'signed-in') return
  if (!timer) timer = setTimeout(() => void sendRating(), SEND_AFTER_MS)
}

/** How long after a room hand finishes to ask: enough for the room server's write to land. */
const READ_AFTER_MS = 3_000
let quickTimer: ReturnType<typeof setTimeout> | null = null

/**
 * A multiplayer hand was rated by the room server into the inbox
 * `submit-rating` counts, so ask for the number. `quick` when a hand has just
 * finished in front of the player, or they have just opened a table that may
 * have finished hands without them (a slow game): the move should land at the
 * table, with the result. Otherwise a little later, one request for a run of
 * hands as with the solo queue, which also catches a write the quick read
 * was too early for.
 */
export function readRatingSoon(quick = false): void {
  if (!ratingEnabled() || useSync.getState().status !== 'signed-in') return
  if (quick) {
    if (!quickTimer) {
      quickTimer = setTimeout(() => {
        quickTimer = null
        void sendRating()
      }, READ_AFTER_MS)
    }
    return
  }
  if (!timer) timer = setTimeout(() => void sendRating(), SEND_AFTER_MS)
}

/** Send what is queued (or read the row back) and show the server's number. */
export async function sendRating(): Promise<void> {
  timer = null
  if (!ratingEnabled()) return
  const { name, avatar, rating } = useProfile.getState()
  const server = await submitRating({ name, avatar, hidden: rating.hidden })
  if (!server || server.core == null) return
  const now = useProfile.getState()
  const waiting = readQueue()
  now.setRating(adoptServer(now.rating, server, dailyDateKey(), waiting))
  // More than one submission's worth was queued (a guest's backlog): keep going.
  if (waiting.length > 0 && !timer) timer = setTimeout(() => void sendRating(), SEND_AFTER_MS)
}
