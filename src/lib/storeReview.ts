// Asking for an App Store rating, the web half. The native half is
// mobile/src/review.ts: it shows Apple's own rating sheet when this sends
// `review` over the bridge.
//
// The sheet is Apple's, with Apple's words ("Enjoying Pip?" and five stars).
// App Review guideline 5.6.1 rules out a prompt of our own, and asking for
// five stars in particular reads as rating manipulation. So all Pip decides is
// when to ask, and the answer is rarely: after a tournament win, for a player
// who has been around a while, and not again for months. iOS has the last say
// (three times a year at most, never for someone who turned the requests off),
// so a request may show nothing.
//
// The rules are pure so they can be tested (tests/storeReview.test.ts).

import { appSupports, postToApp } from './nativeApp'

const DAY = 24 * 60 * 60 * 1000

/** Enough hands that the player knows what they think of Pip. */
export const REVIEW_MIN_HANDS = 100
/** Not the first win: that one belongs to the player. */
export const REVIEW_MIN_WINS = 2
/** Days since their first finished game, so it is somebody who came back. */
export const REVIEW_MIN_DAYS = 3
/** Days between asks on one device. iOS allows three a year; this stays under it. */
export const REVIEW_GAP_DAYS = 120
/** The win card and its sound land first, then the sheet. */
export const REVIEW_DELAY_MS = 2500

export interface ReviewFacts {
  handsPlayed: number
  tournamentsWon: number
  /** When their first game finished (the first point on the Roll graph). */
  firstPlayedAt: number | null
  /** When this device last asked, or null if it never has. */
  lastAskedAt: number | null
  now: number
}

/** Whether a win, just now, is a moment to ask. */
export function reviewDue(facts: ReviewFacts): boolean {
  const { handsPlayed, tournamentsWon, firstPlayedAt, lastAskedAt, now } = facts
  if (handsPlayed < REVIEW_MIN_HANDS || tournamentsWon < REVIEW_MIN_WINS) return false
  if (firstPlayedAt === null || now - firstPlayedAt < REVIEW_MIN_DAYS * DAY) return false
  // A stored time in the future is a clock that moved; it counts as just asked.
  if (lastAskedAt !== null && now - lastAskedAt < REVIEW_GAP_DAYS * DAY) return false
  return true
}

const ASKED_KEY = 'pip.review.askedAt'

// Per device, not on the profile: the sheet and Apple's own limit belong to
// the install, and a synced time would stop a second phone ever asking.
function lastAskedAt(): number | null {
  try {
    const at = Number(localStorage.getItem(ASKED_KEY))
    return Number.isFinite(at) && at > 0 ? at : null
  } catch {
    return null
  }
}

let timer: ReturnType<typeof setTimeout> | null = null

/**
 * Called when the player wins a tournament. Asks the app for the rating sheet
 * if this is the moment for it, a beat later and only if `stillThere` says the
 * win card is still up, so the sheet never lands on a new game.
 *
 * Does nothing in a browser, on Android, and in an app build from before the
 * sheet (`appSupports`).
 */
export function askForReviewAfterWin(
  player: Pick<ReviewFacts, 'handsPlayed' | 'tournamentsWon' | 'firstPlayedAt'>,
  stillThere: () => boolean,
): void {
  if (!appSupports('review')) return
  if (!reviewDue({ ...player, lastAskedAt: lastAskedAt(), now: Date.now() })) return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    if (!stillThere()) return
    try {
      localStorage.setItem(ASKED_KEY, String(Date.now()))
    } catch {
      // Storage that can't be written would ask after every win. Don't ask.
      return
    }
    postToApp({ type: 'review' })
  }, REVIEW_DELAY_MS)
}
