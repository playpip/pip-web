// No `'use client'`: nothing here touches React or the browser, and a server page
// (`/membership`) works its pictures out with code that formats chips.

/**
 * The chip formatter: `formatChips(1200)` → "1,200". Balances are play-money
 * chips, never a real currency — no fiat symbols anywhere (see docs/brand.md).
 * Plain function so store-built strings (hand summaries) can use it too.
 */
export function formatChips(amount: number): string {
  return Math.round(amount).toLocaleString()
}

/**
 * A chip count where there is no room for the digits: "635K", "12.6M". Exact
 * under 10,000. Rounded down, so it never says more than you have, and to one
 * decimal while that still fits in four characters.
 */
export function shortChips(amount: number): string {
  const n = Math.round(amount)
  if (Math.abs(n) < 10_000) return formatChips(n)
  const [unit, size] =
    Math.abs(n) < 1_000_000 ? (['K', 1_000] as const) : (['M', 1_000_000] as const)
  const value = n / size
  const places = Math.abs(value) < 100 ? 1 : 0
  const cut = Math.trunc(value * 10 ** places) / 10 ** places
  return `${cut.toLocaleString(undefined, { maximumFractionDigits: places })}${unit}`
}

/** Hook form for components — the one formatting seam for anything money. */
export function useMoney() {
  return formatChips
}
