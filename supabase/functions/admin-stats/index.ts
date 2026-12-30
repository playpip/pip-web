// The admin panel's outside numbers (/game/admin; docs/admin.md). Team Pip only.
//
// POST { days, refresh? } with the caller's access token → one entry per source:
//
//   { state: 'ok', at, data }      fetched, or served from `admin_cache`
//   { state: 'off', needs: [...] } its secret is not set; the panel says which
//   { state: 'error', message }    the service refused or failed
//
// Each source stands alone: one failing never empties the others. The numbers
// the database holds do not come through here at all; the page reads those
// straight from `admin_metrics()`.
//
// POST { days } with header `x-export-key: <ADMIN_EXPORT_KEY>` instead of a
// token → { metrics, stripe, stores }: what `admin_metrics()` returns, less the
// list of player reports, and the Stripe and store entries. This is the CMO's Monday export
// (cmo/data/pull-exports.mjs), which has no account to sign in with. The key
// reads totals and nothing else. Unset, this door is shut.
//
// Secrets, set with `supabase secrets set`, every one optional:
//   UMAMI_API_KEY                 Umami Cloud, Settings -> API keys
//   GSC_SERVICE_ACCOUNT_JSON      the Search Console service account's key file
//   BING_WEBMASTER_API_KEY        Bing Webmaster Tools, Settings -> API Access
//   STRIPE_SECRET_KEY             already here for billing
//   REVENUECAT_SECRET_KEY         already here for revenuecat-webhook
//   ASC_PRIVATE_KEY, ASC_KEY_ID, ASC_ISSUER_ID   App Store Connect
//   ADMIN_EXPORT_KEY              lets the CMO's weekly export in (below)
//   X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET        X, user context
// They are the same keys the CMO's Monday export uses (cmo/data/pull-exports.mjs),
// and the calls below are that script's, asked for a moving window.
//
// This is Deno, on Supabase. Nothing under src/ may import from here.

import { sameSecret } from '../_shared/email.ts'
import { admin } from '../_shared/service.ts'
import {
  monthlyTotals,
  type Payment,
  paidByMonth,
  paidSince,
  type Span,
  stripeLife,
  stripeNet,
} from './history.ts'
import { type StoreSubscriber, storePayments, storeSpans, storeWorth } from './stores.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

const DAY = 86_400_000
const SITE = 'https://playpip.io/'
/** Not a secret: it ships in every page of the site (NEXT_PUBLIC_UMAMI_WEBSITE_ID). */
const UMAMI_WEBSITE = '582fde8a-f2f7-4532-84cf-fe5977762f4b'
const HOUR = 3_600_000

const secret = (name: string) => Deno.env.get(name) || ''
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const startOfDay = (ms: number) => Math.floor(ms / DAY) * DAY

// biome-ignore lint/suspicious/noExplicitAny: six services, each answering in its own loose JSON
type Any = any

async function getJson(url: string, init: RequestInit = {}, tries = 3): Promise<Any> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(25_000) })
  const text = await res.text()
  if (res.status === 429 && tries > 1) {
    await new Promise((r) => setTimeout(r, 2_000))
    return getJson(url, init, tries - 1)
  }
  if (!res.ok) {
    throw new Error(`${res.status} from ${url.split('?')[0]}: ${text.slice(0, 200)}`)
  }
  return JSON.parse(text)
}

// --- signing ----------------------------------------------------------------

const b64url = (bytes: Uint8Array | string) => {
  const raw = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes
  let s = ''
  for (const b of raw) s += String.fromCharCode(b)
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

/** A PEM private key (PKCS#8), as the bytes WebCrypto imports. */
function pemBytes(pem: string): ArrayBuffer {
  const body = pem
    // A secret pasted from a key file can arrive with its newlines escaped.
    .replaceAll('\\n', '\n')
    .replace(/-----[A-Z ]+-----/g, '')
    .replace(/\s+/g, '')
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0)).buffer as ArrayBuffer
}

