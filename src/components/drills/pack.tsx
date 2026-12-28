'use client'

import { MotionConfig, motion } from 'framer-motion'
import { BookOpen } from 'lucide-react'
import { PACK_SIZE } from '@/lib/drills/pack'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { NextButton } from './felt'
import { useDrillExit } from './exit'

// The furniture every practice pack shares: the bar that says where you are in
// the ten, and the count at the end. Lifted out of the river pack when the
// second pack arrived, so the two cannot drift into two ways of saying "7 of 10".

/** One answer in a pack: right or not, and whether "Not sure" was on. */
export interface PackResult {
  correct: boolean
  unsure: boolean
}

/**
 * Where you are in the ten: a segment each, filled as you answer, the current
 * one lit. iOS's stories bar, with the lesson one tap away at the end of it.
 */
export function PackProgress({
  results,
  size = PACK_SIZE,
  onLesson,
}: {
  results: readonly PackResult[]
  size?: number
  /** Absent where there is no lesson to go to. */
  onLesson?: () => void
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 pt-1">
        <ol
          className="flex flex-1 gap-1"
          aria-label={`Spot ${Math.min(results.length + 1, size)} of ${size}`}
        >
          {Array.from({ length: size }, (_, i) => {
            const answered = results[i]?.correct
            return (
              <li key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/10">
                <motion.span
                  className={cn(
                    'block h-full rounded-full',
                    answered === true && 'bg-emerald-500',
                    answered === false && 'bg-foreground/45',
                    answered === undefined && i === results.length && 'bg-foreground/30',
                  )}
                  initial={false}
                  animate={{
                    width: answered !== undefined || i === results.length ? '100%' : '0%',
                  }}
                  transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                />
              </li>
            )
          })}
        </ol>
        {onLesson && (
          <button
            type="button"
            onClick={() => {
              sound.play('tap')
              onLesson()
            }}
            className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-foreground/[0.05] hover:text-foreground"
          >
            <BookOpen className="size-3.5" />
            Lesson
          </button>
        )}
      </div>
    </MotionConfig>
  )
}

/**
 * What "Not sure" had to say about a pack, or null.
 *
 * **Null when it was never tapped.** Somebody who has not found the button was
 * not telling us they were sure, so their misses are not called confident ones.
 */
function surenessLine(results: readonly PackResult[]): string | null {
  if (!results.some((r) => r.unsure)) return null
  const sure = results.filter((r) => !r.correct && !r.unsure).length
  if (sure > 0) {
    return `You were sure about ${sure} of the ones you missed. ${sure === 1 ? 'That is the one' : 'Those are the ones'} to look at.`
  }
  const guessed = results.filter((r) => r.correct && r.unsure).length
  if (guessed > 0) return `You got ${guessed} right that you were not sure about.`
  return null
}

/**
 * The end of a pack: how many, what it did to the rating, and the way on.
 *
 * One number and one line. It never grades the player as a person, and the
 * line for a bad pack is as flat as the line for a good one. `lines` is the
 * pack's own four, from every one right down to not many.
 */
export function PackSummary({
  title,
  lines,
  results,
  ratingBefore,
  rating,
  again = 'Another ten',
  onAgain,
  onLesson,
  lessonLabel,
  back,
}: {
  title: string
  lines: readonly [string, string, string, string]
  results: readonly PackResult[]
  /** Absent for a set that has no rating of its own (Your mistakes). */
  ratingBefore?: number
  rating?: number
  /** The way on. "Another ten" unless it says otherwise. */
  again?: string
  onAgain: () => void
  onLesson?: () => void
  lessonLabel?: string
  /** Where back goes, when it is not the drill's own way out. */
  back?: { label: string; leave: () => void }
}) {
  const drillExit = useDrillExit()
  const exit = back ?? drillExit
  const right = results.filter((r) => r.correct).length
  const delta = (rating ?? 0) - (ratingBefore ?? 0)
  const sureness = surenessLine(results)
  const line =
    right === results.length
      ? lines[0]
      : right >= results.length * 0.7
        ? lines[1]
        : right >= results.length * 0.4
          ? lines[2]
          : lines[3]

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="flex flex-col items-center gap-3"
        >
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            {title}
          </p>
          <p className="text-6xl font-semibold tabular-nums tracking-tight">
            {right}
            <span className="text-muted-foreground"> of {results.length}</span>
          </p>
          <ol className="flex gap-1.5" aria-hidden>
            {results.map(({ correct }, i) => (
              <motion.li
                key={i}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.2 + i * 0.05 }}
                className={cn(
                  'size-2.5 rounded-full',
                  correct ? 'bg-emerald-500' : 'bg-foreground/25',
                )}
              />
            ))}
          </ol>
          <p className="max-w-xs text-sm text-muted-foreground">{line}</p>
          {sureness && <p className="max-w-xs text-sm">{sureness}</p>}
          {rating !== undefined && (
            <p className="text-sm tabular-nums">
              Rating {rating}
              {delta !== 0 && (
                <span
                  className={cn('ml-1.5', delta > 0 ? 'text-emerald-500' : 'text-muted-foreground')}
                >
                  {delta > 0 ? '+' : ''}
                  {delta}
                </span>
              )}
            </p>
          )}
        </motion.div>
        <div className="flex w-full max-w-sm flex-col gap-2">
          <NextButton label={again} onClick={onAgain} />
          <div className="flex flex-wrap justify-center gap-x-4 text-sm">
            {onLesson && (
              <button
                type="button"
                onClick={onLesson}
                className="px-2 py-2 font-medium text-muted-foreground transition hover:text-foreground"
              >
                {lessonLabel}
              </button>
            )}
            <button
              type="button"
              onClick={exit.leave}
              className="px-2 py-2 font-medium text-muted-foreground transition hover:text-foreground"
            >
              Back to {exit.label.toLowerCase()}
            </button>
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}
