'use client'

// The admin panel's network half (docs/admin.md). Team Pip only, and the
// server is what says so: `admin_metrics()` and the `admin-stats` function both
// refuse a caller without the `team` badge. Hiding the link is a courtesy.
//
//   metrics   what the database holds (supabase/migrations/20261207180000_admin.sql)
//   sources   Umami, Search Console, Bing, Stripe, the App Store and X
//             (supabase/functions/admin-stats)
//   rooms     the hands-played count and rooms opened, from the room server

import type { SupabaseClient } from '@supabase/supabase-js'
import type { HandCount } from '@/lib/handCount'
import type { RoomsOpened } from '@/lib/multiplayer/roomsOpened'
import { getSupabase } from '@/lib/sync/client'
import { useSocial } from '@/store/social'

/** The untyped client: these functions are newer than the generated types. */
async function client(): Promise<SupabaseClient | null> {
  return (await getSupabase()) as unknown as SupabaseClient | null
}

export const WINDOWS = [7, 30, 90, 365] as const
export type Window = (typeof WINDOWS)[number]

export interface Cohort {
  week?: string
  size: number
  base1: number
  back1: number
  base7: number
  back7: number
  base30: number
  back30: number
}

export const GAME_KINDS = ['cash', 'tournament', 'private', 'open', 'slow'] as const
export type GameKind = (typeof GAME_KINDS)[number]

export type PlayDay = { day: string; games: number; hands: number; players: number } & Record<
  GameKind,
  number
>

export interface Metrics {
  days: number
  since: string
  at: string
  accounts: {
    total: number
    new: number
    newPrior: number
    active1: number
    active7: number
    active30: number
    daily: { day: string; new: number; total: number }[]
    providers: { provider: string; n: number; new: number }[]
    funnel: Record<
      'accounts' | 'synced' | 'handle' | 'played' | 'rated' | 'friend' | 'member',
      number
    >
  }
  retention: { all: Cohort; weeks: Cohort[] }
  members: {
    /** Paying members. A row granted by hand is in `granted` and nowhere else. */
    live: number
    /** Live rows with no purchase behind them. Absent before the migration that adds it. */
    granted?: number
    lifetime: number
    cancelling: number
    pastDue: number
    lapsed: number
    changed: number
    plans: { source: string; lifetime: boolean; priceId: string | null; n: number }[]
  }
  play: {
    first: string | null
    games: number
    gamesPrior: number
    hands: number
    handsPrior: number
    players: number
    playersPrior: number
    multiplayerPlayers: number
    daily: PlayDay[]
  }
  rating: {
    rated: number
    hidden: number
    flagged: number
    median: number | null
    top: number | null
    active: number
    buckets: { from: number; n: number }[]
  }
  social: {
    friendships: number
    pending: number
    newFriendships: number
    blocks: number
    flaggedProfiles: number
    notifications: Record<string, number>
    openReports: number
    reports: {
      id: number
      at: string
      reason: string
      note: string | null
      room: string
      reporter: string | null
      reported: string | null
    }[]
  }
  email: {
    digest: number
    reminder: number
    sentWelcome: number
    sentReminder: number
    sentDigest: number
    pushWaiting: number
  }
}

/** One outside service's answer: there, not connected yet, or failing. */
export type Source<T> =
  | { state: 'ok'; at: string; data: T }
  | { state: 'off'; needs: string[] }
  | { state: 'error'; message: string }

export interface Named {
  name: string
  n: number
}

export interface SearchRow {
  name: string
  clicks: number
  impressions: number
  ctr?: number
  position?: number
}

type Money = Record<string, number>

export interface Umami {
  totals: { views: number; visitors: number; visits: number; bounces: number; seconds: number }
  prior: Umami['totals']
  now: number | null
  daily: { day: string; views: number; visitors: number }[]
  paths: Named[]
  referrers: Named[]
  countries: Named[]
  events: Named[]
}

export interface SearchConsole {
  until: string
  totals: { clicks: number; impressions: number; ctr: number; position: number }
  prior: SearchConsole['totals']
  daily: { day: string; clicks: number; impressions: number }[]
  queries: SearchRow[]
  pages: SearchRow[]
  countries: SearchRow[]
  devices: SearchRow[]
}

