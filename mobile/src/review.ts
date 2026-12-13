// The App Store's own rating sheet, the native half. The web half is
// src/lib/storeReview.ts in the web app: it decides when (after a tournament
// win, for a player who has been around a while, and rarely) and sends
// `review` over the bridge.
//
// This is Apple's sheet, not ours: App Review guideline 5.6.1 rules out a
// custom prompt, and the words on it can't be changed. iOS also has the last
// say on whether it appears at all: at most three times a year per player,
// never for someone who turned "In-App Ratings & Reviews" off in Settings, so
// a request is a suggestion and there is nothing to report back to the page.

import * as StoreReview from 'expo-store-review'

/** Ask iOS to show the rating sheet. Quietly nothing where it can't. */
export async function requestReview(): Promise<void> {
  // False in a TestFlight build, where a rating can't be sent.
  if (!(await StoreReview.isAvailableAsync())) return
  await StoreReview.requestReview()
}
