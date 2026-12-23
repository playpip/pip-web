import test from 'ava'
import { BANDS } from '@/lib/deepCoach'
import { emptySeatStats } from '@/lib/reads'
import { STRONG, STRONG_MIN_HANDS, strongRows, strongSummary } from '@/lib/report/strongPlayer'

const stats = (over: Partial<ReturnType<typeof emptySeatStats>>) => ({
  ...emptySeatStats(),
  handsDealt: 400,
  preHands: 400,
  ...over,
})

test('too many hands, almost no raises', (t) => {
  const rows = strongRows(stats({ vpipHands: 252, preRaiseHands: 8, raises: 100, calls: 330 }))
  t.deepEqual(
    rows.map((r) => [r.id, r.close]),
    [
      ['played', false],
      ['raised', false],
      ['betting', false],
    ],
  )
  t.regex(rows[0].fix ?? '', /^Fold more/)
  t.regex(rows[1].fix ?? '', /raise/)
  t.regex(strongSummary(rows), /plays differently/)
})

test("Pip's hardest tables come out as strong players, with nothing to fix", (t) => {
  // Measured 2026-12-23, over whole tournaments: Vegas, and the Main Event at six seats and three.
  for (const [played, raised, betting] of [
    [0.27, 0.18, 0.67],
    [0.27, 0.19, 0.67],
    [0.3, 0.21, 0.68],
  ]) {
    const rows = strongRows(
      stats({
        vpipHands: 400 * played,
        preRaiseHands: 400 * raised,
        raises: 1000 * betting,
        calls: 1000 * (1 - betting),
      }),
    )
    t.true(rows.every((r) => r.close && r.fix === null))
    t.is(strongSummary(rows), 'You play like a strong player here.')
  }
  // They fold to 58% to 67% of bets, which the report must not call too often.
  t.true(BANDS.foldToBet.band[1] > 0.67)
})

test('a number with too little behind it says how many more, and is not counted', (t) => {
  const rows = strongRows(
    stats({ vpipHands: 120, preHands: 10, preRaiseHands: 0, raises: 60, calls: 40 }),
  )
  t.is(rows[1].metric, null)
  t.is(rows[1].waiting, `After ${STRONG_MIN_HANDS - 10} more hands`)
  t.is(strongSummary(rows), 'You play like a strong player here.')
  t.is(strongSummary(strongRows(emptySeatStats())), 'Not enough hands to compare yet.')
})

test('the comparison never disagrees with the report: a strong number is never a finding', (t) => {
  t.true(STRONG.played[0] >= BANDS.vpip.band[0] && STRONG.played[1] <= BANDS.vpip.band[1])
  t.true(STRONG.betting[0] >= BANDS.aggression.band[0])
  t.true(STRONG.betting[1] <= BANDS.aggression.band[1])
})
