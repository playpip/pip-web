import test from 'ava'
import { type DeepCoachInput, deepRead } from '@/lib/deepCoach'
import {
  FOCUS_MIN_SAMPLE,
  focusLeak,
  focusProgress,
  isFocusRecord,
  mergeFocus,
  pickFocus,
} from '@/lib/report/focus'
import { emptySeatStats } from '@/lib/reads'
import { migrateProfile } from '@/store/profile'

// One thing to work on, and whether it is getting better (docs/review.md →
// "One thing first").
//
// What has to hold: the focus is the report's own finding; it stays put while
// that finding is in the report; progress is counted only over play since it
// was set, and waits for a sample; and it is never called better when the
// number moved the wrong way.

const TODAY = '2026-12-21'
const LATER = '2026-12-28'

const input = (hands: number, vpipHands: number): DeepCoachInput => ({
  tendencies: { ...emptySeatStats(), handsDealt: hands, vpipHands },
  stats: {
    handsPlayed: 0,
    handsWon: 0,
    biggestPot: 0,
    showdownsWon: 0,
    tournamentsEntered: 0,
    tournamentsWon: 0,
  },
  venueRecords: {},
  rollHistory: [],
})

// 300 of 400 hands played: "You play too many hands".
const loose = deepRead(input(400, 300))

test('the focus is the report’s top finding that can be counted', (t) => {
  const focus = pickFocus(null, loose, TODAY)
  t.deepEqual(focus, { id: 'too-loose', since: TODAY, hit: 300, of: 400 })
  t.is(focusLeak(focus, loose)?.id, 'too-loose')
})

test('it stays put while its finding is in the report, and moves on when it is gone', (t) => {
  const focus = pickFocus(null, loose, TODAY)
  t.is(pickFocus(focus, loose, LATER), focus, 'a later day reset the focus')
  // 100 of 400: inside the healthy range, so the finding is gone.
  const fixed = deepRead(input(400, 100))
  t.is(focusLeak(focus, fixed), null)
  t.is(pickFocus(focus, fixed, LATER), null)
})

test('no report, no focus', (t) => {
  t.is(pickFocus(null, deepRead(input(10, 9)), TODAY), null)
})

test('progress waits for a sample, then counts only the play since', (t) => {
  const focus = pickFocus(null, loose, TODAY)
  t.truthy(focus)
  if (!focus) return
  const leakAt = (hands: number, vpip: number) => {
    const leak = deepRead(input(hands, vpip)).leaks.find((l) => l.id === 'too-loose')
    if (!leak) throw new Error('the finding went away')
    return leak
  }
  t.deepEqual(focusProgress(focus, leakAt(410, 305)), {
    state: 'early',
    more: FOCUS_MIN_SAMPLE - 10,
  })
  // 40 hands since, 16 of them played: 40% since, against 75% before.
  const better = focusProgress(focus, leakAt(440, 316))
  t.deepEqual(better, { state: 'measured', before: 0.75, since: 0.4, sample: 40, better: true })
  // 40 hands since, 36 played: worse, and it says so.
  const worse = focusProgress(focus, leakAt(440, 336))
  t.is(worse?.state === 'measured' && worse.better, false)
})

test('counts that went backwards say nothing', (t) => {
  const focus = { id: 'too-loose', since: TODAY, hit: 300, of: 400 }
  const leak = deepRead(input(380, 290)).leaks.find((l) => l.id === 'too-loose')
  t.truthy(leak)
  if (leak) t.is(focusProgress(focus, leak), null)
})

test('a sync keeps the focus set earlier, and a malformed one is no record', (t) => {
  const early = { id: 'too-loose', since: TODAY, hit: 300, of: 400 }
  const late = { id: 'cannot-fold', since: LATER, hit: 5, of: 50 }
  t.deepEqual(mergeFocus(early, late), early)
  t.deepEqual(mergeFocus(late, early), early)
  t.deepEqual(mergeFocus(null, late), late)
  t.false(isFocusRecord({ id: 'x', since: 'soon', hit: 1, of: 2 }))
  t.is(mergeFocus({ id: 'x' }, null), null)
})

test('an older profile migrates to no focus', (t) => {
  const migrated = migrateProfile({} as never, 37) as { focus?: unknown }
  t.is(migrated.focus, null)
})

test('every finding that is a rate carries its counts', (t) => {
  for (const leak of loose.leaks) {
    if (leak.metric) t.truthy(leak.counts, `${leak.id} has a meter and no counts`)
  }
})
