// What subscriptions were worth in each month, from when each one started and
// ended, and what was paid in each month. The Financials tab's Income column
// is the money paid (docs/admin.md).
//
// Plain TypeScript with no Deno or npm: imports, so
// tests/adminHistory.test.ts can run it under Node. index.ts does the reading.

/** One paid subscription's life, in the minor units of its currency. */
export interface Span {
  currency: string
  monthlyMinor: number
  /** Milliseconds. */
  start: number
  /** When it stopped being paid for, or null while it is live. */
  end: number | null
}

/** Minor units per currency, by `YYYY-MM`. */
export type Months = Record<string, Record<string, number>>

/** A month as a count, so that months can be stepped through and compared. */
const index = (ms: number) => {
  const d = new Date(ms)
  return d.getUTCFullYear() * 12 + d.getUTCMonth()
}
const label = (i: number) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`

/**
 * Each span counts from the month it started. The month it ended in is not
 * counted, since that is the renewal that never came: joined in October and
 * gone in December is two payments. One that ended in the month it started
 * still counts there. Months are UTC, and none after `now` is counted.
 */
export function monthlyTotals(spans: Span[], now: number): Months {
  const out: Months = {}
  for (const span of spans) {
    const first = index(span.start)
    const last =
      span.end === null ? index(now) : Math.min(index(now), Math.max(first, index(span.end) - 1))
    for (let i = first; i <= last; i++) {
      const month = label(i)
      out[month] ??= {}
      out[month][span.currency] = (out[month][span.currency] ?? 0) + span.monthlyMinor
    }
  }
  return out
}

/** One payment, in full, on the day it was made. */
export interface Payment {
  currency: string
  amountMinor: number
  /** Milliseconds. */
  at: number
}

/** The payments made from `since` on, added up by currency. */
export function paidSince(payments: Payment[], since: number): Record<string, number> {
  const out: Record<string, number> = {}
  for (const p of payments) {
    if (p.at >= since) out[p.currency] = (out[p.currency] ?? 0) + p.amountMinor
  }
  return out
}

/** The payments made in each month: a year bought in December is all December's. */
export function paidByMonth(payments: Payment[]): Months {
  const out: Months = {}
  for (const p of payments) {
    const month = label(index(p.at))
    out[month] ??= {}
    out[month][p.currency] = (out[month][p.currency] ?? 0) + p.amountMinor
  }
  return out
}

/** A Stripe balance transaction: what a payment did to our balance, after the fee. */
interface BalanceTransaction {
  net: number
  currency: string
  created: number
}

/** The parts of a payment intent `stripeNet` reads, with its charge expanded. */
export interface PaidIntent {
  latest_charge?:
    | {
        balance_transaction?: BalanceTransaction | string | null
        refunds?: { data?: { balance_transaction?: BalanceTransaction | string | null }[] } | null
      }
    | string
    | null
}

/**
 * What one Stripe payment put in our balance, in the currency it settled in and
 * after Stripe's fee, with any refund as money out in the month it was given.
 * Null when Stripe did not say, because the key may not read balances or the
 * payment has not settled.
 */
export function stripeNet(intent: PaidIntent): Payment[] | null {
  const charge = intent.latest_charge
  if (!charge || typeof charge === 'string') return null
  const moves = [charge, ...(charge.refunds?.data ?? [])].map((m) => m.balance_transaction)
  const out: Payment[] = []
  for (const move of moves) {
    if (!move || typeof move === 'string') return null
    out.push({ currency: move.currency, amountMinor: move.net, at: move.created * 1000 })
  }
  return out
}

/** The parts of a Stripe subscription that say how long it was paid for. */
interface StripeLife {
  status: string
  created: number
  start_date?: number | null
  ended_at?: number | null
  canceled_at?: number | null
  items?: { data?: { current_period_start?: number | null }[] }
}

/**
 * When a Stripe subscription was being paid for, or null if it never was. One
 * whose renewal has failed stops at the start of the period nobody has paid
 * for, as the live figure leaves it out too.
 */
export function stripeLife(s: StripeLife): { start: number; end: number | null } | null {
  const start = (s.start_date ?? s.created) * 1000
  if (s.status === 'active' || s.status === 'trialing') return { start, end: null }
  if (s.status === 'canceled') {
    const ended = s.ended_at ?? s.canceled_at
    return ended ? { start, end: ended * 1000 } : null
  }
  if (s.status === 'past_due' || s.status === 'unpaid') {
    const unpaid = s.items?.data?.[0]?.current_period_start
    return unpaid ? { start, end: unpaid * 1000 } : null
  }
  return null
}
