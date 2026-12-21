// One thing to work on, and whether it is getting better (Will, 2026-12-21).
//
// **Why it exists.** The report was built from career totals, so it read the
// same on Friday as it had on Monday, and a player who had changed how they
// play could not see it. There was nothing to come back for. So the report
// now leads with one finding, the focus, and under it the same number counted
// only over the play **since** the focus was set, beside what it was before.
//
// **How it is counted.** Every finding that is a rate carries its two counts
// (`Leak.counts`). When a finding becomes the focus, the counts as they stood
// are kept. Later, the difference between the counts now and the counts then
// is the rate since. Nothing is estimated and nothing is stored but two
// numbers and a day.
//
// **It waits for a sample.** Under `FOCUS_MIN_SAMPLE` it says how many more
// are needed and no rate, for the reason `lib/deepCoach` says nothing under
// 120 hands. This does ask for more play before it can answer, which the
// report's old rule forbade; Will relaxed that rule for this.
//
// **The focus stays until its finding leaves the report.** It does not move
// to a worse finding that turns up meanwhile: one thing at a time is the
// point. When its finding is gone, the next one is the report's top finding
// that has counts.
//
// Pure and storage-free. The record lives on the persisted profile (`focus`).

import type { DeepRead, Leak } from '@/lib/deepCoach'

/** How much play since the focus was set before a rate is shown. */
export const FOCUS_MIN_SAMPLE = 20

/** The focus: which finding, since when, and the counts as they stood then. */
export interface FocusRecord {
  /** The finding's id, e.g. "cannot-fold". */
  id: string
  /** UTC day key it was set on, e.g. "2026-12-21". */
  since: string
  hit: number
  of: number
}

/** The finding the record names, if the report still has it and can count it. */
export function focusLeak(record: FocusRecord | null | undefined, read: DeepRead): Leak | null {
  if (!record) return null
  return read.leaks.find((leak) => leak.id === record.id && leak.counts) ?? null
}

/**
 * The focus as it should stand for this report: the record kept, while its
 * finding is still there, or a new one on the top finding that has counts.
 * Null when the report has nothing that can be counted.
 */
export function pickFocus(
  record: FocusRecord | null | undefined,
  read: DeepRead,
  today: string,
): FocusRecord | null {
  if (record && focusLeak(record, read)) return record
  const next = read.leaks.find((leak) => leak.counts)
  if (!next?.counts) return null
  return { id: next.id, since: today, hit: next.counts.hit, of: next.counts.of }
}

export type FocusProgress =
  /** Not enough play since it was set: how many more of the counted thing. */
  | { state: 'early'; more: number }
  /** The rate before it was set, the rate since, and whether that is better. */
  | { state: 'measured'; before: number; since: number; sample: number; better: boolean }

/** How the focus is going, from the record and the finding as it stands now. */
export function focusProgress(record: FocusRecord, leak: Leak): FocusProgress | null {
  if (!leak.counts || record.of <= 0) return null
  const sample = leak.counts.of - record.of
  // Counts that went backwards are another device's older profile: say nothing.
  if (sample < 0) return null
  if (sample < FOCUS_MIN_SAMPLE) return { state: 'early', more: FOCUS_MIN_SAMPLE - sample }
  const before = record.hit / record.of
  const since = Math.min(1, Math.max(0, (leak.counts.hit - record.hit) / sample))
  const better = leak.counts.better === 'lower' ? since < before : since > before
  return { state: 'measured', before, since, sample, better }
}

/**
 * Two devices' records, merged for sync: the one set earlier stands, so the
 * progress already counted is kept. A malformed record is no record.
 */
export function mergeFocus(left: unknown, right: unknown): FocusRecord | null {
  const a = isFocusRecord(left) ? left : null
  const b = isFocusRecord(right) ? right : null
  if (!a) return b
  if (!b) return a
  return a.since <= b.since ? a : b
}

/** Is this a well-formed record? A synced row is not this store's output. */
export function isFocusRecord(value: unknown): value is FocusRecord {
  if (!value || typeof value !== 'object') return false
  const r = value as Record<string, unknown>
  return (
    typeof r.id === 'string' &&
    typeof r.since === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.since) &&
    typeof r.hit === 'number' &&
    typeof r.of === 'number' &&
    Number.isFinite(r.hit) &&
    Number.isFinite(r.of)
  )
}
