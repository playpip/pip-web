'use client'

// How a grade looks, in one place.
//
// The colours are the app's existing pair for right and wrong — emerald and
// `suit-red`, the same two `/learn` grades its widgets with — plus the brand
// pip for the one grade that is more than right, and nothing at all for the
// spots the estimate cannot call. **A grade is never colour alone**: every chip
// carries its words, because "the red one" is not a thing a colour-blind player
// can see and because a review that needs a legend has failed to say anything.

import { useRef } from 'react'
import type { Grade } from '@/lib/review/grade'
import { MOVE_LABELS, type MoveVerdict } from '@/lib/review/moveGrade'
import { cn } from '@/lib/utils'
import { Pop, popDelay, TallyCount, useEntrance } from './Tally'

/** The dot on a hand in the list, where there is no room for the words. */
export const GRADE_DOTS: Record<Grade, string> = {
  sharp: 'bg-pip',
  sound: 'bg-emerald-500',
  close: 'bg-foreground/25',
  slip: 'bg-amber-500',
  costly: 'bg-suit-red',
}

/** The mark on each rating's badge: the ones a chess review uses. */
const MOVE_MARKS: Record<MoveVerdict, string> = {
  brilliant: '!!',
  good: '✓',
  standard: '·',
  mistake: '?',
  blunder: '??',
}

/** Each badge's fill: lit from above, so it reads as a raised button and not a flat dot. */
const MOVE_FILLS: Record<MoveVerdict, string> = {
  brilliant: 'from-indigo-400 to-indigo-500',
  good: 'from-emerald-400 to-emerald-500',
  standard: 'from-emerald-600 to-emerald-700',
  mistake: 'from-amber-400 to-amber-500',
  blunder: 'from-rose-400 to-rose-500',
}

/** The ink for a rating's number and label, where they are coloured to match. */
export const MOVE_INKS: Record<MoveVerdict, string> = {
  brilliant: 'text-pip',
  good: 'text-emerald-400',
  standard: 'text-emerald-600',
  mistake: 'text-amber-400',
  blunder: 'text-suit-red',
}

/**
 * A rating as a round, filled badge with its mark (Will, 2026-12-21: "more
 * colour on the move count, like chess.com"). Beside a count, with the word
 * next to it: the colour is emphasis, never the only label.
 */
export function MoveBadge({ verdict, className }: { verdict: MoveVerdict; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        // A slight gradient, a faint highlight along the top and a small shadow
        // (Will, 2026-12-21: flat discs had "no depth", a glossy button had too much).
        'inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-to-b text-xs font-black leading-none text-white',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_1px_2px_rgb(0_0_0/0.35)]',
        '[text-shadow:0_1px_0_rgb(0_0_0/0.25)]',
        MOVE_FILLS[verdict],
        className,
      )}
    >
      {MOVE_MARKS[verdict]}
    </span>
  )
}

/**
 * The count of each rating as a row of tiles: badge, number, word. One
 * component for the end-of-run card, the stand-up dialog and anywhere else a
 * session is summed up, so they cannot drift apart. Brilliant only shows when
 * there was one. The badges pop in left to right and each number counts up
 * (`Tally`).
 *
 * A long cash session counts into three figures, so the badge sits beside the
 * number only where the row is wide enough for that, and above it otherwise.
 * Measured on the row, not the screen: the dialogs are narrow on a desktop too.
 */
export function MoveTiles({
  counts,
  className,
}: {
  counts: Record<MoveVerdict, number>
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const entrance = useEntrance(box)
  const tiles: { verdict: MoveVerdict; label: string; value: number }[] = [
    ...(counts.brilliant > 0
      ? [{ verdict: 'brilliant' as const, label: 'Brilliant', value: counts.brilliant }]
      : []),
    { verdict: 'good', label: 'Good', value: counts.good },
    {
      verdict: 'mistake',
      label: counts.mistake === 1 ? 'Mistake' : 'Mistakes',
      value: counts.mistake,
    },
    {
      verdict: 'blunder',
      label: counts.blunder === 1 ? 'Blunder' : 'Blunders',
      value: counts.blunder,
    },
  ]
  return (
    <div
      ref={box}
      className={cn(
        '@container grid gap-2',
        tiles.length === 4 ? 'grid-cols-4' : 'grid-cols-3',
        className,
      )}
    >
      {tiles.map((t, i) => (
        <div
          key={t.verdict}
          className="flex flex-col items-center rounded-xl bg-foreground/[0.06] px-1 py-3"
        >
          <div
            className={cn(
              'flex flex-col items-center justify-center gap-1.5 text-2xl font-semibold tabular-nums',
              tiles.length === 4 ? '@sm:flex-row' : '@2xs:flex-row',
              MOVE_INKS[t.verdict],
            )}
          >
            <Pop entrance={entrance} delay={popDelay(i)}>
              <MoveBadge verdict={t.verdict} />
            </Pop>
            <Pop entrance={entrance} delay={popDelay(i)}>
              <TallyCount value={t.value} entrance={entrance} delay={popDelay(i)} />
            </Pop>
          </div>
          <div className={cn('mt-1.5 text-xs font-semibold', MOVE_INKS[t.verdict])}>{t.label}</div>
        </div>
      ))}
    </div>
  )
}

/** How many moves a count holds, Standard included. */
export function gradedMoves(counts: Record<MoveVerdict, number>): number {
  return counts.brilliant + counts.good + counts.standard + counts.mistake + counts.blunder
}

/** Fill + ink per move verdict, for the chip beside the commentary. */
export const MOVE_STYLES: Record<MoveVerdict, string> = {
  brilliant: 'bg-pip/15 text-pip',
  good: 'bg-emerald-500/15 text-emerald-500',
  // Light green, not grey: **Standard means nothing went wrong**, which is a
  // quiet kind of good rather than a neutral. Paler than `good` so the two are
  // still told apart at a glance (Will, 2026-09-21).
  standard: 'bg-emerald-500/10 text-emerald-600/90 dark:text-emerald-400/85',
  mistake: 'bg-amber-500/15 text-amber-500',
  blunder: 'bg-suit-red/15 text-suit-red',
}

/**
 * What a move was worth, in one word.
 *
 * The vocabulary a chess player already knows, because the job is the same:
 * you are walking a finished game and want to know, at a glance, which moves
 * to stop on. **Never colour alone** — the word is the label and the colour is
 * the emphasis.
 */
export function MoveChip({ verdict, className }: { verdict: MoveVerdict; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-2xs font-semibold tracking-wide',
        MOVE_STYLES[verdict],
        className,
      )}
    >
      {MOVE_LABELS[verdict]}
    </span>
  )
}
