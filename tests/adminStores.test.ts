import test from 'ava'
import { storeWorth } from '../supabase/functions/admin-stats/stores'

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
