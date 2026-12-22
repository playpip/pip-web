'use client'

/**
 * How a session's numbers arrive: badges pop in one after another and each
 * count runs up from nothing, the way a chess site opens a game review (Will,
 * 2026-12-22). Shared by the end-of-run card, the stand-up dialog and the
 * review's summary, so the three move alike.
 *
 * Entrance only. Nothing waits for it: every button works from the first
 * frame, and the real number is there for a screen reader throughout.
 */

import type { RefObject } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { CountUp } from '@/components/CountUp'
import { cn } from '@/lib/utils'

export interface Entrance {
  /** The block is on screen: go. */
  play: boolean
  /** Reduced motion, or already seen: draw everything finished. */
  still: boolean
}

/** Plays once, when the block is looked at rather than when it mounts. */
export function useEntrance(ref: RefObject<Element | null>, seen = false): Entrance {
  const reduced = useReducedMotion()
  const play = useInView(ref, { once: true, amount: 0.2 })
  return { play, still: seen || reduced === true }
}

/** When the nth item of a row or list lands, in seconds. */
export const popDelay = (index: number) => 0.3 + index * 0.14

/** Springs in from nothing, a little past full size and back. */
export function Pop({
  entrance: { play, still },
  delay = 0,
  className,
  children,
}: {
  entrance: Entrance
  delay?: number
  className?: string
  children: React.ReactNode
}) {
  return (
    <motion.span
      className={cn('inline-flex', className)}
      initial={still ? false : { opacity: 0, scale: 0.3 }}
      animate={still || play ? { opacity: 1, scale: 1 } : undefined}
      transition={{
        delay: still ? 0 : delay,
        type: 'spring',
        stiffness: 420,
        damping: 17,
        opacity: { delay: still ? 0 : delay, duration: 0.12 },
      }}
    >
      {children}
    </motion.span>
  )
}

/** A number that counts to its value, holding the finished width so nothing beside it shifts. */
export function TallyCount({
  value,
  entrance: { play, still },
  from = 0,
  delay = 0,
  // A count of 3 is quick and a count of 40 has further to go.
  duration = Math.min(0.9, 0.25 + Math.abs(value - from) * 0.04),
  format = (n) => Math.round(n).toLocaleString('en-GB'),
  align = 'left',
  className,
}: {
  value: number
  entrance: Entrance
  from?: number
  delay?: number
  duration?: number
  format?: (n: number) => string
  /** The edge the digits grow from: right in a column of numbers. */
  align?: 'left' | 'right'
  className?: string
}) {
  if (still) return <span className={cn('tabular-nums', className)}>{format(value)}</span>
  return (
    <span className={cn('relative inline-block tabular-nums', className)}>
      <span className="opacity-0">{format(value)}</span>
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-0 whitespace-nowrap',
          align === 'left' ? 'left-0' : 'right-0',
        )}
      >
        <CountUp value={play ? value : from} delay={delay} duration={duration} format={format} />
      </span>
    </span>
  )
}
