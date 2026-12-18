import test from 'ava'
import {
  CHIPMAS,
  CHIPMAS_DAYS,
  CHIPMAS_EXTRA,
  CHIPMAS_GIFTS,
  type ChipmasRecord,
  chipmasDay,
  chipmasGift,
  chipmasOn,
  chipmasReach,
  chipmasReward,
  mergeChipmas,
  recordChipmas,
  withChipmas,
} from '@/lib/chipmas'
import { cosmeticUnlocked } from '@/config/cosmetics'
import { FLAIRS } from '@/config/flairs'
import { SHOP_ITEMS, listed, shopStatus } from '@/config/shop'
import { MILESTONES, rewardFor } from '@/lib/dailyReward'
import { daysBetween, emptyStreak } from '@/lib/streak'
import { mergeProfiles } from '@/lib/sync/merge'
import { migrateProfile, PERSIST_VERSION, useProfile } from '@/store/profile'

/** The day key `n` days after the first day of Chip-mas. */
function day(n: number): string {
  const d = new Date(`${CHIPMAS.start}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

test('the window is twelve days, and there are twelve rewards that never get smaller', (t) => {
  t.is(daysBetween(CHIPMAS.start, CHIPMAS.end) + 1, 12)
  t.is(CHIPMAS_DAYS, 12)
  for (let i = 1; i < CHIPMAS_EXTRA.length; i++) t.true(CHIPMAS_EXTRA[i] >= CHIPMAS_EXTRA[i - 1])
})

test('it is on for the twelve days and off either side', (t) => {
  t.false(chipmasOn(day(-1)))
  t.true(chipmasOn(day(0)))
  t.true(chipmasOn(day(11)))
  t.false(chipmasOn(day(12)))
  t.is(chipmasDay(null, day(-1)), null)
  t.is(chipmasDay(null, day(12)), null)
})

test('claiming every day walks rewards 1 to 12 and then stops', (t) => {
  let record: ChipmasRecord | null = null
  for (let i = 0; i < 12; i++) {
    t.is(chipmasDay(record, day(i)), i + 1)
    record = recordChipmas(record, day(i))
    // Today's reward is the same number once it is claimed.
    t.is(chipmasDay(record, day(i)), i + 1)
  }
  t.is(record?.claims, 12)
  t.is(recordChipmas(record, day(12)), record)
})

test('a missed day pushes you back, and costs the last reward', (t) => {
  let record = recordChipmas(null, day(0))
  // Day two missed: the third day pays reward 2.
  t.is(chipmasDay(record, day(2)), 2)
  t.is(chipmasReach(record, day(2)), 11)
  for (let i = 2; i < 12; i++) record = recordChipmas(record, day(i))
  t.is(record?.claims, 11)
  t.is(chipmasReach(null, day(0)), 12)
  t.is(chipmasReach(null, day(2)), 10)
})

test('the same day is never counted twice', (t) => {
  const once = recordChipmas(null, day(3))
  t.is(recordChipmas(once, day(3)), once)
  t.is(once?.claims, 1)
})

test('looking ahead stops at the end of the window and at the twelfth reward', (t) => {
  t.is(chipmasDay(null, day(0), 11), 12)
  t.is(chipmasDay(null, day(0), 12), null)
  // Starting late: the days run out before the rewards do.
  t.is(chipmasDay(null, day(10), 1), 2)
  t.is(chipmasDay(null, day(10), 2), null)
})

test('the extra is counted in buy-ins, doubled for members, and added to the reward', (t) => {
  t.is(chipmasReward(1, 100, false).chips, 50)
  t.is(chipmasReward(12, 100, false).chips, 300)
  t.is(chipmasReward(12, 100, true).chips, 600)
  const plain = rewardFor(1, 100, false)
  const festive = withChipmas(plain, null, day(0), 100, false)
  t.is(festive.chips, plain.chips + 50)
  t.is(festive.baseChips, plain.baseChips + 50)
  t.is(festive.chipmas?.day, 1)
  // Outside the window nothing changes.
  t.is(withChipmas(plain, null, day(12), 100, false), plain)
})

test('three rewards hand something over, and each is a real gift item', (t) => {
  t.deepEqual(Object.keys(CHIPMAS_GIFTS).map(Number), [6, 11, 12])
  for (const d of [6, 11, 12]) {
    const gift = chipmasGift(d)
    t.truthy(gift?.item)
    t.is(gift?.item?.gift, 'chipmas')
    t.is(gift?.item?.price, 0)
  }
  t.is(chipmasGift(1), null)
  // A gift is not something the streak hands over.
  t.false(MILESTONES.some((m) => m.item?.gift !== undefined))
})

test('a gift is locked and unlisted until it is given, then yours', (t) => {
  const santa = FLAIRS.find((f) => f.id === 'flair-santa')!
  const item = SHOP_ITEMS.find((i) => i.id === 'flair-santa')!
  const none = new Set<string>()
  const has = new Set(['flair-santa'])
  t.false(cosmeticUnlocked(santa, none, true))
  t.true(cosmeticUnlocked(santa, has, false))
  t.false(listed(item, none))
  t.true(listed(item, has))
  const ctx = { member: false, wonVenues: new Set<string>(), roll: 1_000_000 }
  t.is(shopStatus(item, { ...ctx, owned: has }), 'usable')
  t.not(shopStatus(item, { ...ctx, owned: none }), 'usable')
  t.not(shopStatus(item, { ...ctx, owned: none }), 'buy')
})

test('two devices: the one further along stands, and a later year replaces an old one', (t) => {
  const a = { year: CHIPMAS.year, claims: 3, last: day(2) }
  const b = { year: CHIPMAS.year, claims: 4, last: day(3) }
  t.is(mergeChipmas(a, b), b)
  t.is(mergeChipmas(b, a), b)
  t.is(mergeChipmas(null, a), a)
  t.is(mergeChipmas(a, null), a)
  t.is(mergeChipmas(null, null), null)
  const old = { year: CHIPMAS.year - 1, claims: 12, last: '2025-12-31' }
  t.is(mergeChipmas(old, a), a)
  // And last year's record counts for nothing this year.
  t.is(chipmasDay(old, day(0)), 1)
})

test('the profile carries the record: migrated in, and merged between devices', (t) => {
  t.true(PERSIST_VERSION >= 37)
  const migrated = migrateProfile({ chipmas: undefined } as never, 36) as { chipmas: unknown }
  t.is(migrated.chipmas, null)
  const base = useProfile.getState()
  const local = { ...base, chipmas: { year: CHIPMAS.year, claims: 2, last: day(1) } }
  const remote = { ...base, chipmas: { year: CHIPMAS.year, claims: 5, last: day(4) } }
  // Whichever side is chosen for the Roll, the one further along stands.
  t.is(mergeProfiles(local, remote, 'local').chipmas?.claims, 5)
  t.is(mergeProfiles(local, remote, 'remote').chipmas?.claims, 5)
})

test.serial('claiming the daily reward during Chip-mas pays the extra and gives the gift', (t) => {
  const start = useProfile.getState()
  t.teardown(() => useProfile.setState(start, true))
  useProfile.setState({
    roll: 1_000,
    owned: [],
    dailyReward: null,
    streak: emptyStreak(),
    chipmas: { year: CHIPMAS.year, claims: 5, last: day(4) },
  })
  const reward = useProfile.getState().claimDailyReward(day(5), false)
  t.is(reward?.chipmas?.day, 6)
  const after = useProfile.getState()
  t.is(after.roll, 1_000 + (reward?.chips ?? 0))
  t.true((reward?.chips ?? 0) > rewardFor(1, 100, false).chips)
  t.true(after.owned.includes('ring-candycane'))
  t.deepEqual(after.chipmas, { year: CHIPMAS.year, claims: 6, last: day(5) })
  // The daily reward's own lock is the only one: no second claim today.
  t.is(useProfile.getState().claimDailyReward(day(5), false), null)
  t.is(useProfile.getState().chipmas?.claims, 6)
})
