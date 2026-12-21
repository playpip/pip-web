import test from 'ava'
import {
  FREE_REVIEW_COPY,
  freeReviewState,
  isFreeReviewRecord,
  mergeFreeReview,
  spendFreeReview,
} from '@/lib/membership/freeReview'
import { migrateProfile, PERSIST_VERSION } from '@/store/profile'

// One full review a day, free (docs/membership.md → "One free review a day").
//
// What has to hold: it is spent once a UTC day, the session it was spent on
// reopens that day, another session that day does not, it comes back the next
// day, and a second device cannot hand one back.

const TODAY = '2026-12-21'
const TOMORROW = '2026-12-22'

test('unspent, any session is ready', (t) => {
  t.is(freeReviewState(null, TODAY, 1), 'ready')
  t.is(freeReviewState(undefined, TODAY, 1), 'ready')
})

test('spent on a session, that session stays open today and another is used', (t) => {
  const record = spendFreeReview(null, TODAY, 100)
  t.deepEqual(record, { date: TODAY, session: 100 })
  t.is(freeReviewState(record, TODAY, 100), 'open')
  t.is(freeReviewState(record, TODAY, 200), 'used')
  t.is(spendFreeReview(record, TODAY, 100), record, 'reopening is not a second one')
  t.is(spendFreeReview(record, TODAY, 200), null)
})

test('it comes back the next day, for any session', (t) => {
  const record = spendFreeReview(null, TODAY, 100)
  t.is(freeReviewState(record, TOMORROW, 100), 'ready')
  t.deepEqual(spendFreeReview(record, TOMORROW, 200), { date: TOMORROW, session: 200 })
})

test('a sync keeps a spent one spent: the later day wins, the same day keeps what is there', (t) => {
  const today = { date: TODAY, session: 100 }
  const other = { date: TODAY, session: 200 }
  const tomorrow = { date: TOMORROW, session: 300 }
  t.deepEqual(mergeFreeReview(today, null), today)
  t.deepEqual(mergeFreeReview(null, today), today)
  t.deepEqual(mergeFreeReview(today, other), today)
  t.deepEqual(mergeFreeReview(today, tomorrow), tomorrow)
  t.deepEqual(mergeFreeReview(tomorrow, today), tomorrow)
  t.is(mergeFreeReview({ date: 'yesterday', session: 1 }, null), null)
})

test('a malformed record is no record', (t) => {
  t.false(isFreeReviewRecord(null))
  t.false(isFreeReviewRecord({ date: TODAY }))
  t.false(isFreeReviewRecord({ date: '21/12/2026', session: 1 }))
  t.false(isFreeReviewRecord({ date: TODAY, session: Number.NaN }))
  t.true(isFreeReviewRecord({ date: TODAY, session: 1 }))
})

test('an older profile migrates to never spent', (t) => {
  t.true(PERSIST_VERSION >= 38)
  const migrated = migrateProfile({}, 37) as { freeReview?: unknown }
  t.is(migrated.freeReview, null)
})

test('the copy says a day, and never a trial', (t) => {
  for (const line of Object.values(FREE_REVIEW_COPY)) t.notRegex(line, /trial/i)
  t.regex(FREE_REVIEW_COPY.line, /a day/)
})
