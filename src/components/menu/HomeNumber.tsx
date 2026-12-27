'use client'

// The big number on Home and the quiet row under it (docs/rating.md → On Home).
// The Pip Rating leads by default (Will, 2026-11-29): the Roll is spent at
// every buy-in, so a headline made of it shrinks each time you sit down. Tapping
// the number swaps it with the Roll, and the choice is kept (Will, 2026-11-30,
// lib/homeNumber). Whichever is not big sits in the quiet row beside the streak.
// A build without the rating has only the Roll, and nothing to swap.

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { CountUp } from '@/components/CountUp'
import { StreakBadge } from '@/components/StreakBadge'
import { RatingSheet } from '@/components/rating/RatingSheet'
import { dailyDateKey } from '@/lib/daily'
import { type HomeNumber as Shown, readHomeNumber, saveHomeNumber } from '@/lib/homeNumber'
import { PROVISIONAL_DECISIONS, bandFor, bandProgress, isProvisional, ratingOf } from '@/lib/rating'
import { ratingEnabled, ratingToday } from '@/lib/rating/local'
import { sendRating } from '@/lib/rating/rate'
import { localDayKey, rollToday } from '@/lib/rollDay'
import { useHydrated } from '@/lib/useHydrated'
import { useMoney } from '@/lib/useMoney'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { RollSparkline } from './RollSparkline'

/**
 * Read the account's row when Home opens, so a second device, or a slow game
 * that finished a hand while you were away, shows the board's number. At most
 * once a minute.
 */
const READ_GAP_MS = 60_000
let lastRead = 0

const BIG = 'text-4xl font-semibold tracking-tight md:text-5xl'