async function signJwt(
  header: object,
  claims: object,
  pem: string,
  algorithm: 'RS256' | 'ES256',
): Promise<string> {
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`
  const params =
    algorithm === 'RS256'
      ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
      : { name: 'ECDSA', namedCurve: 'P-256' }
  const key = await crypto.subtle.importKey('pkcs8', pemBytes(pem), params, false, ['sign'])
  const signature = await crypto.subtle.sign(
    algorithm === 'RS256' ? 'RSASSA-PKCS1-v1_5' : { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(unsigned),
  )
  return `${unsigned}.${b64url(new Uint8Array(signature))}`
}

// --- Umami ------------------------------------------------------------------

interface Named {
  name: string
  n: number
}

async function umami(days: number) {
  const headers = { 'x-umami-api-key': secret('UMAMI_API_KEY'), accept: 'application/json' }
  const site = secret('UMAMI_WEBSITE_ID') || UMAMI_WEBSITE
  const endAt = Date.now()
  const startAt = startOfDay(endAt) - (days - 1) * DAY
  const get = (path: string, params: Record<string, string | number> = {}) =>
    getJson(
      `https://api.umami.is/v1/websites/${site}${path}?${new URLSearchParams(
        Object.entries(params).map(([k, v]) => [k, String(v)]),
      )}`,
      { headers },
    )
  // Umami has answered both `{ pageviews: 12 }` and `{ pageviews: { value: 12 } }`.
  const num = (v: Any) => (typeof v === 'number' ? v : Number(v?.value ?? 0))
  const totals = (s: Any) => ({
    views: num(s.pageviews),
    visitors: num(s.visitors),
    visits: num(s.visits),
    bounces: num(s.bounces),
    seconds: num(s.totaltime),
  })
  const list = async (type: string): Promise<Named[]> =>
    ((await get('/metrics', { startAt, endAt, type, limit: 20 })) as Any[]).map((r) => ({
      name: String(r.x ?? ''),
      n: Number(r.y ?? 0),
    }))

  // One at a time: Umami Cloud rate-limits per key.
  const stats = await get('/stats', { startAt, endAt })
  const prior = await get('/stats', { startAt: startAt - days * DAY, endAt: startAt - 1 })
  const series = await get('/pageviews', { startAt, endAt, unit: 'day', timezone: 'UTC' })
  const paths = await list('path')
  const referrers = await list('referrer')
  const countries = await list('country')
  const events = await list('event')
  const active = await get('/active').catch(() => null)

  const sessions = new Map<string, number>(
    (series.sessions ?? []).map((p: Any) => [String(p.x).slice(0, 10), Number(p.y)]),
  )
  const views = new Map<string, number>(
    (series.pageviews ?? []).map((p: Any) => [String(p.x).slice(0, 10), Number(p.y)]),
  )
  const daily = []
  for (let t = startAt; t <= endAt; t += DAY) {
    daily.push({ day: day(t), views: views.get(day(t)) ?? 0, visitors: sessions.get(day(t)) ?? 0 })
  }
  return {
    totals: totals(stats),
    prior: totals(prior),
    now: active ? num(active.visitors ?? active.x) : null,
    daily,
    paths,
    referrers,
    countries,
    events,
  }
}

// --- Search Console ---------------------------------------------------------

async function searchConsole(days: number) {
  const account = JSON.parse(secret('GSC_SERVICE_ACCOUNT_JSON'))
  const now = Math.floor(Date.now() / 1000)
  const assertion = await signJwt(
    { alg: 'RS256', typ: 'JWT' },
    {
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/webmasters.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    },
    account.private_key,
    'RS256',
  )
  const token = await getJson('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  const headers = {
    authorization: `Bearer ${token.access_token}`,
    'content-type': 'application/json',
  }

  // Ends three days back: the last two or three are still filling in.
  const end = startOfDay(Date.now()) - 3 * DAY
  const start = end - (days - 1) * DAY
  const ask = (property: string, dimension: string, from: number, rowLimit: number) =>
    getJson(
      `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          startDate: day(from),
          endDate: day(end),
          dimensions: [dimension],
          rowLimit,
        }),
      },
    ).then((r) => (r.rows ?? []) as Any[])

  // Domain property first, the URL-prefix one as the fallback: whichever the
  // service account was added to is the one that answers.
  const candidates = secret('GSC_PROPERTY')
    ? [secret('GSC_PROPERTY')]
    : ['sc-domain:playpip.io', SITE]
  let property = ''
  let dates: Any[] = []
  let lastError: unknown
  for (const candidate of candidates) {
    try {
      // Twice the window, so the one before it is there to compare with.
      dates = await ask(candidate, 'date', start - days * DAY, 1000)
      property = candidate
      break
    } catch (error) {
      lastError = error
    }
  }
  if (!property) throw lastError

  const [queries, pages, countries, devices] = await Promise.all(
    ['query', 'page', 'country', 'device'].map((d) => ask(property, d, start, 25)),
  )
  const rows = (list: Any[]) =>
    list.map((r) => ({
      name: String(r.keys[0]),
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: r.ctr,
      position: r.position,
    }))
  const sum = (list: Any[]) => {
    const clicks = list.reduce((n, r) => n + r.clicks, 0)
    const impressions = list.reduce((n, r) => n + r.impressions, 0)
    return {
      clicks,
      impressions,
      ctr: impressions ? clicks / impressions : 0,
      // Weighted by impressions, as the dashboard's own average is.
      position: impressions
        ? list.reduce((n, r) => n + r.position * r.impressions, 0) / impressions
        : 0,
    }
  }
  const inWindow = dates.filter((r) => r.keys[0] >= day(start))
  const byDay = new Map(inWindow.map((r) => [r.keys[0], r]))
  const daily = []
  for (let t = start; t <= end; t += DAY) {
    const r = byDay.get(day(t))
    daily.push({ day: day(t), clicks: r?.clicks ?? 0, impressions: r?.impressions ?? 0 })
  }
  return {
    until: day(end),
    totals: sum(inWindow),
    prior: sum(dates.filter((r) => r.keys[0] < day(start))),
    daily,
    queries: rows(queries),
    pages: rows(pages),
    countries: rows(countries),
    devices: rows(devices),
  }
}

