'use client'

// The admin panel, drawn (docs/admin.md). Given the numbers, it shows them:
// loading and who may look are AdminScreen's.

import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  type Cohort,
  GAME_KINDS,
  type GameKind,
  type Metrics,
  type Rooms,
  type SearchRow,
  type Source,
  type Sources,
  WINDOWS,
  type Window,
} from '@/lib/admin/api'
import { type CurrencyCode, MEMBERSHIP_PRICES } from '@/config/membership'
import { totalHands } from '@/lib/handCount'
import { RATING_BANDS } from '@/lib/rating'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { BarList, type Row, TimeChart } from './charts'

export const num = (n: number | null | undefined) => (n ?? 0).toLocaleString('en-GB')
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null)
const pctText = (part: number, whole: number) => {
  const p = pct(part, whole)
  return p === null ? 'n/a' : `${p}%`
}

const WINDOW_LABEL: Record<Window, string> = {
  7: '7 days',
  30: '30 days',
  90: '90 days',
  365: '1 year',
}

const KIND_LABEL: Record<GameKind, string> = {
  cash: 'Cash',
  tournament: 'Tournament',
  private: 'Private room',
  open: 'Open table',
  slow: 'Slow game',
}

/** Real money, from Stripe's minor units, a figure per currency. */
function money(amounts: Record<string, number> | null | undefined): string {
  const entries = Object.entries(amounts ?? {}).filter(([, v]) => v !== 0)
  if (entries.length === 0) return '0'
  return entries
    .sort((a, b) => b[1] - a[1])
    .map(([currency, minor]) =>
      new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: currency.toUpperCase(),
        maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
      }).format(minor / 100),
    )
    .join(' + ')
}

/**
 * Per-currency amounts as one figure in pounds, marked as an estimate. The
 * rates are the ones the prices were set from, not today's. A currency with no
 * rate stays as its own figure beside it.
 */
function estimate(amounts: Record<string, number> | null | undefined): string {
  const entries = Object.entries(amounts ?? {}).filter(([, v]) => v !== 0)
  if (entries.every(([currency]) => currency.toUpperCase() === 'GBP')) return money(amounts)
  let pence = 0
  const rest: Record<string, number> = {}
  for (const [currency, minor] of entries) {
    const price = MEMBERSHIP_PRICES[currency.toUpperCase() as CurrencyCode]
    if (price) pence += minor / price.ratePerGbp
    else rest[currency] = minor
  }
  if (pence === 0) return money(amounts)
  const pounds = `≈ ${money({ gbp: Math.round(pence) })}`
  return Object.keys(rest).length > 0 ? `${pounds} + ${money(rest)}` : pounds
}

