import { readFileSync } from 'node:fs'
import test from 'ava'
import {
  activeLoans,
  endedLoans,
  lend,
  loanDaysLeft,
  mergeLoans,
  onLoan,
  ownedNow,
} from '@/lib/loans'
import { MILESTONES, TASTERS, rewardFor } from '@/lib/dailyReward'
import { SHOP_ITEMS, shopStatus } from '@/config/shop'

test('a loan of three days covers today and the two after, and not the fourth', (t) => {
  const loans = lend({}, 'ring-gilt', '2026-12-06', 3)
  t.deepEqual(loans, { 'ring-gilt': '2026-12-08' })
  t.true(onLoan(loans, 'ring-gilt', '2026-12-06'))
  t.true(onLoan(loans, 'ring-gilt', '2026-12-08'))
  t.false(onLoan(loans, 'ring-gilt', '2026-12-09'))
  t.is(loanDaysLeft(loans, 'ring-gilt', '2026-12-06'), 3)
  t.is(loanDaysLeft(loans, 'ring-gilt', '2026-12-08'), 1)
  t.is(loanDaysLeft(loans, 'ring-gilt', '2026-12-09'), 0)
  t.is(loanDaysLeft(loans, 'nothing', '2026-12-06'), 0)
})

test('lending again never shortens a loan already running', (t) => {
  const long = lend({}, 'ring-gilt', '2026-12-06', 5)
  t.deepEqual(lend(long, 'ring-gilt', '2026-12-07', 2), long)
  t.deepEqual(lend(long, 'ring-gilt', '2026-12-09', 3), { 'ring-gilt': '2026-12-11' })
})

test('what is on loan counts as owned while it runs, and not after', (t) => {
  const loans = lend({}, 'ring-gilt', '2026-12-06', 3)
  t.deepEqual(ownedNow(['ocean'], loans, '2026-12-07').sort(), ['ocean', 'ring-gilt'])
  t.deepEqual(ownedNow(['ocean'], loans, '2026-12-09'), ['ocean'])
  t.deepEqual(activeLoans(loans, '2026-12-07'), ['ring-gilt'])
  t.deepEqual(endedLoans(loans, '2026-12-09'), ['ring-gilt'])
  t.deepEqual(ownedNow(['ocean'], undefined, '2026-12-07'), ['ocean'])
})

test('two devices: each item keeps the later end', (t) => {
  t.deepEqual(
    mergeLoans({ a: '2026-12-08', b: '2026-12-10' }, { a: '2026-12-09', c: '2026-12-07' }),
    { a: '2026-12-09', b: '2026-12-10', c: '2026-12-07' },
  )
  t.deepEqual(mergeLoans(undefined, undefined), {})
})

test('every taster lends something that comes with the membership, on its day', (t) => {
  for (const taster of TASTERS) {
    const item = SHOP_ITEMS.find((i) => i.id === taster.itemId)
    t.truthy(item, `${taster.itemId} is not a shop item`)
    t.true(item?.membersOnly === true && item.price === 0, `${taster.itemId} is not included`)
    const unlock = rewardFor(taster.day, 100, false).unlock
    t.is(unlock?.loanDays, taster.days)
    t.is(unlock?.item?.id, taster.itemId)
    // A taster's id is never the item's own: it is lent, and never goes into `owned`.
    t.not(unlock?.id, taster.itemId)
  }
  t.is(MILESTONES.filter((m) => m.loanDays).length, TASTERS.length)
})

test('a lent members item is usable in the shop for a non-member while the loan runs', (t) => {
  const item = SHOP_ITEMS.find((i) => i.id === 'ring-gilt')!
  const ctx = (owned: string[]) => ({
    owned: new Set(owned),
    member: false,
    wonVenues: new Set<string>(),
    roll: 0,
  })
  const loans = lend({}, 'ring-gilt', '2026-12-06', 3)
  t.is(shopStatus(item, ctx(ownedNow([], loans, '2026-12-07'))), 'usable')
  t.is(shopStatus(item, ctx(ownedNow([], loans, '2026-12-09'))), 'members')
})

test('an ended taster waits for the membership before coming off', (t) => {
  // `member` is false until the row comes back. Ending loans against that
  // placeholder took a members' item off a member who was wearing it.
  const source = readFileSync(new URL('../src/components/AppBoot.tsx', import.meta.url), 'utf-8')
  const effect = source.slice(source.indexOf('const checked = useMembership'))
  const guard = effect.indexOf('if (!checked) return')
  t.true(guard >= 0, 'the loan effect returns until the membership is checked')
  t.true(guard < effect.indexOf('endLoans('), 'the guard comes before endLoans')
  t.regex(effect, /\}, \[checked, member\]\)/)
})
