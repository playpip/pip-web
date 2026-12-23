'use client'

// The six bands of the Pip Rating as one ladder, with where you stand on it
// (docs/rating.md). Shown wherever the rating is explained: the welcome flow's
// save step, the rating sheet, the leaderboard. A picture of what there is to
// climb, so the number has somewhere to go. It is always your own ladder, so it is
// lit in your colour (your avatar's background), like the charts on Stats.

import { motion } from 'framer-motion'
import { bandProgress, RATING_BANDS } from '@/lib/rating'
import { useAccent } from '@/lib/useAccent'
import { cn } from '@/lib/utils'

export function BandLadder({
  rating,
  provisional = false,
  className,
}: {
  rating: number
  /** Not rated yet: the ladder is drawn, and no rung is lit as yours. */
  provisional?: boolean
  className?: string
}) {
  const accent = useAccent()
  const { band, filled } = bandProgress(rating)
  const at = RATING_BANDS.findIndex((b) => b.name === band.name)
  return (
    <ol className={cn('grid grid-cols-6 gap-1', className)} aria-label="Rating bands">
      {RATING_BANDS.map((b, i) => {
        const done = !provisional && i < at
        const here = !provisional && i === at
        return (
          <li key={b.name} className="min-w-0" aria-current={here || undefined}>
            <div className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]">
              {(done || here) && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: done ? '100%' : `${Math.max(8, Math.round(filled * 100))}%` }}
                  transition={{ duration: 0.5, delay: i * 0.06, ease: 'easeOut' }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: accent }}
                />
              )}
            </div>
            <p
              className={cn(
                'mt-1.5 truncate text-2xs',
                here ? 'font-semibold text-foreground' : 'text-muted-foreground',
              )}
            >
              {b.name}
            </p>
            <p className="text-2xs text-muted-foreground/70 tabular-nums">
              {b.min === 0 ? '' : b.min.toLocaleString('en-GB')}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