// --- Bing -------------------------------------------------------------------

async function bing(days: number) {
  const call = (method: string) =>
    getJson(
      `https://ssl.bing.com/webmaster/api.svc/json/${method}?${new URLSearchParams({
        siteUrl: SITE,
        apikey: secret('BING_WEBMASTER_API_KEY'),
      })}`,
    ).then((r) => (r.d ?? []) as Any[])
  // Bing's dates arrive as "/Date(1757894400000)/".
  const at = (v: unknown) => Number(/\/Date\((-?\d+)/.exec(String(v))?.[1] ?? 0)
  const [traffic, queries, pages] = await Promise.all([
    call('GetRankAndTrafficStats'),
    call('GetQueryStats'),
    call('GetPageStats'),
  ])
  const start = startOfDay(Date.now()) - (days - 1) * DAY
  const sum = (list: Any[]) => ({
    clicks: list.reduce((n, r) => n + (r.Clicks ?? 0), 0),
    impressions: list.reduce((n, r) => n + (r.Impressions ?? 0), 0),
  })
  const top = (list: Any[]) => {
    const by = new Map<string, { name: string; clicks: number; impressions: number }>()
    for (const r of list) {
      if (at(r.Date) < start) continue
      const name = String(r.Query ?? r.Page ?? '')
      const row = by.get(name) ?? { name, clicks: 0, impressions: 0 }
      row.clicks += r.Clicks ?? 0
      row.impressions += r.Impressions ?? 0
      by.set(name, row)
    }
    return [...by.values()]
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
      .slice(0, 25)
  }
  const inWindow = traffic.filter((r) => at(r.Date) >= start)
  return {
    totals: sum(inWindow),
    prior: sum(traffic.filter((r) => at(r.Date) < start && at(r.Date) >= start - days * DAY)),
    daily: inWindow
      .map((r) => ({
        day: day(at(r.Date)),
        clicks: r.Clicks ?? 0,
        impressions: r.Impressions ?? 0,
      }))
      .sort((a, b) => (a.day < b.day ? -1 : 1)),
    queries: top(queries),
    pages: top(pages),
  }
}

// --- Stripe -----------------------------------------------------------------

type Money = Record<string, number>
const add = (into: Money, currency: string, amount: number) => {
  into[currency] = (into[currency] ?? 0) + amount
}

/**
 * Pip's subscriptions and lifetime payments, found by the `project = pip` tag
 * everything Pip makes in Stripe carries. The account is shared with Ava's
 * other projects, so nothing here lists the account: it searches the tag.
 */
async function stripe(days: number) {
  const headers = {
    authorization: `Bearer ${secret('STRIPE_SECRET_KEY')}`,
    // Pinned, as _shared/billing.ts pins it: the account's default is shared.
    'Stripe-Version': '2026-08-26.dahlia',
  }
  const search = async (kind: string, query: string) => {
    const out: Any[] = []
    let page: string | undefined
    do {
      const params = new URLSearchParams({ query, limit: '100', ...(page ? { page } : {}) })
      const res = await getJson(`https://api.stripe.com/v1/${kind}/search?${params}`, { headers })
      out.push(...res.data)
      page = res.has_more ? res.next_page : undefined
    } while (page && out.length < 2000)
    return out
  }
  const since = (startOfDay(Date.now()) - (days - 1) * DAY) / 1000

  const subs = await search('subscriptions', "metadata['project']:'pip'")
  const mrr: Money = {}
  const plans: Record<string, number> = {}
  let active = 0
  let pastDue = 0
  let cancelling = 0
  const joined: Record<string, number> = {}
  const left: Record<string, number> = {}
  const spans: Span[] = []
  for (const s of subs) {
    const life = stripeLife(s)
    const live = s.status === 'active' || s.status === 'trialing'
    if (s.created >= since) {
      joined[day(s.created * 1000)] = (joined[day(s.created * 1000)] ?? 0) + 1
    }
    const ended = s.ended_at ?? s.canceled_at
    if (!live && ended && ended >= since) {
      left[day(ended * 1000)] = (left[day(ended * 1000)] ?? 0) + 1
    }
    if (s.status === 'past_due' || s.status === 'unpaid') pastDue++
    if (live) {
      active++
      if (s.cancel_at_period_end || s.cancel_at) cancelling++
    }
    for (const item of s.items?.data ?? []) {
      const price = item.price
      const every = price?.recurring?.interval
      const count = price?.recurring?.interval_count ?? 1
      const months =
        every === 'year'
          ? 12 * count
          : every === 'month'
            ? count
            : every === 'week'
              ? count / 4.345
              : count / 30.4
      const currency = price?.currency ?? s.currency
      const monthlyMinor = ((price?.unit_amount ?? 0) * (item.quantity ?? 1)) / months
      if (life) spans.push({ currency, monthlyMinor, ...life })
      if (!live) continue
      add(mrr, currency, monthlyMinor)
      const plan = every === 'year' ? 'annual' : every === 'month' ? 'monthly' : String(every)
      plans[plan] = (plans[plan] ?? 0) + 1
    }
  }

  // Lifetime: one payment each, tagged the same way plus `kind = lifetime`.
  const payments = await search(
    'payment_intents',
    "metadata['project']:'pip' AND metadata['kind']:'lifetime' AND status:'succeeded'",
  ).catch(() => [] as Any[])
  const lifetimeAll: Money = {}
  const lifetimeWindow: Money = {}
  for (const p of payments) {
    add(lifetimeAll, p.currency, p.amount_received ?? p.amount)
    if (p.created >= since) add(lifetimeWindow, p.currency, p.amount_received ?? p.amount)
  }

  // What subscriptions paid, in the window and in each of the twelve months the
  // Financials tab shows: every paid invoice on the account, kept only where its
  // subscription is one of Pip's. Null if the key may not read invoices.
  const ids = new Set(subs.map((s) => s.id))
  const today = new Date()
  const yearStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1) / 1000
  let invoices: (Payment & { id: string })[] | null = []
  try {
    let after: string | undefined
    let pages = 0
    do {
      const params = new URLSearchParams({
        status: 'paid',
        limit: '100',
        'created[gte]': String(Math.min(since, yearStart)),
        ...(after ? { starting_after: after } : {}),
      })
      const res = await getJson(`https://api.stripe.com/v1/invoices?${params}`, { headers })
      for (const inv of res.data) {
        const sub = inv.parent?.subscription_details?.subscription ?? inv.subscription
        if (ids.has(typeof sub === 'string' ? sub : sub?.id)) {
          invoices.push({
            currency: inv.currency,
            amountMinor: inv.amount_paid,
            at: inv.created * 1000,
            id: inv.id,
          })
        }
      }
      after = res.has_more ? res.data.at(-1)?.id : undefined
    } while (after && ++pages < 20)
  } catch {
    invoices = null
  }

  // The same payments as they reached our balance: in pounds, after the fee. All
  // or nothing, so a month is never part before fees and part after.
  let net: Payment[] | null = []
  try {
    const paid = (invoices ?? []).filter((p) => p.amountMinor > 0)
    for (let i = 0; i < paid.length && net; i += 5) {
      const settled = await Promise.all(
        paid.slice(i, i + 5).map(async (p) => {
          const made = await getJson(
            `https://api.stripe.com/v1/invoice_payments?${new URLSearchParams({ invoice: p.id, status: 'paid' })}`,
            { headers },
          )
          const intent = made.data[0]?.payment?.payment_intent
          if (!intent) return null
          const expand = new URLSearchParams([
            ['expand[]', 'latest_charge.balance_transaction'],
            ['expand[]', 'latest_charge.refunds.data.balance_transaction'],
          ])
          return stripeNet(
            await getJson(`https://api.stripe.com/v1/payment_intents/${intent}?${expand}`, {
              headers,
            }),
          )
        }),
      )
      for (const moves of settled) {
        if (moves) net?.push(...moves)
        else net = null
      }
    }
  } catch (error) {
    console.error('admin-stats stripe net', String(error))
    net = null
  }

  return {
    active,
    pastDue,
    cancelling,
    plans,
    mrr,
    byMonth: monthlyTotals(spans, Date.now()),
    joined,
    left,
    joinedCount: Object.values(joined).reduce((a, b) => a + b, 0),
    leftCount: Object.values(left).reduce((a, b) => a + b, 0),
    invoiced: invoices && paidSince(invoices, since * 1000),
    paidByMonth: invoices && paidByMonth(net ?? invoices),
    afterFees: invoices !== null && net !== null,
    lifetime: {
      count: payments.length,
      countWindow: payments.filter((p) => p.created >= since).length,
      all: lifetimeAll,
      window: lifetimeWindow,
    },
  }
}

