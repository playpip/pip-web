'use client'

// The admin panel's Financials tab, network half (docs/admin.md →
// Financials): what Pip costs to run and what it brings in, kept in
// `finance_lines`. Every call is a function in 20261217120000_admin_finance.sql
// that refuses a caller without the `team` badge. The sums are in
// `financeMaths.ts`.

import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/sync/client'
import type { Line } from './financeMaths'

/** The untyped client: these functions are newer than the generated types. */
async function client(): Promise<SupabaseClient | null> {
  return (await getSupabase()) as unknown as SupabaseClient | null
}

/** A line as the form gives it: no id until it is saved. */
export type Draft = Omit<Line, 'id'>

/** Null when it could not be read (offline, or not on the team). */
export async function loadFinance(): Promise<Line[] | null> {
  const sb = await client()
  if (!sb) return null
  const { data, error } = await sb.rpc('admin_finance')
  return error ? null : (data as Line[])
}

const PROBLEM: Record<string, string> = {
  name: 'Give it a name.',
  amount: 'The amount needs to be more than nothing, in pounds.',
  months: 'The months need to be a year and a month, and the last no earlier than the first.',
  'not-found': 'That line is gone.',
}

/** What went wrong, in words, or null when it worked. */
async function write(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const sb = await client()
  if (!sb) return 'Pip could not be reached.'
  const { error } = await sb.rpc(fn, args)
  if (!error) return null
  if (error.code === '42501') return 'This is for Team Pip.'
  return PROBLEM[error.message] ?? 'That did not go through.'
}

/** Add a line (`id` null) or change the one with that id. */
export const saveLine = (id: number | null, line: Draft) =>
  write('admin_finance_save', { p_id: id, p_line: line })

export const deleteLine = (id: number) => write('admin_finance_delete', { p_id: id })
