// Tasters: a members' item lent for a few days by the streak (Will,
// 2026-12-06: "taster rewards OK"). A loan is an item id and the last UTC day
// it is yours. While it runs the item counts as owned everywhere a thing is
// chosen; when it ends it comes off, unless by then you have it for real.
//
// Pure: every function takes the day it is asked about.

import { daysBetween } from '@/lib/streak'

/** Item id → the last day (UTC, YYYY-MM-DD) the loan covers. */
export type Loans = Readonly<Record<string, string>>

function addDays(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Is this item on loan today? */
export function onLoan(loans: Loans | undefined, id: string, today: string): boolean {
  const until = loans?.[id]
  return until !== undefined && daysBetween(today, until) >= 0
}

/** Days left on a loan, today included; 0 when there is none or it has ended. */
export function loanDaysLeft(loans: Loans | undefined, id: string, today: string): number {
  const until = loans?.[id]
  return until === undefined ? 0 : Math.max(0, daysBetween(today, until) + 1)
}

/** The ids on loan today. */
export function activeLoans(loans: Loans | undefined, today: string): string[] {
  return Object.keys(loans ?? {}).filter((id) => onLoan(loans, id, today))
}

/** The ids whose loan has ended. */
export function endedLoans(loans: Loans | undefined, today: string): string[] {
  return Object.keys(loans ?? {}).filter((id) => !onLoan(loans, id, today))
}

/** Lend `id` for `days` days starting today. A longer loan already running is kept. */
export function lend(loans: Loans | undefined, id: string, today: string, days: number): Loans {
  const until = addDays(today, Math.max(1, days) - 1)
  const had = loans?.[id]
  if (had !== undefined && daysBetween(until, had) > 0) return loans ?? {}
  return { ...(loans ?? {}), [id]: until }
}

/** Two devices' loans: each item keeps the later end. */
export function mergeLoans(a: Loans | undefined, b: Loans | undefined): Loans {
  const out: Record<string, string> = { ...(a ?? {}) }
  for (const [id, until] of Object.entries(b ?? {})) {
    if (out[id] === undefined || daysBetween(out[id], until) > 0) out[id] = until
  }
  return out
}

/** What a player has to choose from today: what they own, and what is on loan. */
export function ownedNow(
  owned: readonly string[],
  loans: Loans | undefined,
  today: string,
): string[] {
  const lent = activeLoans(loans, today)
  return lent.length === 0 ? [...owned] : [...new Set([...owned, ...lent])]
}
