// The sums behind the admin panel's Financials tab (docs/admin.md →
// Financials). Pure: no network and no clock, so the tests can hold it to a
// month. The lines themselves are read and written in `finance.ts`.

export type Kind = 'cost' | 'income'
export type Cadence = 'monthly' | 'yearly' | 'once'

/** One cost or one piece of income, in pounds as pence. */
export interface Line {
  id: number
  kind: Kind
  name: string
  category: string
  pence: number
  cadence: Cadence
  /** The first month it counts in, as `YYYY-MM`. */
  starts: string
  /** The last month it counts in, or null while it is still running. */
  ends: string | null
  note: string | null
}

export interface Month {
  month: string
  income: number
  costs: number
  profit: number
}

/**
 * What a line counts for in one month, in pence. A monthly line counts in
 * full, a yearly one a twelfth, and a one-off in full in its own month. Months
 * are `YYYY-MM`, which sort as text.
 */
export function inMonth(line: Line, month: string): number {
  if (line.cadence === 'once') return line.starts === month ? line.pence : 0
  if (month < line.starts || (line.ends !== null && month > line.ends)) return 0
  return line.cadence === 'yearly' ? line.pence / 12 : line.pence
}

/** The `count` months ending with `last`, oldest first. */
export function monthsTo(last: string, count: number): string[] {
  const [year, month] = last.split('-').map(Number)
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1))
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  })
}

/**
 * Income, costs and what is left, for each of the months given. `subscriptions`
 * is what memberships were worth in each month, in pence, and is income too.
 */
export function ledger(
  lines: Line[],
  months: string[],
  subscriptions: Record<string, number> = {},
): Month[] {
  return months.map((month) => {
    let income = subscriptions[month] ?? 0
    let costs = 0
    for (const line of lines) {
      if (line.kind === 'income') income += inMonth(line, month)
      else costs += inMonth(line, month)
    }
    return { month, income, costs, profit: income - costs }
  })
}

/**
 * What the running costs come to in one month: the monthly and yearly lines
 * live in it, and no one-offs, which are not something Pip pays to stay up.
 */
export function running(lines: Line[], month: string, kind: Kind = 'cost'): number {
  return lines
    .filter((l) => l.kind === kind && l.cadence !== 'once')
    .reduce((n, l) => n + inMonth(l, month), 0)
}

/** What the store keeps of a membership sold in the app (Will, 2026-12-30). */
const STORE_CUT = 0.3

/** What is left of a price paid in the app once the store has taken its cut. */
export function afterStoreCut(pence: number): number {
  return pence * (1 - STORE_CUT)
}

/** One month's costs by category, largest first. */
export function byCategory(lines: Line[], month: string): { name: string; n: number }[] {
  const totals = new Map<string, number>()
  for (const line of lines) {
    if (line.kind !== 'cost') continue
    const n = inMonth(line, month)
    if (n > 0) totals.set(line.category, (totals.get(line.category) ?? 0) + n)
  }
  return [...totals].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n)
}

/** Pounds as typed ("12", "12.5", "£1,200.00") to pence, or null if it is not an amount. */
export function toPence(text: string): number | null {
  const clean = text.replace(/[£,\s]/g, '')
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null
  const pence = Math.round(Number(clean) * 100)
  return pence > 0 ? pence : null
}
