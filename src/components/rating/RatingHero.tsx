'use client'

// The Pip Rating as the big number on Home (docs/rating.md → On Home). It took
// the hero from the Roll on 2026-11-29: the Roll is spent, so leading with it
// made every buy-in shrink the headline; the rating is only ever earned.
// Tappable to the rating sheet. Only in a build with the rating switched on.

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { CountUp } from '@/components/CountUp'
import { RollSparkline } from '@/components/menu/RollSparkline'
import { dailyDateKey } from '@/lib/daily'
import { PROVISIONAL_DECISIONS, bandFor, isProvisional, ratingOf } from '@/lib/rating'
import { ratingToday } from '@/lib/rating/local'
import { sendRating } from '@/lib/rating/rate'
import { useHydrated } from '@/lib/useHydrated'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { RatingSheet } from './RatingSheet'

/** Read the account's row once a tab, so a second device shows the board's number. */
let readOnce = false

export function RatingHero({ accent }: { accent: string }) {
  const hydrated = useHydrated()
  const created = useProfile((s) => s.created)
  const rating = useProfile((s) => s.rating)
  const signedIn = useSync((s) => s.status === 'signed-in')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!signedIn || readOnce) return
    readOnce = true
    void sendRating()
  }, [signedIn])

  const ready = hydrated && created && rating
  const decisions = ready ? rating.core.decisions : 0
  const value = ready ? ratingOf(rating.core) : 0
  const today = ready ? ratingToday(rating, dailyDateKey()) : 0
  const provisional = isProvisional(decisions)
  const left = PROVISIONAL_DECISIONS - decisions
  const peak = ready && rating.peak && rating.peak > value ? rating.peak : null

  return (
    <>
      <motion.button
        type="button"
        aria-haspopup="dialog"
        aria-label={
          decisions === 0
            ? 'Pip Rating: unrated. See how it works'
            : `Pip Rating ${value}. See your rating`
        }
        disabled={!ready}
        onClick={() => {
          sound.play('tap')
          setOpen(true)
        }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 500, damping: 28 }}
        className="-mx-1 mt-1 flex w-full max-w-xs touch-manipulation flex-col items-start rounded-2xl px-1 text-left select-none"
      >
        <div className="flex flex-wrap items-baseline gap-x-2">
          {!ready ? (
            // Holds the line's height until the store is read.
            <span className="invisible text-4xl font-semibold md:text-5xl">0</span>
          ) : decisions === 0 ? (
            <span className="text-4xl font-semibold tracking-tight text-muted-foreground md:text-5xl">
              Unrated
            </span>
          ) : (
            <CountUp
              value={value}
              format={(n) => Math.round(n).toLocaleString('en-GB')}
              className="text-4xl font-semibold tracking-tight tabular-nums md:text-5xl"
            />
          )}
          {ready && decisions > 0 && !provisional && today !== 0 && (
            <span
              className={cn(
                'text-sm font-medium tabular-nums',
                today > 0 ? 'text-emerald-500' : 'text-suit-red',
              )}
            >
              {today > 0 ? '▲' : '▼'}
              {Math.abs(today)} today
            </span>
          )}
        </div>
        {ready && (
          <p className="mt-0.5 text-sm text-muted-foreground">
            {provisional ? (
              <>
                {decisions > 0 && (
                  <span className="mr-1.5 rounded-full bg-foreground/[0.06] px-2 py-0.5 text-2xs">
                    Provisional
                  </span>
                )}
                Rated after {left} more {left === 1 ? 'hand' : 'hands'}
              </>
            ) : (
              <>
                <span className="font-medium text-foreground">{bandFor(value)}</span>
                {peak && (
                  <span className="tabular-nums"> · Peak {peak.toLocaleString('en-GB')}</span>
                )}
              </>
            )}
          </p>
        )}
        {ready && !provisional && rating.history.length >= 2 && (
          <RollSparkline
            values={rating.history.map((p) => p.rating)}
            accent={accent}
            className="mt-3 h-6 w-full opacity-60"
          />
        )}
      </motion.button>
      {ready && <RatingSheet open={open} onOpenChange={setOpen} />}
    </>
  )
}
