import test from 'ava'
import {
  monthlyTotals,
  paidByMonth,
  type Span,
  stripeLife,
  stripeNet,
} from '../supabase/functions/admin-stats/history'
import { storeSpans } from '../supabase/functions/admin-stats/stores'

const at = (iso: string) => Date.parse(iso)
const secs = (iso: string) => at(iso) / 1000
const NOW = at('2026-12-29T12:00:00Z')

const span = (over: Partial<Span>): Span => ({
  currency: 'gbp',
  monthlyMinor: 599,
  start: at('2026-10-15T00:00:00Z'),
  end: null,
  ...over,
})

test('a live subscription counts every month from the one it started in', (t) => {
  t.deepEqual(monthlyTotals([span({})], NOW), {
    '2026-10': { gbp: 599 },
    '2026-11': { gbp: 599 },
    '2026-12': { gbp: 599 },
  })
})

test('the month a subscription ended in is not counted', (t) => {
  const months = monthlyTotals([span({ end: at('2026-12-15T00:00:00Z') })], NOW)
  t.deepEqual(Object.keys(months), ['2026-10', '2026-11'])
})

test('one that ended in the month it started counts there', (t) => {
  const months = monthlyTotals([span({ end: at('2026-10-20T00:00:00Z') })], NOW)
  t.deepEqual(months, { '2026-10': { gbp: 599 } })
})

test('subscriptions add up by currency, and cross a new year', (t) => {
  const start = at('2026-12-31T23:59:00Z')
  const spans = [span({ start }), span({ start }), span({ start, currency: 'usd' })]
  t.deepEqual(monthlyTotals(spans, at('2027-01-01T00:00:00Z')), {
    '2026-12': { gbp: 1198, usd: 599 },
    '2027-01': { gbp: 1198, usd: 599 },
  })
})

test('a Stripe subscription runs from its start to its end, if it was ever paid', (t) => {
  const created = secs('2026-10-15T00:00:00Z')
  const start = created * 1000
  const ended = secs('2026-12-15T00:00:00Z')
  t.deepEqual(stripeLife({ status: 'active', created }), { start, end: null })
  t.deepEqual(stripeLife({ status: 'canceled', created, ended_at: ended }), {
    start,
    end: ended * 1000,
  })
  t.deepEqual(
    stripeLife({
      status: 'past_due',
      created,
      items: { data: [{ current_period_start: ended }] },
    }),
    { start, end: ended * 1000 },
  )
  t.is(stripeLife({ status: 'incomplete_expired', created }), null)
})

test('a store subscription runs from its first purchase, not its latest renewal', (t) => {
  const sub = {
    original_purchase_date: '2026-10-15T00:00:00Z',
    purchase_date: '2026-12-15T00:00:00Z',
    expires_date: '2027-01-15T00:00:00Z',
    price: { amount: 5.99, currency: 'GBP' },
  }
  t.deepEqual(storeSpans({ subscriptions: { monthly: sub } }, NOW), [span({})])
  const over = { ...sub, expires_date: '2026-12-15T00:00:00Z' }
  t.deepEqual(storeSpans({ subscriptions: { monthly: over } }, NOW), [
    span({ end: at('2026-12-15T00:00:00Z') }),
  ])
  t.deepEqual(storeSpans({ subscriptions: { monthly: { ...sub, is_sandbox: true } } }, NOW), [])
})

test('a Stripe payment counts what reached the balance, and a refund comes off its own month', (t) => {
  const on = (iso: string) => Date.parse(iso) / 1000
  const charge = {
    balance_transaction: { net: 551, currency: 'gbp', created: on('2026-11-30T10:00:00Z') },
    refunds: {
      data: [
        {
          balance_transaction: { net: -599, currency: 'gbp', created: on('2026-12-02T10:00:00Z') },
        },
      ],
    },
  }
  t.deepEqual(paidByMonth(stripeNet({ latest_charge: charge }) ?? []), {
    '2026-11': { gbp: 551 },
    '2026-12': { gbp: -599 },
  })
})

test('a Stripe payment with no readable balance is unknown, not nothing', (t) => {
  t.is(stripeNet({ latest_charge: null }), null)
  t.is(stripeNet({ latest_charge: { balance_transaction: 'txn_1' } }), null)
})
