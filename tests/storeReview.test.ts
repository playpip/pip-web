import test from 'ava'
import {
  REVIEW_GAP_DAYS,
  REVIEW_MIN_DAYS,
  REVIEW_MIN_HANDS,
  REVIEW_MIN_WINS,
  type ReviewFacts,
  reviewDue,
} from '@/lib/storeReview'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 13)

/** A regular who has never been asked. */
const regular = (over: Partial<ReviewFacts> = {}): ReviewFacts => ({
  handsPlayed: REVIEW_MIN_HANDS,
  tournamentsWon: REVIEW_MIN_WINS,
  firstPlayedAt: NOW - REVIEW_MIN_DAYS * DAY,
  lastAskedAt: null,
  now: NOW,
  ...over,
})

test('a regular who just won is asked', (t) => {
  t.true(reviewDue(regular()))
})

test('a first win is never the moment', (t) => {
  t.false(reviewDue(regular({ tournamentsWon: 1, handsPlayed: 5000 })))
})

test('a player with few hands is not asked', (t) => {
  t.false(reviewDue(regular({ handsPlayed: REVIEW_MIN_HANDS - 1 })))
})

test('a player in their first days is not asked, however much they played', (t) => {
  t.false(reviewDue(regular({ firstPlayedAt: NOW - REVIEW_MIN_DAYS * DAY + 1, handsPlayed: 5000 })))
  t.false(reviewDue(regular({ firstPlayedAt: null })))
})

test('once asked, not again until the gap has passed', (t) => {
  t.false(reviewDue(regular({ lastAskedAt: NOW - DAY })))
  t.false(reviewDue(regular({ lastAskedAt: NOW - REVIEW_GAP_DAYS * DAY + 1 })))
  t.true(reviewDue(regular({ lastAskedAt: NOW - REVIEW_GAP_DAYS * DAY })))
})

test('a last ask dated in the future counts as just asked', (t) => {
  t.false(reviewDue(regular({ lastAskedAt: NOW + 30 * DAY })))
})

test('the gap keeps Pip under the three asks a year that iOS allows', (t) => {
  t.true(REVIEW_GAP_DAYS * 3 >= 360)
})
