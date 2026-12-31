'use client'

// The admin panel's Players tab, network half (docs/admin.md → Players):
// reports, names the word filter refuses, looking an account up, and what the
// team can do about one. A flagged account is hidden, not banned. Every
// call is a function in 20261216120000_admin_moderation.sql, or
// 20261231225450_admin_grant_membership.sql for giving a membership, that
// refuses a caller without the `team` badge.

import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/sync/client'

/** The untyped client: these functions are newer than the generated types. */
async function client(): Promise<SupabaseClient | null> {
  return (await getSupabase()) as unknown as SupabaseClient | null
}

export interface Report {
  id: number
  at: string
  reason: string
  note: string | null
  /** Null for a report made from a profile, outside any room. */
  room: string | null
  resolved: boolean
  reporterId: string
  reporter: string | null
  reportedId: string
  reported: string | null
  reportedName: string | null
  /** The reported account is flagged now. */
  flagged: boolean
  /** Open reports about the same player, this one included. */
  openAgainst: number
}

export interface Found {
  id: string
  email: string | null
  created: string
  handle: string | null
  /** The name the device syncs, which the leaderboard and the tables show. */
  name: string | null
  flagged: boolean
  suspended: boolean
  openReports: number
  /** From `admin_names()` only: the text the word filter refused. */
  said?: string
}

/** A report as one account's page lists it: `other` is the other side. */
export interface PlayerReport {
  id: number
  at: string
  reason: string
  note: string | null
  room: string | null
  resolved: boolean
  otherId: string
  other: string | null
}

export interface BlockRow {
  id: string
  handle: string | null
  at: string
}

export interface Player {
  id: string
  email: string | null
  providers: string[]
  created: string
  lastSignIn: string | null
  lastSeen: string | null
  suspended: boolean
  team: boolean
  /** Hidden everywhere: leaderboard, search, profile, the open tables list. */
  flagged: boolean
  /** The name the device syncs: what the leaderboard and the tables take. */
  syncedName: string | null
  profile: {
    handle: string
    name: string
    bio: string
    searchable: boolean
    badges: string[]
  } | null
  membership: {
    status: string
    source: string
    lifetime: boolean
    until: string | null
    cancelling: boolean
    live: boolean
    /** Given by Team Pip, not paid for. */
    granted: boolean
  } | null
  rating: {
    /** The name on the leaderboard row. */
    name: string
    rating: number
    peak: number
    decisions: number
    /** The player's own choice to stay off the leaderboard. */
    hiddenByPlayer: boolean
    /** Off the leaderboard: the account's flag, or the cheat check's. */
    flagged: boolean
    updated: string
    /** Submissions the rating function refused. */
    rejected: number
  } | null
  play: { games: number; hands: number; last: string | null; multiplayer: number }
  social: {
    friends: number
    reportsAgainst: number
    openAgainst: number
    reporters: number
    reportsMade: number
    blockedBy: number
    blocks: number
  }
  reportsAgainst: PlayerReport[]
  reportsMade: PlayerReport[]
  blockedBy: BlockRow[]
  blocks: BlockRow[]
  log: { id: number; at: string; action: string; note: string | null; by: string | null }[]
}

export type Action =
  | 'flag'
  | 'unflag'
  | 'clear-bio'
  | 'reset-handle'
  | 'resolve-reports'
  | 'suspend'
  | 'restore'

/** How long a membership is given for. */
type GrantLength = 'month' | 'year' | 'life'

async function read<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  const sb = await client()
  if (!sb) return null
  const { data, error } = await sb.rpc(fn, args)
  return error ? null : (data as T)
}

/** Null when it could not be read (offline, or not on the team). */
export const loadReports = (resolved: boolean) =>
  read<Report[]>('admin_reports', { p_resolved: resolved })

/** Accounts saying something the word filter refuses, unflagged ones first. */
export const loadNames = () => read<Found[]>('admin_names', {})

export const findPlayers = (query: string) =>
  read<Found[]>('admin_find_players', { p_query: query })

export async function loadPlayer(id: string): Promise<Player | 'missing' | null> {
  const sb = await client()
  if (!sb) return null
  const { data, error } = await sb.rpc('admin_player', { p_user: id })
  if (error) return null
  return (data as Player | null) ?? 'missing'
}

/** What went wrong, in words, or null when it worked. */
async function write(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const sb = await client()
  if (!sb) return 'Pip could not be reached.'
  const { error } = await sb.rpc(fn, args)
  if (!error) return null
  if (error.code === '42501') return 'This is for Team Pip.'
  if (error.message === 'team-member') return 'A Team Pip account cannot be suspended.'
  if (error.message === 'not-found') return 'That account is gone.'
  if (error.message === 'paying') return 'They are already paying for a membership.'
  if (error.message === 'payment-pending')
    return 'Their last payment failed and is being retried. That has to be settled or cancelled first.'
  if (error.message === 'for-life') return 'They are already a member for life.'
  if (error.message === 'not-granted') return 'They have no given membership to end.'
  return 'That did not go through.'
}

export const resolveReport = (id: number, resolved: boolean) =>
  write('admin_resolve_report', { p_id: id, p_resolved: resolved })

export const act = (user: string, action: Action, note: string) =>
  write('admin_act', { p_user: user, p_action: action, p_note: note })

/** Give a membership. A month or a year is added to one already given. */
export const grantMembership = (user: string, length: GrantLength, note: string) =>
  write('admin_grant_membership', { p_user: user, p_length: length, p_note: note })

/** End a membership that was given. The server refuses one that is paid for. */
export const endGrant = (user: string, note: string) =>
  write('admin_end_grant', { p_user: user, p_note: note })