// --- the App Store and Google Play, through RevenueCat ----------------------

/**
 * What the memberships bought in the apps are worth a month. Stripe knows
 * nothing of them, so without this the revenue is the web's alone.
 *
 * The members are the store rows in `memberships`: the live ones for what they
 * are worth now, and the ended ones too for the months they paid. The price each
 * pays is asked of RevenueCat, one subscriber at a time, since the row keeps
 * only the product. Sandbox and TestFlight purchases are members and are not money.
 */
async function stores(days: number) {
  const { data: rows, error } = await admin
    .from('memberships')
    .select('user_id, price_id, status, current_period_end')
    .in('source', ['app_store', 'play_store'])
    .limit(500)
  if (error) throw new Error(error.message)

  const headers = { authorization: `Bearer ${secret('REVENUECAT_SECRET_KEY')}` }
  const mrr: Money = {}
  const plans: Record<string, number> = {}
  let active = 0
  let sandbox = 0
  let unpriced = 0
  const now = Date.now()
  const since = startOfDay(now) - (days - 1) * DAY
  const payments: Payment[] = []
  const spans: Span[] = []
  const members = rows ?? []
  // A few at a time: RevenueCat limits how fast one key may ask.
  for (let i = 0; i < members.length; i += 5) {
    const worths = await Promise.all(
      members.slice(i, i + 5).map(async (m) => {
        const res = await getJson(
          `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(m.user_id)}`,
          { headers },
        )
        const subscriber = (res.subscriber ?? {}) as StoreSubscriber
        spans.push(...storeSpans(subscriber, now))
        payments.push(...storePayments(subscriber, now))
        const live =
          ['active', 'trialing'].includes(m.status) && Date.parse(m.current_period_end ?? '') > now
        return live ? storeWorth(String(m.price_id ?? ''), subscriber) : null
      }),
    )
    for (const w of worths) {
      if (!w) continue
      if (w.kind === 'sandbox') sandbox++
      else if (w.kind === 'unpriced') unpriced++
      else {
        active++
        add(mrr, w.currency, Math.round(w.monthlyMinor))
        plans[w.plan] = (plans[w.plan] ?? 0) + 1
      }
    }
  }
  return {
    active,
    sandbox,
    unpriced,
    plans,
    mrr,
    paid: paidSince(payments, since),
    paidByMonth: paidByMonth(payments),
    byMonth: monthlyTotals(spans, now),
  }
}