export interface Bing {
  totals: { clicks: number; impressions: number }
  prior: Bing['totals']
  daily: { day: string; clicks: number; impressions: number }[]
  queries: SearchRow[]
  pages: SearchRow[]
}

export interface Stripe {
  active: number
  pastDue: number
  cancelling: number
  plans: Record<string, number>
  mrr: Money
  /** The same worth in each month, `YYYY-MM`. Absent until admin-stats is redeployed. */
  byMonth?: Record<string, Money>
  joined: Record<string, number>
  left: Record<string, number>
  joinedCount: number
  leftCount: number
  invoiced: Money | null
  /** What was paid in each month, in full. Null if the key cannot read invoices. */
  paidByMonth?: Record<string, Money> | null
  lifetime: { count: number; countWindow: number; all: Money; window: Money }
}

/** Memberships bought in the apps, priced through RevenueCat. */
export interface Stores {
  /** Paying subscriptions: what `mrr` adds up. */
  active: number
  /** Sandbox and TestFlight purchases: members, and no money. */
  sandbox: number
  /** Live with no price to count: a free trial, or a refund. */
  unpriced: number
  plans: Record<string, number>
  mrr: Money
  /** The same worth in each month, `YYYY-MM`. Absent until admin-stats is redeployed. */
  byMonth?: Record<string, Money>
  /** What was paid in the window, in full when it was paid. Absent until admin-stats is redeployed. */
  paid?: Money
  /** The same, in each month it was paid. */
  paidByMonth?: Record<string, Money>
}

export interface AppStore {
  until: string
  totals: {
    downloads: number
    redownloads: number
    impressions: number
    pageViews: number
    sessions: number
  }
  daily: ({ day: string } & AppStore['totals'])[]
}

export interface XPosts {
  account: string
  followers: number | null
  totals: {
    posts: number
    impressions: number
    likes: number
    reposts: number
    replies: number
    linkClicks: number
  }
  posts: {
    url: string
    at: string
    reply: boolean
    text: string
    impressions: number
    likes: number
    reposts: number
    replies: number
    linkClicks: number | null
  }[]
}

export interface Sources {
  umami: Source<Umami>
  searchConsole: Source<SearchConsole>
  bing: Source<Bing>
  stripe: Source<Stripe>
  stores: Source<Stores>
  appStore: Source<AppStore>
  x: Source<XPosts>
}

export interface Rooms {
  hands: HandCount | null
  opened: Record<string, RoomsOpened> | null
}

export type Loaded<T> = { ok: true; value: T } | { ok: false; problem: 'team' | 'offline' }

export async function loadMetrics(days: Window): Promise<Loaded<Metrics>> {
  const sb = await client()
  if (!sb) return { ok: false, problem: 'offline' }
  const { data, error } = await sb.rpc('admin_metrics', { p_days: days })
  if (error) return { ok: false, problem: error.code === '42501' ? 'team' : 'offline' }
  return { ok: true, value: data as Metrics }
}

export async function loadSources(days: Window, refresh = false): Promise<Sources | null> {
  const sb = await client()
  if (!sb) return null
  const { data, error } = await sb.functions.invoke<Sources>('admin-stats', {
    body: { days, refresh },
  })
  return error || !data ? null : data
}

const ROOMS_URL = process.env.NEXT_PUBLIC_ROOMS_URL?.replace(/\/$/, '')

export async function loadRooms(): Promise<Rooms> {
  if (!ROOMS_URL) return { hands: null, opened: null }
  const get = <T>(path: string) =>
    fetch(`${ROOMS_URL}${path}`)
      .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
      .catch(() => null)
  const [hands, opened] = await Promise.all([
    get<HandCount>('/hands'),
    get<Record<string, RoomsOpened>>('/rooms-opened'),
  ])
  return { hands, opened }
}

/**
 * Is the signed-in player on Team Pip, by the badge on their own profile, which
 * the social store has already read. `null` until that has arrived. For showing
 * the link and nothing more: the server checks again before it answers.
 */
export function useTeam(): boolean | null {
  return useSocial((s) => (s.me === undefined ? null : Boolean(s.me?.badges.includes('team'))))
}
