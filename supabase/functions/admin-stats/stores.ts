// What a membership bought in the App Store or Google Play is worth a month,
// from what RevenueCat says about the subscriber. No network, no database.
//
// Plain TypeScript with no Deno or npm: imports, so tests/adminStores.test.ts
// can run it under Node. index.ts does the reading.

import type { Payment, Span } from './history.ts'

/** The parts of RevenueCat's v1 subscription object this reads. */
interface StoreSubscription {
  purchase_date?: string | null
  /** When it was first bought; `purchase_date` is the latest renewal. */
  original_purchase_date?: string | null
  expires_date?: string | null
  is_sandbox?: boolean
  refunded_at?: string | null
  /** `normal`, `trial` or `intro`; RevenueCat has sent it in both cases. */
  period_type?: string | null
  /** What the customer paid, in their own currency and in whole units (9.99). */
  price?: { amount?: number | null; currency?: string | null } | null
}

export interface StoreSubscriber {
  subscriptions?: Record<string, StoreSubscription>
}

export type StoreWorth =
  | { kind: 'paid'; plan: 'monthly' | 'annual'; currency: string; monthlyMinor: number }
  /** A sandbox or TestFlight purchase: a member, and no money. */
  | { kind: 'sandbox' }
  /** Live, and RevenueCat gave no price to count: a free trial, or a refund. */
  | { kind: 'unpriced' }

const DAY = 86_400_000

/**
 * Yearly or monthly. RevenueCat names no period, so it is read from the
 * product id (`…member.yearly`) and, failing that, from how long the current
 * period runs.
 */
function months(product: string, sub: StoreSubscription): 1 | 12 {
  if (/year|annual/i.test(product)) return 12
  if (/month/i.test(product)) return 1
  const from = sub.purchase_date ? Date.parse(sub.purchase_date) : Number.NaN
  const to = sub.expires_date ? Date.parse(sub.expires_date) : Number.NaN
  return to - from > 300 * DAY ? 12 : 1
}

/**
 * One live store member's monthly worth, in the minor units Stripe counts in,
 * so the two add up. It is the price the customer pays, before the store's
 * cut, as Stripe's figure is before Stripe's fee.
 */
export function storeWorth(product: string, subscriber: StoreSubscriber): StoreWorth {
  const sub = subscriber.subscriptions?.[product]
  if (!sub) return { kind: 'unpriced' }
  if (sub.is_sandbox) return { kind: 'sandbox' }
  const amount = sub.price?.amount
  const currency = sub.price?.currency
  if (
    sub.refunded_at ||
    String(sub.period_type ?? 'normal').toLowerCase() === 'trial' ||
    typeof amount !== 'number' ||
    !(amount > 0) ||
    !currency
  ) {
    return { kind: 'unpriced' }
  }
  const every = months(product, sub)
  return {
    kind: 'paid',
    plan: every === 12 ? 'annual' : 'monthly',
    currency: currency.toLowerCase(),
    monthlyMinor: (amount * 100) / every,
  }
}

/** The same day `n` months earlier, or that month's last day if it has no such day. */
function monthsBefore(ms: number, n: number): number {
  const d = new Date(ms)
  const date = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() - n)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(date, last))
  return d.getTime()
}

/**
 * Every payment a store member has made up to `now`, in full: a year bought
 * today is the whole year's price. RevenueCat gives only the first and the latest payment, so the
 * renewals between are counted back from the latest, each at its price.
 */
export function storePayments(subscriber: StoreSubscriber, now: number): Payment[] {
  const payments: Payment[] = []
  for (const [product, sub] of Object.entries(subscriber.subscriptions ?? {})) {
    const worth = storeWorth(product, subscriber)
    const latest = Date.parse(sub.purchase_date ?? sub.original_purchase_date ?? '')
    if (worth.kind !== 'paid' || Number.isNaN(latest)) continue
    const every = worth.plan === 'annual' ? 12 : 1
    const amountMinor = Math.round(worth.monthlyMinor * every)
    // Short months pull a renewal's day back (31 October, then 30 November), so
    // the first payment may be a few days after where counting back lands.
    const first = Date.parse(sub.original_purchase_date ?? '') || latest
    for (let n = 0; ; n += every) {
      const counted = monthsBefore(latest, n)
      if (counted < first - 4 * DAY) break
      const at = Math.max(counted, first)
      if (at <= now) payments.push({ currency: worth.currency, amountMinor, at })
    }
  }
  return payments
}

/**
 * Every subscription a store member has paid for, live or over, with when it
 * ran. The price is the latest one paid: RevenueCat keeps no earlier ones.
 */
export function storeSpans(subscriber: StoreSubscriber, now: number): Span[] {
  const spans: Span[] = []
  for (const [product, sub] of Object.entries(subscriber.subscriptions ?? {})) {
    const worth = storeWorth(product, subscriber)
    const start = Date.parse(sub.original_purchase_date ?? sub.purchase_date ?? '')
    if (worth.kind !== 'paid' || Number.isNaN(start)) continue
    const expires = Date.parse(sub.expires_date ?? '')
    spans.push({
      currency: worth.currency,
      monthlyMinor: Math.round(worth.monthlyMinor),
      start,
      end: expires <= now ? expires : null,
    })
  }
  return spans
}