// --- App Store Connect ------------------------------------------------------

const ASC_API = 'https://api.appstoreconnect.apple.com'
/** "Pip: Poker" on the App Store. Not a secret: it is in the store's own address. */
const APP_STORE_ID = '6819732662'

type AppDay = {
  downloads: number
  redownloads: number
  impressions: number
  pageViews: number
  sessions: number
}
const APP_DAY: AppDay = { downloads: 0, redownloads: 0, impressions: 0, pageViews: 0, sessions: 0 }

/**
 * Which of Apple's Analytics Reports are read, and what each row adds to. The
 * Sales summary is not read at all: every day of it since launch has come back
 * "no sales" while these showed the downloads (cmo/data/pull-exports.mjs).
 */
const APP_REPORTS: Record<string, (row: Record<string, string>) => [keyof AppDay, number] | null> =
  {
    'App Downloads Standard': (r) =>
      /^first/i.test(r['download type'] ?? '')
        ? ['downloads', Number(r.counts || 0)]
        : /^redownload/i.test(r['download type'] ?? '')
          ? ['redownloads', Number(r.counts || 0)]
          : null,
    'App Store Discovery and Engagement Standard': (r) =>
      /^impression/i.test(r.event ?? '')
        ? ['impressions', Number(r.counts || 0)]
        : /^page ?view/i.test(r.event ?? '')
          ? ['pageViews', Number(r.counts || 0)]
          : null,
    'App Sessions Standard': (r) => ['sessions', Number(r.sessions || 0)],
  }

/**
 * Downloads, store views and sessions by day, from Apple's Analytics Reports:
 * the standing request writes one instance a day, and a one-time snapshot
 * holds the days before it began. An instance never changes once written, so
 * each is read from Apple once and kept in `admin_cache` for good; a later
 * read only fetches the days that are new.
 *
 * Apple drops rows under its privacy threshold, so these are floors.
 */
