'use client'

// The big number on Home and the quiet row under it (docs/rating.md → On Home).
// The Pip Rating leads by default (Will, 2026-11-29): the Roll is spent at
// every buy-in, so a headline made of it shrinks each time you sit down. Tapping
// the number swaps it with the Roll, and the choice is kept (Will, 2026-11-30,
// lib/homeNumber). Whichever is not big sits in the quiet row beside the streak.
// A build without the rating has only the Roll, and nothing to swap.

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CountUp } from '@/components/CountUp'
import { StreakBadge } from '@/components/StreakBadge'
import { RatingSheet } from '@/components/rating/RatingSheet'
import { dailyDateKey } from '@/lib/daily'
import { type HomeNumber as Shown, readHomeNumber, saveHomeNumber } from '@/lib/homeNumber'
import { PROVISIONAL_DECISIONS, bandFor, isProvisional, ratingOf } from '@/lib/rating'
import { ratingEnabled, ratingToday } from '@/lib/rating/local'
import { sendRating } from '@/lib/rating/rate'
import { useHydrated } from '@/lib/useHydrated'
import { useMoney } from '@/lib/useMoney'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { type RollPoint, useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { RollSparkline } from './RollSparkline'

/** Read the account's row once a tab, so a second device shows the board's number. */
let readOnce = false

const BIG = 'text-4xl font-semibold tracking-tight md:text-5xl'

export function HomeNumber({ accent }: { accent: string }) {
  const hydrated = useHydrated()
  const money = useMoney()
  const created = useProfile((s) => s.created)
  const roll = useProfile((s) => s.roll)
  const rollHistory = useProfile((s) => s.rollHistory)
  const rating = useProfile((s) => s.rating)
  const signedIn = useSync((s) => s.status === 'signed-in')
  const [sheetOpen, setSheetOpen] = useState(false)
  // Read from storage once hydrated; a tap overrides it for this visit.
  const [picked, setPicked] = useState<Shown | null>(null)

  const rated = ratingEnabled()
  useEffect(() => {
    if (!rated || !signedIn || readOnce) return
    readOnce = true
    void sendRating()
  }, [rated, signedIn])

  const ready = hydrated && created
  const shown: Shown = !rated ? 'roll' : (picked ?? (hydrated ? readHomeNumber() : 'rating'))
  const rollDelta = hydrated ? rollToday(rollHistory, roll) : 0

  const decisions = rating.core.decisions
  const value = ratingOf(rating.core)
  const ratingDelta = ready ? ratingToday(rating, dailyDateKey()) : 0
  const provisional = isProvisional(decisions)
  const left = PROVISIONAL_DECISIONS - decisions
  const peak = rating.peak && rating.peak > value ? rating.peak : null

  const swap = () => {
    const next: Shown = shown === 'rating' ? 'roll' : 'rating'
    sound.play('tap')
    setPicked(next)
    saveHomeNumber(next)
  }
  const openSheet = () => {
    sound.play('tap')
    setSheetOpen(true)
  }

  const ratingBig = !ready ? (
    // Holds the line's height until the store is read.
    <span className={cn(BIG, 'invisible')}>0</span>
  ) : decisions === 0 ? (
    <span className={cn(BIG, 'text-muted-foreground')}>Unrated</span>
  ) : (
    <>
      <CountUp
        value={value}
        format={(n) => Math.round(n).toLocaleString('en-GB')}
        className={cn(BIG, 'tabular-nums')}
      />
      {!provisional && ratingDelta !== 0 && <RatingToday delta={ratingDelta} />}
    </>
  )

  const rollBig = (
    <>
      <CountUp value={roll} format={money} className={cn(BIG, 'tabular-nums')} />
      <span className="text-lg font-medium text-muted-foreground">chips</span>
      {rollDelta !== 0 && <RollToday delta={rollDelta} money={money} />}
    </>
  )

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={shown}
          initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="flex w-full max-w-xs flex-col items-start"
        >
          {rated ? (
            <motion.button
              type="button"
              aria-label={
                shown === 'rating'
                  ? 'Showing your Pip Rating. Show your Roll instead'
                  : 'Showing your Roll. Show your Pip Rating instead'
              }
              disabled={!ready}
              onClick={swap}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 500, damping: 28 }}
              className="-mx-1 mt-1 flex touch-manipulation flex-wrap items-baseline gap-x-2 rounded-2xl px-1 text-left select-none"
            >
              {shown === 'rating' ? ratingBig : rollBig}
            </motion.button>
          ) : (
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2">{rollBig}</div>
          )}

          {shown === 'rating' && ready && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={openSheet}
              className="-mx-1 mt-0.5 touch-manipulation rounded-full px-1 text-left text-sm text-muted-foreground select-none"
            >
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
            </button>
          )}

          {/* the pulse — faint, unlabelled; the number above does the talking */}
          {shown === 'rating'
            ? ready &&
              !provisional &&
              rating.history.length >= 2 && (
                <RollSparkline
                  values={rating.history.map((p) => p.rating)}
                  accent={accent}
                  className="mt-3 h-6 w-full opacity-60"
                />
              )
            : hydrated &&
              rollHistory.length >= 2 && (
                <RollSparkline
                  values={rollHistory.map((p) => p.roll)}
                  accent={accent}
                  className="mt-3 h-6 w-full opacity-60"
                />
              )}
        </motion.div>
      </AnimatePresence>

      {/* The quiet row: whichever number is not big, and the streak, the same
          weight, both secondary. */}
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        {rated &&
          ready &&
          (shown === 'rating' ? (
            <span className="inline-flex min-h-11 flex-wrap items-center gap-x-1.5 text-sm whitespace-nowrap">
              <span className="font-semibold tabular-nums">{money(roll)}</span>
              <span className="text-muted-foreground">chips</span>
              {rollDelta !== 0 && <RollToday delta={rollDelta} money={money} />}
            </span>
          ) : (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={openSheet}
              className="-ml-1 inline-flex min-h-11 touch-manipulation flex-wrap items-center gap-x-1.5 rounded-full px-1 text-left text-sm whitespace-nowrap select-none"
            >
              <span className="text-muted-foreground">Pip Rating</span>
              <span className="font-semibold tabular-nums">
                {decisions === 0 ? 'Unrated' : value.toLocaleString('en-GB')}
              </span>
              {!provisional && ratingDelta !== 0 && <RatingToday delta={ratingDelta} />}
            </button>
          ))}
        <StreakBadge />
      </div>

      {rated && ready && <RatingSheet open={sheetOpen} onOpenChange={setSheetOpen} />}
    </>
  )
}

/** "▲18 today" beside the rating, green up and red down. */
function RatingToday({ delta }: { delta: number }) {
  return (
    <span
      className={cn(
        'text-sm font-medium tabular-nums',
        delta > 0 ? 'text-emerald-500' : 'text-suit-red',
      )}
    >
      {delta > 0 ? '▲' : '▼'}
      {Math.abs(delta)} today
    </span>
  )
}

/** "+300 today" beside the Roll, green up and red down. */
function RollToday({ delta, money }: { delta: number; money: (n: number) => string }) {
  return (
    <span
      className={cn(
        'text-sm font-medium tabular-nums',
        delta > 0 ? 'text-emerald-500' : 'text-suit-red',
      )}
    >
      {delta > 0 ? '+' : '−'}
      {money(Math.abs(delta))} today
    </span>
  )
}

/** Net change in the Roll since the start of the local day, from the history. */
function rollToday(history: RollPoint[], roll: number): number {
  if (history.length === 0) return 0
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const t0 = start.getTime()
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].t < t0) return roll - history[i].roll
  }
  // No sample from before today — measure from the oldest we have.
  return roll - history[0].roll
}
