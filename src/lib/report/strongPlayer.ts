// How close somebody plays to a strong player, in three numbers (Will,
// 2026-12-23): how many hands they play, how many they raise before the flop,
// and whether they bet or just call.
//
// **Why it exists.** Somebody can price their calls well, rate well for it, and
// still lose by playing most hands and almost never raising. The rating grades
// one decision at a time and cannot say that; anybody who watched them for an
// hour could. This is that hour.
//
// **Where the ranges come from.** Pip's two hardest tables (Vegas and the Main
// Event), measured on these same counters over whole tournaments on
// 2026-12-23: they play 27% to 30% of hands, raise 18% to 21% and bet or raise
// 67% to 68% of the time they put chips in. The usual ranges quoted for a solid
// six-handed player are 22% to 28% played and 17% to 23% raised
// (scripts/ai-stats). Each range here holds both, with room for small tables,
// where everybody plays more hands.
//
// Pure: the counts come from the profile, and nothing is estimated.

import type { LeakMetric } from '@/lib/deepCoach'
import type { SeatStats } from '@/lib/reads'

/** Where a strong player sits. The report's strengths read these too. */
export const STRONG = {
  played: [0.2, 0.35],
  raised: [0.14, 0.26],
  betting: [0.5, 0.72],
} as const satisfies Record<string, readonly [number, number]>

/** Hands counted before the raise rate is shown: it started counting later than the rest. */
export const STRONG_MIN_HANDS = 60
/** Bets, raises and calls before the betting rate is shown. */
export const STRONG_MIN_ACTIONS = 40

export type StrongId = keyof typeof STRONG

export interface StrongRow {
  id: StrongId
  /** The number against a strong player's range, or null while it is too early to say. */
  metric: LeakMetric | null
  /** Too early: how many more are needed, in words. */
  waiting: string | null
  /** In the strong range? False while waiting. */
  close: boolean
  /** What to do about it, or null when there is nothing to change. */
  fix: string | null
}

const LABEL: Record<StrongId, string> = {
  played: 'Hands you play',
  raised: 'Hands you raise at the start',
  betting: 'You bet or raise, not just call',
}

const FIX: Record<StrongId, { low: string; high: string }> = {
  played: {
    low: 'Play a few more hands when you are one of the last to act: any pair, any ace, or two cards ten or higher.',
    high: 'Fold more before the first three cards come. Two low cards that do not match are a fold, even when it is cheap to stay in.',
  },
  raised: {
    low: 'When everyone before you has folded and your hand is good enough to play, raise. Do not just call.',
    high: 'Raise fewer weak hands. Keep it for pairs, aces and two high cards.',
  },
  betting: {
    low: 'When you think you have the best hand, bet. If you would only call and hope, think about folding.',
    high: 'Slow down when they keep calling. Check the hands that only win if they fold.',
  },
}

function row(id: StrongId, hit: number, of: number, min: number, unit: string): StrongRow {
  if (of < min) {
    return { id, metric: null, waiting: `After ${min - of} more ${unit}`, close: false, fix: null }
  }
  const value = hit / of
  const [low, high] = STRONG[id]
  const metric: LeakMetric = {
    label: LABEL[id],
    value,
    band: STRONG[id],
    scale: [0, 1],
    unit: 'percent',
  }
  const fix = value < low ? FIX[id].low : value > high ? FIX[id].high : null
  return { id, metric, waiting: null, close: fix === null, fix }
}

/** The label of a row that has no number yet. */
export const strongLabel = (id: StrongId): string => LABEL[id]

/** The three rows, in the order to fix them: which hands first, then how they are played. */
export function strongRows(t: SeatStats): StrongRow[] {
  return [
    row('played', t.vpipHands, t.handsDealt, STRONG_MIN_HANDS, 'hands'),
    row('raised', t.preRaiseHands, t.preHands, STRONG_MIN_HANDS, 'hands'),
    row('betting', t.raises, t.raises + t.calls, STRONG_MIN_ACTIONS, 'bets, raises and calls'),
  ]
}

/** One line over the rows. */
export function strongSummary(rows: readonly StrongRow[]): string {
  const counted = rows.filter((r) => r.metric)
  const close = counted.filter((r) => r.close).length
  if (counted.length === 0) return 'Not enough hands to compare yet.'
  if (close === counted.length) return 'You play like a strong player here.'
  if (close === 0) return 'A strong player plays differently. Here is how.'
  return `You match a strong player on ${close} of ${counted.length}.`
}