async function appStore(days: number) {
  const now = Math.floor(Date.now() / 1000)
  const token = await signJwt(
    { alg: 'ES256', kid: secret('ASC_KEY_ID'), typ: 'JWT' },
    // Apple refuses a token that lives longer than twenty minutes.
    { iss: secret('ASC_ISSUER_ID'), iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' },
    secret('ASC_PRIVATE_KEY'),
    'ES256',
  )
  const headers = { authorization: `Bearer ${token}` }
  const list = async (path: string) => {
    const out: Any[] = []
    let url: string | undefined = `${ASC_API}${path}`
    while (url) {
      const page: Any = await getJson(url, { headers })
      out.push(...page.data)
      url = page.links?.next
    }
    return out
  }

  const requests = (await list(`/v1/apps/${APP_STORE_ID}/analyticsReportRequests`)).filter(
    (r) => !r.attributes.stoppedDueToInactivity,
  )
  if (!requests.length) throw new Error('No analytics report request on this app yet')

  const today = startOfDay(Date.now())
  const from = day(today - (days - 1) * DAY)
  // Every instance on offer: [cache key, report name, instance id, processing date, is the snapshot].
  const wanted: { key: string; name: string; id: string; date: string; snapshot: boolean }[] = []
  for (const request of requests) {
    const snapshot = request.attributes.accessType === 'ONE_TIME_SNAPSHOT'
    const reports = (await list(`/v1/analyticsReportRequests/${request.id}/reports`)).filter(
      (r) => r.attributes.name in APP_REPORTS,
    )
    await Promise.all(
      reports.map(async (report) => {
        const instances = await list(
          `/v1/analyticsReports/${report.id}/instances?filter[granularity]=DAILY&limit=200`,
        )
        for (const instance of instances) {
          const date = instance.attributes.processingDate as string
          // A daily instance holds the few days before it was written; the
          // snapshot holds everything before the standing request.
          if (!snapshot && date < from) continue
          wanted.push({
            key: `asc:${report.attributes.name}:${date}${snapshot ? ':snapshot' : ''}`,
            name: report.attributes.name,
            id: instance.id,
            date,
            snapshot,
          })
        }
      }),
    )
  }

  const { data: kept } = await admin.from('admin_cache').select('key, payload').like('key', 'asc:%')
  const have = new Map(
    (kept ?? []).map((r) => [r.key as string, r.payload as Record<string, Partial<AppDay>>]),
  )

  async function fetchInstance(w: (typeof wanted)[number]) {
    const sums: Record<string, Partial<AppDay>> = {}
    for (const segment of await list(`/v1/analyticsReportInstances/${w.id}/segments`)) {
      const res = await fetch(segment.attributes.url, { signal: AbortSignal.timeout(25_000) })
      if (!res.ok) throw new Error(`${res.status} downloading a ${w.name} segment`)
      const text = await new Response(res.body?.pipeThrough(new DecompressionStream('gzip'))).text()
      const [head, ...lines] = text
        .trim()
        .split('\n')
        .map((l) => l.split('\t'))
      const names = head.map((h) => h.trim().toLowerCase())
      for (const line of lines) {
        const row = Object.fromEntries(names.map((n, i) => [n, line[i]?.trim() ?? '']))
        const add = APP_REPORTS[w.name](row)
        if (!row.date || !add) continue
        sums[row.date] ??= {}
        sums[row.date][add[0]] = (sums[row.date][add[0]] ?? 0) + add[1]
      }
    }
    await admin
      .from('admin_cache')
      .upsert({ key: w.key, payload: sums, fetched_at: new Date().toISOString() })
    have.set(w.key, sums)
  }
  const missing = wanted.filter((w) => !have.has(w.key))
  // Six at a time: enough to be quick, few enough not to be refused.
  for (let i = 0; i < missing.length; i += 6) {
    await Promise.all(missing.slice(i, i + 6).map(fetchInstance))
  }

  // A day can be in the snapshot and a daily instance both, or in two daily
  // ones: the newest instance that carries it wins, per report, so nothing
  // counts twice.
  const byDay = new Map<string, AppDay>()
  for (const name of Object.keys(APP_REPORTS)) {
    const mine = wanted
      .filter((w) => w.name === name)
      .sort((a, b) => Number(b.snapshot) - Number(a.snapshot) || a.date.localeCompare(b.date))
    const latest = new Map<string, Partial<AppDay>>()
    for (const w of mine) {
      for (const [date, sums] of Object.entries(have.get(w.key) ?? {})) latest.set(date, sums)
    }
    for (const [date, sums] of latest) {
      byDay.set(date, { ...APP_DAY, ...byDay.get(date), ...sums })
    }
  }

  // Apple writes a day two days on, and no row at all for a day with nothing in it.
  const seen = [...byDay.keys()].sort()
  const until = seen.at(-1) ?? day(today - 2 * DAY)
  const daily: ({ day: string } & AppDay)[] = []
  for (let t = today - (days - 1) * DAY; day(t) <= until; t += DAY) {
    daily.push({ day: day(t), ...APP_DAY, ...byDay.get(day(t)) })
  }
  const totals = { ...APP_DAY }
  for (const d of daily) for (const k of Object.keys(APP_DAY) as (keyof AppDay)[]) totals[k] += d[k]
  return { until, totals, daily }
}

// --- X ------------------------------------------------------------------------

const enc = (v: string) =>
  encodeURIComponent(v).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

/** OAuth 1.0a, as cmo/scripts/x-post.mjs signs it. Query parameters are part of the signature. */
async function oauthHeader(method: string, url: string, extra: Record<string, string>) {
  const oauth: Record<string, string> = {
    oauth_consumer_key: secret('X_API_KEY'),
    oauth_nonce: crypto.randomUUID().replaceAll('-', ''),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: secret('X_ACCESS_TOKEN'),
    oauth_version: '1.0',
  }
  const params = Object.entries({ ...oauth, ...extra })
    .map(([k, v]) => [enc(k), enc(v)])
    .sort(([a, av], [b, bv]) => (a === b ? (av < bv ? -1 : 1) : a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')
  const base = [method.toUpperCase(), enc(url), enc(params)].join('&')
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`${enc(secret('X_API_SECRET'))}&${enc(secret('X_ACCESS_SECRET'))}`),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(base))
  let raw = ''
  for (const b of new Uint8Array(signature)) raw += String.fromCharCode(b)
  oauth.oauth_signature = btoa(raw)
  return `OAuth ${Object.entries(oauth)
    .map(([k, v]) => `${enc(k)}="${enc(v)}"`)
    .join(', ')}`
}

/**
 * Our own posts from the last 30 days, with their numbers. X only gives the
 * private ones for posts under 30 days old, and bills per post read, so the
 * window is fixed and the answer is cached for half a day.
 */
async function x() {
  const get = async (url: string, params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString()
    return getJson(qs ? `${url}?${qs}` : url, {
      headers: { authorization: await oauthHeader('GET', url, params) },
    })
  }
  const me = (await get('https://api.x.com/2/users/me', { 'user.fields': 'public_metrics' })).data
  const since = new Date(Date.now() - 30 * DAY + HOUR)
  const posts: Any[] = []
  let next: string | undefined
  do {
    const page = await get(`https://api.x.com/2/users/${me.id}/tweets`, {
      max_results: '100',
      start_time: since.toISOString().replace(/\.\d+Z$/, 'Z'),
      exclude: 'retweets',
      'tweet.fields': 'created_at,public_metrics,non_public_metrics,in_reply_to_user_id',
      ...(next ? { pagination_token: next } : {}),
    })
    posts.push(...(page.data ?? []))
    next = page.meta?.next_token
  } while (next && posts.length < 500)

  const rows = posts.map((p) => {
    const pub = p.public_metrics ?? {}
    const priv = p.non_public_metrics ?? {}
    return {
      url: `https://x.com/${me.username}/status/${p.id}`,
      at: p.created_at,
      reply: Boolean(p.in_reply_to_user_id),
      text: String(p.text ?? '').slice(0, 140),
      impressions: priv.impression_count ?? pub.impression_count ?? 0,
      likes: pub.like_count ?? 0,
      reposts: pub.retweet_count ?? 0,
      replies: pub.reply_count ?? 0,
      linkClicks: priv.url_link_clicks ?? null,
      profileClicks: priv.user_profile_clicks ?? null,
    }
  })
  const total = (key: 'impressions' | 'likes' | 'reposts' | 'replies') =>
    rows.reduce((n, r) => n + r[key], 0)
  return {
    account: me.username,
    followers: me.public_metrics?.followers_count ?? null,
    totals: {
      posts: rows.length,
      impressions: total('impressions'),
      likes: total('likes'),
      reposts: total('reposts'),
      replies: total('replies'),
      linkClicks: rows.reduce((n, r) => n + (r.linkClicks ?? 0), 0),
    },
    posts: rows.sort((a, b) => b.impressions - a.impressions).slice(0, 15),
  }
}

// --- the sources, and the cache in front of them --------------------------------

interface Source {
  needs: string[]
  /** How long an answer is served from `admin_cache`. */
  ttl: number
  /** Whether Refresh may skip the cache. Not where a call costs money. */
  refreshable: boolean
  run: (days: number) => Promise<unknown>
}

const SOURCES: Record<string, Source> = {
  umami: { needs: ['UMAMI_API_KEY'], ttl: HOUR / 2, refreshable: true, run: umami },
  searchConsole: {
    needs: ['GSC_SERVICE_ACCOUNT_JSON'],
    ttl: 6 * HOUR,
    refreshable: true,
    run: searchConsole,
  },
  bing: { needs: ['BING_WEBMASTER_API_KEY'], ttl: 6 * HOUR, refreshable: true, run: bing },
  stripe: { needs: ['STRIPE_SECRET_KEY'], ttl: HOUR / 2, refreshable: true, run: stripe },
  stores: { needs: ['REVENUECAT_SECRET_KEY'], ttl: HOUR / 2, refreshable: true, run: stores },
  appStore: {
    needs: ['ASC_PRIVATE_KEY', 'ASC_KEY_ID', 'ASC_ISSUER_ID'],
    ttl: 6 * HOUR,
    refreshable: true,
    run: appStore,
  },
  x: {
    needs: ['X_API_KEY', 'X_API_SECRET', 'X_ACCESS_TOKEN', 'X_ACCESS_SECRET'],
    ttl: 12 * HOUR,
    refreshable: false,
    run: x,
  },
}

async function read(name: string, source: Source, days: number, refresh: boolean) {
  const missing = source.needs.filter((n) => !secret(n))
  if (missing.length) return { state: 'off', needs: missing }

  // X's window is fixed at 30 days and each read is billed, so it has one entry.
  const key = source.refreshable ? `${name}:${days}` : name
  if (!refresh || !source.refreshable) {
    const { data: hit } = await admin
      .from('admin_cache')
      .select('payload, fetched_at')
      .eq('key', key)
      .maybeSingle()
    if (hit && Date.now() - Date.parse(hit.fetched_at) < source.ttl) {
      return { state: 'ok', at: hit.fetched_at, data: hit.payload }
    }
  }
  try {
    const data = await source.run(days)
    const at = new Date().toISOString()
    await admin.from('admin_cache').upsert({ key, payload: data, fetched_at: at })
    return { state: 'ok', at, data }
  } catch (error) {
    console.error(`admin-stats ${name}`, String(error))
    return { state: 'error', message: String((error as Error)?.message ?? error).slice(0, 300) }
  }
}

const WINDOWS = [7, 30, 90, 365]

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  const body = (await req.json().catch(() => ({}))) as { days?: unknown; refresh?: unknown }
  const days = WINDOWS.includes(Number(body.days)) ? Number(body.days) : 30

  const exportKey = req.headers.get('x-export-key')
  if (exportKey !== null) {
    const expected = Deno.env.get('ADMIN_EXPORT_KEY')
    if (!expected || !sameSecret(exportKey, expected)) return json({ error: 'forbidden' }, 401)
    // `only` names one source to read instead: a way to check a source answers
    // without signing in as a player.
    const only = String((body as { only?: unknown }).only ?? '')
    if (only in SOURCES) return json({ [only]: await read(only, SOURCES[only], days, false) })
    const [metrics, stripe, stores] = await Promise.all([
      admin.rpc('admin_metrics', { p_days: days }),
      read('stripe', SOURCES.stripe, days, false),
      read('stores', SOURCES.stores, days, false),
    ])
    if (metrics.error) return json({ error: 'metrics', message: metrics.error.message }, 500)
    // Counts only: what players wrote about each other stays in the database.
    if (metrics.data?.social) delete metrics.data.social.reports
    return json({ metrics: metrics.data, stripe, stores })
  }

  // Asked of the auth server, not decoded here: a deleted user's token is still
  // well-formed until it expires.
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const { data: who } = token ? await admin.auth.getUser(token) : { data: { user: null } }
  if (!who?.user) return json({ error: 'signed-out' }, 401)

  // Team Pip is the `team` badge, the same row `is_team()` reads.
  const { data: badge } = await admin
    .from('player_badges')
    .select('badge')
    .eq('user_id', who.user.id)
    .eq('badge', 'team')
    .maybeSingle()
  if (!badge) return json({ error: 'team' }, 403)

  const refresh = body.refresh === true

  const entries = await Promise.all(
    Object.entries(SOURCES).map(
      async ([name, source]) => [name, await read(name, source, days, refresh)] as const,
    ),
  )
  return json(Object.fromEntries(entries))
})
