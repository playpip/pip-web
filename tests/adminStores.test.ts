import test from 'ava'
import { paidByMonth, paidSince } from '../supabase/functions/admin-stats/history'
import { storePayments, storeWorth } from '../supabase/functions/admin-stats/stores'

const MONTHLY = 'io.playpip.app.member.monthly'
const YEARLY = 'io.playpip.app.member.yearly'

const holding = (product: string, sub: object) => ({ subscriptions: { [product]: sub } })

test('a monthly store membership is worth its price, in minor units', (t) => {
  const worth = storeWorth(MONTHLY, holding(MONTHLY, { price: { amount: 5.99, currency: 'GBP' } }))
  t.deepEqual(worth.kind === 'paid' && { ...worth, monthlyMinor: Math.round(worth.monthlyMinor) }, {
    kind: 'paid',
    plan: 'monthly',
    currency: 'gbp',
    monthlyMinor: 599,
  })
})

test('a yearly one is worth a twelfth of its price a month', (t) => {
  const worth = storeWorth(YEARLY, holding(YEARLY, { price: { amount: 49, currency: 'GBP' } }))
  t.is(worth.kind, 'paid')
  if (worth.kind !== 'paid') return
  t.is(worth.plan, 'annual')
  t.is(Math.round(worth.monthlyMinor), 408)
})

test('a product id that names no period is read from how long the period runs', (t) => {
  const worth = storeWorth(
    'pip_member',
    holding('pip_member', {
      purchase_date: '2026-10-09T12:00:00Z',
      expires_date: '2027-10-09T12:00:00Z',
      price: { amount: 66, currency: 'USD' },
    }),
  )
  t.is(worth.kind === 'paid' && worth.plan, 'annual')
})

test('a sandbox purchase is a member and no money', (t) => {
  const sub = { is_sandbox: true, price: { amount: 5.99, currency: 'GBP' } }
  t.deepEqual(storeWorth(MONTHLY, holding(MONTHLY, sub)), { kind: 'sandbox' })
})

test('a trial, a refund and a missing price are not counted', (t) => {
  const price = { amount: 5.99, currency: 'GBP' }
  for (const sub of [
    { period_type: 'TRIAL', price },
    { refunded_at: '2026-10-10T00:00:00Z', price },
    { price: { amount: 0, currency: 'GBP' } },
    {},
  ]) {
    t.deepEqual(storeWorth(MONTHLY, holding(MONTHLY, sub)), { kind: 'unpriced' })
  }
  t.deepEqual(storeWorth(MONTHLY, { subscriptions: {} }), { kind: 'unpriced' })
})

const at = (iso: string) => Date.parse(iso)

test('a year bought in the window is paid in full', (t) => {
  const sub = {
    purchase_date: '2026-12-29T22:29:20Z',
    original_purchase_date: '2026-12-29T22:29:20Z',
    price: { amount: 49, currency: 'GBP' },
  }
  const now = at('2026-12-30T12:00:00Z')
  t.deepEqual(paidSince(storePayments(holding(YEARLY, sub), now), at('2026-12-01T00:00:00Z')), {
    gbp: 4900,
  })
  t.deepEqual(paidSince(storePayments(holding(YEARLY, sub), now), at('2026-12-30T00:00:00Z')), {})
  t.deepEqual(paidByMonth(storePayments(holding(YEARLY, sub), now)), { '2026-12': { gbp: 4900 } })
})

test('monthly renewals are each counted, across short months', (t) => {
  const sub = {
    purchase_date: '2026-12-30T09:00:00Z',
    original_purchase_date: '2026-10-31T09:00:00Z',
    price: { amount: 5.99, currency: 'GBP' },
  }
  const now = at('2026-12-30T12:00:00Z')
  t.deepEqual(paidSince(storePayments(holding(MONTHLY, sub), now), at('2026-01-01T00:00:00Z')), {
    gbp: 1797,
  })
  t.deepEqual(paidSince(storePayments(holding(MONTHLY, sub), now), at('2026-11-15T00:00:00Z')), {
    gbp: 1198,
  })
})

test('a sandbox purchase and a refund are not paid', (t) => {
  const base = { purchase_date: '2026-12-29T00:00:00Z', price: { amount: 49, currency: 'GBP' } }
  for (const extra of [{ is_sandbox: true }, { refunded_at: '2026-12-30T00:00:00Z' }]) {
    const sub = { ...base, ...extra }
    t.deepEqual(paidSince(storePayments(holding(YEARLY, sub), at('2026-12-31T00:00:00Z')), 0), {})
  }
})
