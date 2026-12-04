'use client'

// The Pip Rating at the table (docs/rating.md → At the table). The number is
// in view while you play and moves as each hand is rated, with what the hand
// did to it beside it for a few seconds (Will, 2026-12-03: "see their rating
// update per hand like you can on chess.com when you do puzzles").
//
// It watches the rating in the profile store and nothing else, so one copy
// serves both tables: the ladder rates a hand on the device as it finishes,
// and a room shows the move when the server's number comes back.

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CountUp } from '@/components/CountUp'
import { ratingOf } from '@/lib/rating'
import { ratingEnabled } from '@/lib/rating/local'
import { useHydrated } from '@/lib/useHydrated'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'

/** How long a hand's move stays beside the number. */
const MOVE_MS = 6_000

export function TableRating({ className }: { className?: string }) {
  const hydrated = useHydrated()
  const core = useProfile((s) => s.rating.core)
  // Nothing until the first rated decision: there is no number to show yet.
  if (!ratingEnabled() || !hydrated || core.decisions === 0) return null
  return <Live value={ratingOf(core)} className={className} />
}

function Live({ value, className }: { value: number; className?: string }) {
  const [seen, setSeen] = useState(value)
  const [move, setMove] = useState<{ delta: number; id: number } | null>(null)
  // The number changed since the last render: that difference is the move.
  if (value !== seen) {
    setSeen(value)
    setMove({ delta: value - seen, id: (move?.id ?? 0) + 1 })
  }

  useEffect(() => {
    if (!move) return
    const timer = setTimeout(() => setMove(null), MOVE_MS)
    return () => clearTimeout(timer)
  }, [move])

  return (
    <span
      className={cn(
        'flex items-baseline gap-1 whitespace-nowrap text-3xs tabular-nums text-muted-foreground',
        className,
      )}
    >
      <span>Rating</span>
      <CountUp
        value={value}
        format={(n) => Math.round(n).toLocaleString('en-GB')}
        className="font-semibold text-foreground"
      />
      <AnimatePresence>
        {move && (
          <motion.span
            key={move.id}
            initial={{ opacity: 0, y: move.delta > 0 ? 6 : -6, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 24 }}
            className={cn('font-semibold', move.delta > 0 ? 'text-emerald-500' : 'text-suit-red')}
          >
            {move.delta > 0 ? '▲' : '▼'}
            {Math.abs(move.delta)}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
