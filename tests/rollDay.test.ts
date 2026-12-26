// "+300 today" beside the Roll (lib/rollDay): a chip counts on the day it moved.

import test from 'ava'
import { localDayKey, openRollDay, rollToday } from '@/lib/rollDay'
import { mergeProfiles } from '@/lib/sync/merge'
import { migrateProfile, useProfile } from '@/store/profile'

const YESTERDAY = '2026-12-25'
const TODAY = '2026-12-26'

test('a slow game bought into last night is not a loss this morning', (t) => {
  // The last result was at 39,809; the buy-in came after it, the same evening.
  const day = openRollDay({ date: YESTERDAY, start: 36_782 }, 39_809, YESTERDAY)
  t.is(rollToday(day, 34_809, YESTERDAY), 34_809 - 36_782)
  t.is(rollToday(day, 34_809, TODAY), 0)
  // Then the daily reward is claimed: that is today's, and all of today's.
  t.is(rollToday(openRollDay(day, 34_809, TODAY), 40_059, TODAY), 5_250)
})

test('nothing moved yet is no change', (t) => {
  t.is(rollToday(null, 200, TODAY), 0)
  t.is(rollToday(undefined, 200, TODAY), 0)
})

test('the day is the local one', (t) => {
  t.is(localDayKey(new Date(2026, 0, 5, 0, 1)), '2026-01-05')
  t.is(localDayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
})

test.serial('every action that moves the Roll is counted from the same start', (t) => {
  const initial = useProfile.getState()
  t.teardown(() => useProfile.setState(initial, true))
  useProfile.setState({
    roll: 10_000,
    owned: [],
    dailyReward: null,
    escrow: { deviceId: 'elsewhere', chips: 50, venueId: 'pub' },
    rollDay: { date: '2000-01-01', start: 1 },
  })
  const p = useProfile.getState()
  const start = () => useProfile.getState().rollDay?.start

  p.adjustRoll(0)
  t.is(start(), 1, 'no movement opens no day')

  const moves = [
    () => p.adjustRoll(-2_000),
    () => p.buyItem('back-penny', 500),
    () => p.claimDailyReward(TODAY, false),
    () => p.reclaimEscrow('here'),
    () => p.setRoll(3_000),
  ]
  for (const move of moves) {
    // Each one first of the day, so none can lean on another having opened it.
    const before = useProfile.getState().roll
    useProfile.setState({ rollDay: null })
    move()
    t.not(useProfile.getState().roll, before)
    t.is(start(), before)
  }
  p.adjustRoll(-100)
  t.not(start(), 3_000, 'a later move keeps the start')
})

test('migrated in empty, and it follows the Roll between devices', (t) => {
  t.is(migrateProfile({ roll: 500 }, 43).rollDay, null)
  const base = useProfile.getState()
  const local = { ...base, roll: 900, rollDay: null }
  const remote = { ...base, roll: 4_200, rollDay: { date: TODAY, start: 4_000 } }
  t.is(mergeProfiles(local, remote, 'local').rollDay, null)
  t.deepEqual(mergeProfiles(local, remote, 'remote').rollDay, remote.rollDay)
})