/** Two sets of per-currency amounts as one. */
function sum(...sets: (Record<string, number> | null | undefined)[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const set of sets) {
    for (const [currency, n] of Object.entries(set ?? {})) out[currency] = (out[currency] ?? 0) + n
  }
  return out
}

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function duration(seconds: number): string {
  const s = Math.round(seconds)
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`
}

let regions: Intl.DisplayNames | null = null
function country(code: string): string {
  if (code.length !== 2) return code.toUpperCase() || '(unknown)'
  try {
    regions ??= new Intl.DisplayNames(['en-GB'], { type: 'region' })
    return regions.of(code.toUpperCase()) ?? code
  } catch {
    return code
  }
}

function planLabel(p: Metrics['members']['plans'][number]): string {
  if (p.lifetime) return 'Lifetime'
  if (p.source === 'app_store' || p.source === 'play_store') {
    const store = p.source === 'app_store' ? 'App Store' : 'Play Store'
    // The store's product id names its period: `…member.yearly`.
    if (/year|annual/i.test(p.priceId ?? '')) return `${store}, annual`
    if (/month/i.test(p.priceId ?? '')) return `${store}, monthly`
    return store
  }
  if (p.priceId && p.priceId === process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY) return 'Monthly'
  if (p.priceId && p.priceId === process.env.NEXT_PUBLIC_STRIPE_PRICE_ANNUAL) return 'Annual'
  return p.priceId ?? p.source
}

// --- pieces -------------------------------------------------------------------

export function Section({
  title,
  note,
  children,
}: {
  title: string
  note?: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  )
}

export function Tiles({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 @[20rem]:grid-cols-2 @[46rem]:grid-cols-4">
      {children}
    </div>
  )
}

/** One figure. `prior` adds how it moved against the window before. */
export function Tile({
  label,
  value,
  prior,
  now,
  sub,
}: {
  label: string
  value: string
  now?: number
  prior?: number
  sub?: string
}) {
  const change =
    now !== undefined && prior !== undefined && prior > 0
      ? Math.round(((now - prior) / prior) * 100)
      : null
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]">
        {value}
      </p>
      {(change !== null || sub) && (
        <p className="text-xs text-muted-foreground tabular-nums">
          {change !== null && (
            <span className="text-foreground/80">
              {change > 0 ? '▲' : change < 0 ? '▼' : ''} {Math.abs(change)}%
            </span>
          )}
          {change !== null && sub ? ' · ' : ''}
          {sub}
        </p>
      )}
    </div>
  )
}

export function Panel({
  title,
  children,
  className,
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4',
        className,
      )}
    >
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </div>
  )
}

export function Panels({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 @[52rem]:grid-cols-2">{children}</div>
}

function Note({ children }: { children: ReactNode }) {
  return <p className="px-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">{children}</p>
}

/** An outside service's part of the page, or the reason it is not there. */
function From<T>({
  source,
  name,
  waiting,
  children,
}: {
  source: Source<T> | undefined
  name: string
  waiting: 'loading' | 'failed'
  children: (data: T) => ReactNode
}) {
  if (!source) {
    return (
      <Note>{waiting === 'loading' ? `Reading ${name}…` : `${name} could not be reached.`}</Note>
    )
  }
  if (source.state === 'off') {
    return (
      <Note>
        {name} is not connected. Set{' '}
        <span className="font-mono text-xs text-foreground">{source.needs.join(', ')}</span> on the
        admin-stats function.
      </Note>
    )
  }
  if (source.state === 'error') {
    return (
      <Note>
        {name} refused: <span className="[overflow-wrap:anywhere]">{source.message}</span>
      </Note>
    )
  }
  return <>{children(source.data)}</>
}

const at = <T,>(source: Source<T> | undefined) =>
  source?.state === 'ok' ? `As of ${clock(source.at)}` : undefined

const searchRows = (rows: SearchRow[], name: (s: string) => string = (s) => s) =>
  rows.map((r) => ({
    name: name(r.name),
    n: r.clicks,
    note: `${num(r.impressions)} shown${r.position ? ` · pos ${r.position.toFixed(1)}` : ''}`,
  }))

function Retention({ all, weeks }: { all: Cohort; weeks: Cohort[] }) {
  // One hue, deeper for more: the share that came back.
  const cell = (back: number, base: number) => {
    const p = pct(back, base)
    return (
      <td className="p-0.5">
        <span
          className="flex min-h-8 items-center justify-center rounded-md px-2 tabular-nums"
          style={
            p === null
              ? undefined
              : {
                  background: `color-mix(in srgb, var(--color-pip) ${Math.round(p * 0.6)}%, transparent)`,
                }
          }
        >
          {p === null ? '' : `${p}%`}
        </span>
      </td>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[20rem] text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="px-2 py-1 text-left font-normal">Joined, week of</th>
            <th className="px-2 py-1 text-right font-normal">Accounts</th>
            <th className="px-2 py-1 font-normal">Day 1</th>
            <th className="px-2 py-1 font-normal">Day 7</th>
            <th className="px-2 py-1 font-normal">Day 30</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.week}>
              <td className="px-2 py-1 whitespace-nowrap">{w.week ? shortDate(w.week) : ''}</td>
              <td className="px-2 py-1 text-right tabular-nums">{num(w.size)}</td>
              {cell(w.back1, w.base1)}
              {cell(w.back7, w.base7)}
              {cell(w.back30, w.base30)}
            </tr>
          ))}
          <tr className="font-medium">
            <td className="px-2 py-1">All time</td>
            <td className="px-2 py-1 text-right tabular-nums">{num(all.size)}</td>
            {cell(all.back1, all.base1)}
            {cell(all.back7, all.base7)}
            {cell(all.back30, all.base30)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/** The rating spread: a column per 200 points, named by the band it starts in. */
function RatingSpread({ buckets }: { buckets: Metrics['rating']['buckets'] }) {
  if (buckets.length === 0)
    return <p className="text-sm text-muted-foreground">Nobody is rated yet.</p>
  const band = (rating: number) => {
    let name: string = RATING_BANDS[0].name
    for (const b of RATING_BANDS) if (rating >= b.min) name = b.name
    return name
  }
  return (
    <BarList
      rows={buckets.map((b) => ({
        name: `${num(b.from)} to ${num(b.from + 199)}`,
        n: b.n,
        note: band(b.from),
      }))}
      limit={20}
    />
  )
}

// --- the page -----------------------------------------------------------------

export function AdminView({
  days,
  onDays,
  onRefresh,
  busy,
  metrics,
  sources,
  sourcesState,
  rooms,
  onPlayers,
}: {
  days: Window
  onDays: (days: Window) => void
  onRefresh: () => void
  /** A reload is on its way: the page holds what it has, dimmed. */
  busy: boolean
  metrics: Metrics
  sources: Sources | null
  sourcesState: 'loading' | 'failed'
  rooms: Rooms | null
  /** Open the Players tab, where reports are dealt with. */
  onPlayers: () => void
}) {
  const { accounts, retention, members, play, rating, social, email } = metrics
  const span = `last ${WINDOW_LABEL[days]}`
  const before = `vs the ${WINDOW_LABEL[days]} before`
  const stripe = sources?.stripe.state === 'ok' ? sources.stripe.data : null
  // Memberships bought in the apps: Stripe never sees them, so their worth is
  // read from RevenueCat and added to Stripe's (admin-stats, `stores`).
  const stores = sources?.stores?.state === 'ok' ? sources.stores.data : null
  const storeMembers = members.plans
    .filter((p) => p.source !== 'stripe')
    .reduce((n, p) => n + p.n, 0)
  // Said on the tile, so a web-only figure is never read as the whole.
  const webOnly = storeMembers > 0 && !stores ? ' · Stripe only' : ''
  const planCounts = (s: NonNullable<typeof stripe>) =>
    Object.entries(sum(s.plans, stores?.plans)).map(([plan, n]) => `${num(n)} ${plan}`)
  const mrrNote = (s: NonNullable<typeof stripe>) =>
    [
      ...(Object.keys(sum(s.mrr, stores?.mrr)).length > 1 ? [money(sum(s.mrr, stores?.mrr))] : []),
      ...planCounts(s),
      ...(stores?.sandbox ? [`${num(stores.sandbox)} sandbox, not counted`] : []),
      ...(stores?.unpriced ? [`${num(stores.unpriced)} in the apps with no price`] : []),
    ].join(' · ') + webOnly
  const umami = sources?.umami.state === 'ok' ? sources.umami.data : null
  const gsc = sources?.searchConsole.state === 'ok' ? sources.searchConsole.data : null
  const thisWeek = rooms?.opened ? Object.entries(rooms.opened).sort().at(-1) : undefined
  const funnel: [keyof Metrics['accounts']['funnel'], string][] = [
    ['accounts', 'Made an account'],
    ['synced', 'Saved a profile'],
    ['handle', 'Has a public profile'],
    ['played', 'Has a game on the account'],
    ['rated', 'Has a Pip Rating'],
    ['friend', 'Has a friend'],
    ['member', 'Member'],
  ]

  return (
    <div className={cn('flex flex-col gap-10 transition-opacity', busy && 'opacity-60')}>
      <header className="flex flex-col gap-4 px-1">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Admin</h1>
          <p className="text-xs text-muted-foreground">
            Updated {clock(metrics.at)}. Days are UTC.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Period"
            className="grid w-full grid-cols-2 gap-1 rounded-2xl bg-foreground/[0.05] p-1 @[30rem]:w-auto @[30rem]:grid-cols-4"
          >
            {WINDOWS.map((w) => (
              <button
                key={w}
                type="button"
                role="tab"
                aria-selected={days === w}
                onClick={() => {
                  sound.play('tap')
                  onDays(w)
                }}
                className={cn(
                  'min-h-9 rounded-xl px-3 text-sm font-medium transition',
                  days === w
                    ? 'bg-foreground/[0.1] text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {WINDOW_LABEL[w]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              sound.play('tap')
              onRefresh()
            }}
            disabled={busy}
            className="flex min-h-11 items-center gap-2 rounded-2xl bg-foreground/[0.05] px-4 text-sm font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-60"
          >
            <RefreshCw className={cn('size-4', busy && 'animate-spin')} /> Refresh
          </button>
        </div>
      </header>

      <Section title="Overview">
        <Tiles>
          <Tile
            label="Accounts"
            value={num(accounts.total)}
            now={accounts.new}
            prior={accounts.newPrior}
            sub={`${num(accounts.new)} new, ${span}`}
          />
          <Tile
            label="Active accounts, 30 days"
            value={num(accounts.active30)}
            sub={`${num(accounts.active7)} in 7 days · ${num(accounts.active1)} today`}
          />
          <Tile
            label="Members"
            value={num(members.live)}
            sub={`${pctText(members.live, accounts.total)} of accounts`}
          />
          <Tile
            label="Monthly recurring revenue"
            value={stripe ? estimate(sum(stripe.mrr, stores?.mrr)) : '…'}
            sub={
              stripe
                ? `${planCounts(stripe).join(' · ')}${webOnly} · a yearly plan counts a twelfth`
                : 'From Stripe and the stores'
            }
          />
          <Tile
            label={`Subscriptions paid, ${span}`}
            value={
              stripe?.invoiced || stores?.paid ? estimate(sum(stripe?.invoiced, stores?.paid)) : '…'
            }
            sub={
              stripe?.invoiced && stores?.paid
                ? 'Yearly plans in full, before fees'
                : 'Yearly plans in full · not every source counted'
            }
          />
          <Tile
            label={`Visitors, ${span}`}
            value={umami ? num(umami.totals.visitors) : '…'}
            now={umami?.totals.visitors}
            prior={umami?.prior.visitors}
            sub={umami?.now != null ? `${num(umami.now)} here now` : undefined}
          />
          <Tile
            label={`Google clicks, ${span}`}
            value={gsc ? num(gsc.totals.clicks) : '…'}
            now={gsc?.totals.clicks}
            prior={gsc?.prior.clicks}
          />
          <Tile
            label={`Hands on accounts, ${span}`}
            value={num(play.hands)}
            now={play.hands}
            prior={play.handsPrior}
          />
          <Tile
            label="Hands played, all time"
            value={rooms?.hands ? num(totalHands(rooms.hands)) : '…'}
            sub={
              rooms?.hands
                ? `${num(rooms.hands.ai)} against Pip · ${num(rooms.hands.people)} against people`
                : undefined
            }
          />
        </Tiles>
      </Section>

      <Section title="Growth" note={before}>
        <Panels>
          <Panel title="New accounts">
            <TimeChart
              kind="bars"
              rows={accounts.daily}
              series={[{ key: 'new', label: 'New accounts' }]}
            />
          </Panel>
          <Panel title="Accounts">
            <TimeChart rows={accounts.daily} series={[{ key: 'total', label: 'Accounts' }]} />
          </Panel>
          <Panel title="How far accounts get">
            <BarList
              rows={funnel.map(([key, label]) => ({
                name: label,
                n: accounts.funnel[key],
                note: pctText(accounts.funnel[key], accounts.funnel.accounts),
              }))}
            />
          </Panel>
          <Panel title="Signed up with">
            <BarList
              rows={accounts.providers.map((p) => ({
                name:
                  p.provider === 'email'
                    ? 'Email'
                    : p.provider[0].toUpperCase() + p.provider.slice(1),
                n: p.n,
                note: `${num(p.new)} new`,
              }))}
            />
          </Panel>
        </Panels>
      </Section>

      <Section
        title="Retention"
        note="Share of accounts seen again that many days after joining, or later"
      >
        <Tiles>
          <Tile
            label="Back after a day"
            value={pctText(retention.all.back1, retention.all.base1)}
            sub={`${num(retention.all.back1)} of ${num(retention.all.base1)}`}
          />
          <Tile
            label="Back after a week"
            value={pctText(retention.all.back7, retention.all.base7)}
            sub={`${num(retention.all.back7)} of ${num(retention.all.base7)}`}
          />
          <Tile
            label="Back after 30 days"
            value={pctText(retention.all.back30, retention.all.base30)}
            sub={`${num(retention.all.back30)} of ${num(retention.all.base30)}`}
          />
          <Tile
            label="Active this week"
            value={pctText(accounts.active7, accounts.total)}
            sub={`${num(accounts.active7)} of ${num(accounts.total)} accounts`}
          />
        </Tiles>
        <Panel title="By the week they joined">
          <Retention all={retention.all} weeks={retention.weeks} />
        </Panel>
      </Section>

      <Section title="Members" note={at(sources?.stripe)}>
        <Tiles>
          <Tile
            label="Members"
            value={num(members.live)}
            sub={
              members.granted
                ? `${num(members.lifetime)} lifetime · ${num(members.granted)} granted, not counted`
                : `${num(members.lifetime)} lifetime`
            }
          />
          <Tile label="Cancelling at period end" value={num(members.cancelling)} />
          <Tile label="Payment failing" value={num(members.pastDue)} />
          <Tile label="Lapsed" value={num(members.lapsed)} />
        </Tiles>
        <From source={sources?.stripe} name="Stripe" waiting={sourcesState}>
          {(s) => (
            <Tiles>
              <Tile
                label="Monthly recurring revenue"
                value={estimate(sum(s.mrr, stores?.mrr))}
                sub={mrrNote(s)}
              />
              <Tile
                label={`Subscriptions started, ${span}`}
                value={num(s.joinedCount)}
                sub={`${num(s.leftCount)} ended`}
              />
              <Tile
                label={`Paid through Stripe, ${span}`}
                value={s.invoiced ? money(s.invoiced) : 'n/a'}
                sub={s.invoiced ? undefined : 'The key cannot read invoices'}
              />
              <Tile
                label={`Paid in the apps, ${span}`}
                value={stores?.paid ? money(stores.paid) : 'n/a'}
                sub={
                  stores?.paid ? 'A yearly plan in full, when paid' : 'The stores have not answered'
                }
              />
              <Tile
                label="Lifetime sales"
                value={money(s.lifetime.all)}
                sub={`${num(s.lifetime.count)} sold · ${num(s.lifetime.countWindow)} in the ${span}`}
              />
            </Tiles>
          )}
        </From>
        <Panel title="Members by plan">
          <BarList
            rows={members.plans.map((p) => ({ name: planLabel(p), n: p.n }))}
            empty="No members yet."
          />
        </Panel>
      </Section>

      <Section
        title="Play"
        note={play.first ? `Games kept on accounts since ${shortDate(play.first)}` : undefined}
      >
        <Tiles>
          <Tile
            label={`Games, ${span}`}
            value={num(play.games)}
            now={play.games}
            prior={play.gamesPrior}
          />
          <Tile
            label={`Hands, ${span}`}
            value={num(play.hands)}
            now={play.hands}
            prior={play.handsPrior}
          />
          <Tile
            label={`Accounts that played, ${span}`}
            value={num(play.players)}
            now={play.players}
            prior={play.playersPrior}
            sub={`${num(play.multiplayerPlayers)} in multiplayer`}
          />
          <Tile
            label="Rooms opened this week"
            value={thisWeek ? num(thisWeek[1].member + thisWeek[1].free) : '…'}
            sub={
              thisWeek
                ? `${num(thisWeek[1].member)} by members · ${num(thisWeek[1].free)} free`
                : undefined
            }
          />
        </Tiles>
        <Panels>
          <Panel title="Games by kind">
            <TimeChart
              kind="bars"
              rows={play.daily as unknown as Row[]}
              series={GAME_KINDS.map((k) => ({ key: k, label: KIND_LABEL[k] }))}
            />
          </Panel>
          <Panel title="Accounts playing each day">
            <TimeChart
              rows={play.daily as unknown as Row[]}
              series={[{ key: 'players', label: 'Accounts' }]}
            />
          </Panel>
        </Panels>
      </Section>

      <Section title="Pip Rating">
        <Tiles>
          <Tile
            label="Rated players"
            value={num(rating.rated)}
            sub={`${num(rating.active)} moved, ${span}`}
          />
          <Tile
            label="Median rating"
            value={rating.median === null ? 'n/a' : num(Math.round(rating.median))}
          />
          <Tile label="Highest rating" value={rating.top === null ? 'n/a' : num(rating.top)} />
          <Tile
            label="Hidden or flagged"
            value={num(rating.hidden + rating.flagged)}
            sub={`${num(rating.flagged)} flagged`}
          />
        </Tiles>
        <Panel title="Players by rating">
          <RatingSpread buckets={rating.buckets} />
        </Panel>
      </Section>

      <Section title="Traffic" note={at(sources?.umami) ?? 'Umami'}>
        <From source={sources?.umami} name="Umami" waiting={sourcesState}>
          {(u) => (
            <>
              <Tiles>
                <Tile
                  label="Visitors"
                  value={num(u.totals.visitors)}
                  now={u.totals.visitors}
                  prior={u.prior.visitors}
                />
                <Tile
                  label="Views"
                  value={num(u.totals.views)}
                  now={u.totals.views}
                  prior={u.prior.views}
                />
                <Tile
                  label="Bounce rate"
                  value={pctText(u.totals.bounces, u.totals.visits)}
                  sub={`${num(u.totals.visits)} visits`}
                />
                <Tile
                  label="Time per visit"
                  value={u.totals.visits ? duration(u.totals.seconds / u.totals.visits) : 'n/a'}
                  sub={u.now != null ? `${num(u.now)} here now` : undefined}
                />
              </Tiles>
              <Panel title="Visitors and views">
                <TimeChart
                  rows={u.daily}
                  series={[
                    { key: 'visitors', label: 'Visitors' },
                    { key: 'views', label: 'Views' },
                  ]}
                />
              </Panel>
              <Panels>
                <Panel title="Pages">
                  <BarList rows={u.paths} />
                </Panel>
                <Panel title="Referrers">
                  <BarList rows={u.referrers} empty="No referrers." />
                </Panel>
                <Panel title="Countries">
                  <BarList rows={u.countries.map((c) => ({ ...c, name: country(c.name) }))} />
                </Panel>
                <Panel title="Events">
                  <BarList rows={u.events} />
                </Panel>
              </Panels>
            </>
          )}
        </From>
      </Section>

      <Section
        title="Google Search"
        note={gsc ? `To ${shortDate(gsc.until)}, ${before}` : 'Search Console'}
      >
        <From source={sources?.searchConsole} name="Search Console" waiting={sourcesState}>
          {(g) => (
            <>
              <Tiles>
                <Tile
                  label="Clicks"
                  value={num(g.totals.clicks)}
                  now={g.totals.clicks}
                  prior={g.prior.clicks}
                />
                <Tile
                  label="Impressions"
                  value={num(g.totals.impressions)}
                  now={g.totals.impressions}
                  prior={g.prior.impressions}
                />
                <Tile label="Click-through rate" value={`${(g.totals.ctr * 100).toFixed(1)}%`} />
                <Tile
                  label="Average position"
                  value={g.totals.position.toFixed(1)}
                  sub={g.prior.position ? `${g.prior.position.toFixed(1)} before` : undefined}
                />
              </Tiles>
              <Panels>
                <Panel title="Clicks">
                  <TimeChart rows={g.daily} series={[{ key: 'clicks', label: 'Clicks' }]} />
                </Panel>
                <Panel title="Impressions">
                  <TimeChart
                    rows={g.daily}
                    series={[{ key: 'impressions', label: 'Impressions' }]}
                  />
                </Panel>
                <Panel title="Queries">
                  <BarList rows={searchRows(g.queries)} empty="No queries." />
                </Panel>
                <Panel title="Pages">
                  <BarList
                    rows={searchRows(g.pages, (url) => url.replace(/^https?:\/\/[^/]+/, '') || '/')}
                  />
                </Panel>
                <Panel title="Countries">
                  <BarList rows={searchRows(g.countries, (c) => c.toUpperCase())} />
                </Panel>
                <Panel title="Devices">
                  <BarList
                    rows={searchRows(
                      g.devices,
                      (d) => d[0].toUpperCase() + d.slice(1).toLowerCase(),
                    )}
                  />
                </Panel>
              </Panels>
            </>
          )}
        </From>
      </Section>

      <Section title="Bing" note={at(sources?.bing) ?? 'Bing Webmaster Tools'}>
        <From source={sources?.bing} name="Bing" waiting={sourcesState}>
          {(b) => (
            <>
              <Tiles>
                <Tile
                  label="Clicks"
                  value={num(b.totals.clicks)}
                  now={b.totals.clicks}
                  prior={b.prior.clicks}
                />
                <Tile
                  label="Impressions"
                  value={num(b.totals.impressions)}
                  now={b.totals.impressions}
                  prior={b.prior.impressions}
                />
              </Tiles>
              <Panels>
                <Panel title="Clicks">
                  <TimeChart rows={b.daily} series={[{ key: 'clicks', label: 'Clicks' }]} />
                </Panel>
                <Panel title="Queries">
                  <BarList rows={searchRows(b.queries)} empty="No queries." />
                </Panel>
              </Panels>
            </>
          )}
        </From>
      </Section>

      <Section
        title="App Store"
        note={
          sources?.appStore.state === 'ok' ? `To ${shortDate(sources.appStore.data.until)}` : 'iOS'
        }
      >
        <From source={sources?.appStore} name="App Store Connect" waiting={sourcesState}>
          {(a) => (
            <>
              <Tiles>
                <Tile label="Downloads" value={num(a.totals.downloads)} />
                <Tile label="Downloaded again" value={num(a.totals.redownloads)} />
                <Tile label="Store page views" value={num(a.totals.pageViews)} />
                <Tile label="Seen in the store" value={num(a.totals.impressions)} />
              </Tiles>
              <Panels>
                <Panel title="Downloads">
                  <TimeChart
                    kind="bars"
                    rows={a.daily}
                    series={[{ key: 'downloads', label: 'Downloads' }]}
                  />
                </Panel>
                <Panel title="Seen in the store">
                  <TimeChart
                    kind="bars"
                    rows={a.daily}
                    series={[{ key: 'impressions', label: 'Seen in the store' }]}
                  />
                </Panel>
              </Panels>
            </>
          )}
        </From>
      </Section>

      <Section title="X" note="Posts from the last 30 days">
        <From source={sources?.x} name="X" waiting={sourcesState}>
          {(x) => (
            <>
              <Tiles>
                <Tile
                  label="Impressions"
                  value={num(x.totals.impressions)}
                  sub={`${num(x.totals.posts)} posts`}
                />
                <Tile label="Link clicks" value={num(x.totals.linkClicks)} />
                <Tile
                  label="Likes"
                  value={num(x.totals.likes)}
                  sub={`${num(x.totals.reposts)} reposts · ${num(x.totals.replies)} replies`}
                />
                <Tile
                  label="Followers"
                  value={x.followers === null ? 'n/a' : num(x.followers)}
                  sub={`@${x.account}`}
                />
              </Tiles>
              <Panel title="Posts by impressions">
                {x.posts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No posts in the last 30 days.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-foreground/[0.07]">
                    {x.posts.map((p) => (
                      <li key={p.url} className="flex flex-col gap-1 py-2.5 text-sm">
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="[overflow-wrap:anywhere] hover:underline"
                        >
                          {p.text}
                        </a>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {shortDate(p.at)} · {num(p.impressions)} impressions · {num(p.likes)}{' '}
                          likes
                          {p.linkClicks !== null ? ` · ${num(p.linkClicks)} link clicks` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </>
          )}
        </From>
      </Section>

      <Section title="Friends, email and reports">
        <Tiles>
          <Tile
            label="Friendships"
            value={num(social.friendships)}
            sub={`${num(social.newFriendships)} new, ${span} · ${num(social.pending)} waiting`}
          />
          <Tile
            label={`Challenges and invites, ${span}`}
            value={num((social.notifications.challenge ?? 0) + (social.notifications.invite ?? 0))}
            sub={`${num(social.notifications['friend-request'] ?? 0)} friend requests`}
          />
          <Tile
            label="Weekly summary by email"
            value={num(email.digest)}
            sub={`${num(email.sentDigest)} sent in 7 days`}
          />
          <Tile
            label="Streak reminder by email"
            value={num(email.reminder)}
            sub={`${num(email.sentReminder)} sent in 7 days · ${num(email.sentWelcome)} welcomes`}
          />
        </Tiles>
        <Panel title={`Open reports (${num(social.openReports)})`}>
          <p className="text-sm text-muted-foreground">
            {num(social.blocks)} blocks · {num(social.flaggedProfiles)} hidden profiles.{' '}
            <button
              type="button"
              onClick={onPlayers}
              className="text-foreground underline-offset-4 hover:underline"
            >
              Deal with them in Players
            </button>
          </p>
        </Panel>
      </Section>
    </div>
  )
}
