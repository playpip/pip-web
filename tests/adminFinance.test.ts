import test from 'ava'
import {
  afterStoreCut,
  byCategory,
  inMonth,
  type Line,
  ledger,
  monthsTo,
  running,
  toPence,
} from '../src/lib/admin/financeMaths'

const line = (over: Partial<Line>): Line => ({
  id: 1,
  kind: 'cost',
  name: 'Hosting',
  category: 'Hosting',
  pence: 2000,
  cadence: 'monthly',
  starts: '2026-10',
  ends: null,
  note: null,
  ...over,
})

test('a monthly line counts in full from its first month to its last', (t) => {
  const l = line({ ends: '2026-12' })
  t.is(inMonth(l, '2026-09'), 0)
  t.is(inMonth(l, '2026-10'), 2000)
  t.is(inMonth(l, '2026-12'), 2000)
  t.is(inMonth(l, '2027-01'), 0)
})

test('a line with no last month is still running', (t) => {
  t.is(inMonth(line({}), '2031-05'), 2000)
})

test('a yearly line counts a twelfth each month', (t) => {
  const l = line({ cadence: 'yearly', pence: 7900 })
  t.is(inMonth(l, '2026-11'), 7900 / 12)
  t.is(inMonth(l, '2026-09'), 0)
})

test('a one-off counts once, in its own month', (t) => {
  const l = line({ cadence: 'once', pence: 6000, starts: '2026-12' })
  t.is(inMonth(l, '2026-11'), 0)
  t.is(inMonth(l, '2026-12'), 6000)
  t.is(inMonth(l, '2027-01'), 0)
})

test('the months run oldest first and cross a new year', (t) => {
  t.deepEqual(monthsTo('2027-02', 4), ['2026-11', '2026-12', '2027-01', '2027-02'])
  t.deepEqual(monthsTo('2026-12', 1), ['2026-12'])
})

test('the ledger takes costs from income, month by month', (t) => {
  const lines = [
    line({}),
    line({ id: 2, cadence: 'once', pence: 6000, starts: '2026-12', name: 'Meta ad' }),
    line({ id: 3, kind: 'income', pence: 3500, starts: '2026-11', name: 'Memberships' }),
  ]
  t.deepEqual(ledger(lines, ['2026-10', '2026-11', '2026-12']), [
    { month: '2026-10', income: 0, costs: 2000, profit: -2000 },
    { month: '2026-11', income: 3500, costs: 2000, profit: 1500 },
    { month: '2026-12', income: 3500, costs: 8000, profit: -4500 },
  ])
})

test('subscriptions are income on top of the lines', (t) => {
  const lines = [line({}), line({ id: 2, kind: 'income', pence: 100, cadence: 'once' })]
  t.deepEqual(ledger(lines, ['2026-10', '2026-11'], { '2026-10': 599 }), [
    { month: '2026-10', income: 699, costs: 2000, profit: -1301 },
    { month: '2026-11', income: 0, costs: 2000, profit: -2000 },
  ])
})

test('running costs leave out one-offs and income', (t) => {
  const lines = [
    line({}),
    line({ id: 2, cadence: 'yearly', pence: 12000 }),
    line({ id: 3, cadence: 'once', pence: 6000, starts: '2026-12' }),
    line({ id: 4, kind: 'income', pence: 3500 }),
  ]
  t.is(running(lines, '2026-12'), 3000)
  t.is(running(lines, '2026-12', 'income'), 3500)
})

test('costs by category add up within a category, largest first', (t) => {
  const lines = [
    line({}),
    line({ id: 2, pence: 500 }),
    line({ id: 3, category: 'Ads', cadence: 'once', pence: 6000, starts: '2026-12' }),
    line({ id: 4, kind: 'income', category: 'Ads', pence: 9999 }),
  ]
  t.deepEqual(byCategory(lines, '2026-12'), [
    { name: 'Ads', n: 6000 },
    { name: 'Hosting', n: 2500 },
  ])
})

test('pounds as typed become pence, and anything else is refused', (t) => {
  t.is(toPence('12'), 1200)
  t.is(toPence('12.5'), 1250)
  t.is(toPence('£1,200.00'), 120000)
  t.is(toPence('19.99'), 1999)
  t.is(toPence('0'), null)
  t.is(toPence('-5'), null)
  t.is(toPence('1.234'), null)
  t.is(toPence('twelve'), null)
  t.is(toPence(''), null)
})

test('a sale in the app counts less the store’s 30%', (t) => {
  t.is(Math.round(afterStoreCut(4900)), 3430)
})