export function HomeNumber({ accent }: { accent: string }) {
  const hydrated = useHydrated()
  const money = useMoney()
  const created = useProfile((s) => s.created)
  const roll = useProfile((s) => s.roll)
  const peakRoll = useProfile((s) => s.peakRoll)
  const rollHistory = useProfile((s) => s.rollHistory)
  const rollDay = useProfile((s) => s.rollDay)
  const rating = useProfile((s) => s.rating)
  const signedIn = useSync((s) => s.status === 'signed-in')
  const [sheetOpen, setSheetOpen] = useState(false)
  // Read from storage once hydrated; a tap overrides it for this visit.
  const [picked, setPicked] = useState<Shown | null>(null)

  const rated = ratingEnabled()
  useEffect(() => {
    if (!rated || !signedIn || Date.now() - lastRead < READ_GAP_MS) return
    lastRead = Date.now()
    void sendRating()
  }, [rated, signedIn])

  const ready = hydrated && created
  const shown: Shown = !rated ? 'roll' : (picked ?? (hydrated ? readHomeNumber() : 'rating'))
  const rollDelta = hydrated ? rollToday(rollDay, roll, localDayKey()) : 0

  const decisions = rating.core.decisions
  const value = ratingOf(rating.core)
  const ratingDelta = ready ? ratingToday(rating, dailyDateKey()) : 0
  const provisional = isProvisional(decisions)
  const peak = rating.peak && rating.peak > value ? rating.peak : null
  const { next: nextBand, toNext } = bandProgress(value)

  // What each number's line is drawn from. Under two points there is no line.
  const lines: Record<Shown, number[]> = {
    rating: provisional ? [] : rating.history.map((p) => p.rating),
    roll: rollHistory.map((p) => p.roll),
  }

  const faces: Shown[] = rated ? ['rating', 'roll'] : ['roll']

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
      {/* Both faces are always laid out, stacked in one grid cell, and the
          hidden one is faded out: the block is as tall as the taller face
          whichever is showing, so a swap does not move what is below it. */}
      <div className="grid w-full">
        {faces.map((face) => (
          <motion.div
            key={face}
            initial={false}
            animate={
              face === shown
                ? { opacity: 1, y: [10, 0], filter: 'blur(0px)' }
                : { opacity: 0, y: -10, filter: 'blur(4px)' }
            }
            transition={{ duration: 0.16, ease: 'easeOut' }}
            aria-hidden={face !== shown}
            inert={face !== shown}
            className={cn(
              'flex w-full max-w-xs flex-col items-start [grid-area:1/1]',
              face !== shown && 'pointer-events-none',
            )}
          >
            {rated ? (
              <motion.button
                type="button"
                aria-label={
                  face === 'rating'
                    ? 'Showing your Pip Rating. Show your Roll instead'
                    : 'Showing your Roll. Show your Pip Rating instead'
                }
                disabled={!ready}
                onClick={swap}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                className="-mx-1 mt-1 flex touch-manipulation flex-wrap items-baseline gap-x-2 rounded-2xl px-1 text-left select-none"
              >
                {face === 'rating' ? ratingBig : rollBig}
              </motion.button>
            ) : (
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2">{rollBig}</div>
            )}

            {!ready ? (
              <p className="mt-0.5 text-sm">{'\u00a0'}</p>
            ) : face === 'rating' ? (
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
                    <span className="tabular-nums">
                      {decisions} of {PROVISIONAL_DECISIONS} hands to your rating
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-medium text-foreground">{bandFor(value)}</span>
                    {nextBand && (
                      <span className="tabular-nums">
                        {' · '}
                        {toNext.toLocaleString('en-GB')} to {nextBand.name}
                      </span>
                    )}
                    {peak && (
                      <span className="tabular-nums"> · Peak {peak.toLocaleString('en-GB')}</span>
                    )}
                  </>
                )}
              </button>
            ) : (
              // The Roll's best. It has no title: the band is the only rank.
              <p className="mt-0.5 text-sm text-muted-foreground">
                <span className="tabular-nums">Peak {money(peakRoll)}</span>
              </p>
            )}
          </motion.div>
        ))}
      </div>

      {/* The pulse: faint, unlabelled, and short enough to have a shape. No line
          yet means no space for one (Will, 2026-12-27). The slot is held only
          until the store is read, and slides open or shut only on a swap
          between a number with a line and one without. */}
      <div
        aria-hidden
        className={cn(
          'grid w-40 overflow-hidden',
          !ready || lines[shown].length > 1 ? 'h-11 pt-3' : 'h-0',
          picked &&
            'transition-[height,padding] duration-150 ease-out motion-reduce:transition-none',
        )}
      >
        {ready &&
          faces.map((face) => (
            <div
              key={face}
              className={cn(
                'h-8 transition-opacity duration-150 [grid-area:1/1]',
                face === shown ? 'opacity-60' : 'opacity-0',
              )}
            >
              <RollSparkline values={lines[face]} accent={accent} className="size-full" />
            </div>
          ))}
      </div>

      {/* The quiet row: whichever number is not big, and the streak, the same
          weight, both secondary. */}
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        {/* Both stacked in one cell, like the big faces, so the streak beside
            them never moves on a swap. */}
        {rated && ready && (
          <span className="grid">
            <motion.span
              initial={false}
              animate={{ opacity: shown === 'rating' ? 1 : 0 }}
              transition={{ duration: 0.16 }}
              aria-hidden={shown !== 'rating'}
              inert={shown !== 'rating'}
              className="inline-flex min-h-11 flex-wrap items-center gap-x-1.5 text-sm whitespace-nowrap [grid-area:1/1]"
            >
              <span className="font-semibold tabular-nums">{money(roll)}</span>
              <span className="text-muted-foreground">chips</span>
              {rollDelta !== 0 && <RollToday delta={rollDelta} money={money} />}
            </motion.span>
            <motion.button
              type="button"
              aria-haspopup="dialog"
              onClick={openSheet}
              initial={false}
              animate={{ opacity: shown === 'roll' ? 1 : 0 }}
              transition={{ duration: 0.16 }}
              aria-hidden={shown !== 'roll'}
              inert={shown !== 'roll'}
              className="-ml-1 inline-flex min-h-11 touch-manipulation flex-wrap items-center gap-x-1.5 rounded-full px-1 text-left text-sm whitespace-nowrap select-none [grid-area:1/1]"
            >
              <span className="text-muted-foreground">Pip Rating</span>
              <span className="font-semibold tabular-nums">
                {decisions === 0 ? 'Unrated' : value.toLocaleString('en-GB')}
              </span>
              {!provisional && ratingDelta !== 0 && <RatingToday delta={ratingDelta} />}
            </motion.button>
          </span>
        )}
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
