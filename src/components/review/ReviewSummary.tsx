'use client'

/**
 * How the session went, before the first hand (Will, 2026-12-19).
 *
 * The review opens here rather than on hand 1: the outcome, the stack across
 * the session, the calls and folds by grade, and the hands worth opening
 * first, then one button to the felt. Every number is `summariseSession`'s
 * (`lib/review/summary`), which is where the reasoning lives.
 *
 * A page, not the felt: the felt is one hand, and this is the session.
 */

import { useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { PageShell } from '@/components/PageShell'
import { MOVE_INKS, MoveBadge } from './GradeChip'
import { type Entrance, Pop, popDelay, TallyCount, useEntrance } from './Tally'
import type { Highlight } from '@/lib/review/highlights'
import type { ReviewSession } from '@/lib/review/session'
import { outcomeLine, summariseSession } from '@/lib/review/summary'
import { trackOnce } from '@/lib/analytics'
import { membershipFor } from '@/config/membership'
import { FREE_REVIEW_COPY, type FreeReviewState } from '@/lib/membership/freeReview'
import { useMoney } from '@/lib/useMoney'
import { sound } from '@/lib/sound'
import { smoothPath } from '@/lib/smoothPath'
import { cn } from '@/lib/utils'

export function ReviewSummary({
  session,
  onStart,
  onBack,
  allowance = null,
  seen = false,
  mistakes,
  onMistakes,
}: {
  session: ReviewSession
  /**
   * Without the membership: where today's free review stands for this session
   * (`lib/membership/freeReview`). Null for a member.
   */
  allowance?: FreeReviewState | null
  /** Been to the felt and back: no entrance the second time. */
  seen?: boolean
  /** Go to the felt, opened on this hand. */
  onStart: (hand: number) => void
  /** How many of this game's mistakes can be played again (lib/mistakes). */
  mistakes: number
  onMistakes: () => void
  onBack?: () => void
}) {
  useEffect(() => trackOnce('review-summary-seen'), [])
  const money = useMoney()
  const summary = useMemo(() => summariseSession(session), [session])
  const { tally, moves, counts, highlights } = summary
  const hands = session.hands.length

  const stackBox = useRef<HTMLElement>(null)
  const movesBox = useRef<HTMLElement>(null)
  const stackIn = useEntrance(stackBox, seen)
  const movesIn = useEntrance(movesBox, seen)

  const locked = allowance === 'used'
  useEffect(() => {
    if (locked) trackOnce('review-limit-seen')
  }, [locked])

  const start = (hand: number) => {
    if (locked) return
    sound.play('tap')
    onStart(hand)
  }

  return (
    <PageShell tabs={false} leading="back" onBack={onBack} backLabel={onBack ? 'Back' : undefined}>
      <motion.div
        initial={seen ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="flex w-full flex-1 flex-col gap-4"
      >
        {/* Left-aligned and the width of the column, like every other page
            under the sidebar (Will, 2026-12-20): centred in a narrow strip it
            read as a dialog that had lost its backdrop. */}
        <header className="flex items-end justify-between gap-6 px-1">
          <div className="min-w-0">
            <p className="text-2xs uppercase tracking-[0.2em] text-muted-foreground">Game review</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">
              {session.venueName}
            </h1>
            <p className="mt-1.5 text-muted-foreground">
              {outcomeLine(session, money)} · {hands} {hands === 1 ? 'hand' : 'hands'}
            </p>
          </div>
          {/* With room for it the button sits by the title; on a phone it is
              stuck to the foot instead. */}
          {!locked && (
            <StartButton onClick={() => start(0)} className="hidden shrink-0 px-8 lg:flex" />
          )}
        </header>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section
            ref={stackBox}
            className="flex flex-col rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4 md:p-5"
          >
            <p className="text-base font-medium leading-snug md:text-lg">{summary.headline}</p>
            <StackChart stack={summary.stack} highlights={highlights} entrance={stackIn} />
            <div className="mt-auto grid grid-cols-3 gap-2 pt-3">
              {/* The chips run with the line above them and land when it does. */}
              <Tile
                label="Chips"
                value={tally.chips}
                format={(n) => `${n > 0 ? '+' : ''}${money(Math.round(n))}`}
                entrance={stackIn}
              />
              <Tile label="Good moves" value={counts.brilliant + counts.good} entrance={stackIn} />
              <Tile label="Mistakes" value={counts.mistake + counts.blunder} entrance={stackIn} />
            </div>
          </section>

          <section
            ref={movesBox}
            className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4 md:p-5"
          >
            <h2 className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">
              Your moves
            </h2>
            {summary.accuracy !== null && (
              <div className="mt-3 flex items-end justify-between gap-4 rounded-xl bg-foreground/[0.04] px-4 py-3">
                <h3 className="text-sm font-semibold">Accuracy</h3>
                <p className="text-4xl font-semibold leading-none tracking-tight">
                  <TallyCount
                    value={summary.accuracy}
                    entrance={movesIn}
                    align="right"
                    duration={0.9}
                    format={(n) => `${Math.round(n)}%`}
                  />
                </p>
              </div>
            )}
            <ul className="mt-2 flex flex-col">
              {moves.map((row, i) => (
                <li
                  key={row.verdict}
                  className="flex items-center gap-3 border-t border-foreground/5 py-2.5 first:border-t-0"
                >
                  <Pop entrance={movesIn} delay={popDelay(i)}>
                    <MoveBadge
                      verdict={row.verdict}
                      className={cn(row.count === 0 && 'opacity-40')}
                    />
                  </Pop>
                  <span
                    className={cn(
                      'flex-1 text-sm font-semibold',
                      row.count === 0 ? 'text-muted-foreground/60' : MOVE_INKS[row.verdict],
                    )}
                  >
                    {row.label}
                  </span>
                  <Pop
                    entrance={movesIn}
                    delay={popDelay(i)}
                    className={cn(
                      'text-lg font-semibold',
                      row.count === 0 ? 'text-muted-foreground/60' : MOVE_INKS[row.verdict],
                    )}
                  >
                    <TallyCount
                      value={row.count}
                      align="right"
                      entrance={movesIn}
                      delay={popDelay(i)}
                    />
                  </Pop>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Graded on the cards you could see, not on how the hand turned out.
              {summary.accuracy !== null &&
                ' Accuracy is what your moves gave up, by its share of the pot. The obvious ones count for less.'}{' '}
              The review shows the best move for each mistake.
            </p>
          </section>
        </div>

        {allowance === 'ready' && (
          <p className="px-1 text-sm text-muted-foreground">{FREE_REVIEW_COPY.note}</p>
        )}
        {locked && <ReviewLimit />}

        {mistakes > 0 && (
          <button
            type="button"
            onClick={() => {
              if (locked) return
              sound.play('tap')
              onMistakes()
            }}
            disabled={locked}
            className="group flex min-h-11 w-full items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] px-4 py-3.5 text-left transition hover:border-foreground/25 hover:bg-foreground/[0.05] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60"
          >
            <RotateCcw className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Play your mistakes again</span>
              <span className="block text-sm text-muted-foreground">
                {mistakes === 1 ? 'One hand' : `${mistakes} hands`} from this game, stopped at your
                move.
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
          </button>
        )}

        {highlights.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
              Worth opening first
            </h2>
            <div className="grid gap-2 md:grid-cols-2">
              {highlights.map((h) => (
                <button
                  key={`${h.index}-${h.kind}`}
                  type="button"
                  onClick={() => start(h.index)}
                  disabled={locked}
                  className="disabled:pointer-events-none disabled:opacity-60 group flex min-h-11 w-full items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.02] px-4 py-3 text-left transition hover:border-foreground/25 hover:bg-foreground/[0.05] active:scale-[0.99]"
                >
                  <span className={cn('size-2.5 shrink-0 rounded-full', HIGHLIGHT_DOTS[h.kind])} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{h.label}</span>
                    <span className="block text-sm text-muted-foreground">{h.note}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    Hand {h.index + 1}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
                </button>
              ))}
            </div>
          </section>
        )}
      </motion.div>

      {/* Stuck to the foot on a phone, where the arrows are once the review starts. */}
      {!locked && (
        <div className="sticky bottom-0 z-10 mt-4 w-full pb-[calc(env(safe-area-inset-bottom)+1rem)] lg:hidden">
          <StartButton onClick={() => start(0)} className="flex w-full" />
        </div>
      )}
    </PageShell>
  )
}

/**
 * Today's free review went on another game: what that means, and the page
 * that answers it. In the flow of the summary, never over it.
 */
function ReviewLimit() {
  return (
    <section className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4 md:p-5">
      <p className="font-medium">{FREE_REVIEW_COPY.used}</p>
      <p className="mt-1 text-sm text-muted-foreground">{FREE_REVIEW_COPY.back}</p>
      <Link
        href={membershipFor('review')}
        onClick={() => trackOnce('review-limit-tapped')}
        className="mt-3 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
      >
        {FREE_REVIEW_COPY.action}
        <ChevronRight className="size-4" />
      </Link>
    </section>
  )
}

function StartButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-primary py-3.5 text-base font-semibold text-primary-foreground shadow-lg shadow-black/30 transition hover:bg-primary/90 active:scale-[0.98]',
        className,
      )}
    >
      Start review
      <ChevronRight className="size-5" />
    </button>
  )
}

/** The dot beside a picked hand: the same pair of colours the grades use. */
const HIGHLIGHT_DOTS: Record<Highlight['kind'], string> = {
  won: 'bg-emerald-500',
  lost: 'bg-suit-red',
  costly: 'bg-amber-500',
  sharp: 'bg-pip',
  made: 'bg-pip',
}

/** The line sets off once the page has risen into place, and takes this long. */
const DRAW_DELAY_S = 0.25
const DRAW_S = 1.2
/** Fast away and easing home. */
const drawEase = (t: number) => 1 - (1 - t) ** 2
/** When the line reaches a point this far across: `drawEase` backwards. */
const drawnAt = (across: number) => DRAW_DELAY_S + DRAW_S * (1 - Math.sqrt(1 - across))

/**
 * The hero's chips against where they sat down, hand by hand, with a dot on
 * each picked hand. A soft line, a baseline and nothing else: the numbers are in
 * the tiles under it.
 *
 * The line draws itself left to right and each dot lands as it passes. A clip
 * on the wrapper, not Framer's `pathLength`: see `RollGraph` for why.
 */
function StackChart({
  stack,
  highlights,
  entrance,
}: {
  stack: number[]
  highlights: Highlight[]
  entrance: Entrance
}) {
  if (stack.length < 3) return null
  const W = 320
  const H = 96
  // Room above and below: a curve bends a little past its highest and lowest points.
  const PAD = 10
  const min = Math.min(...stack)
  const max = Math.max(...stack)
  const span = max - min || 1
  const x = (i: number) => (i / (stack.length - 1)) * W
  const y = (v: number) => PAD + (1 - (v - min) / span) * (H - PAD * 2)
  // The soft curve every chart in Pip draws (lib/smoothPath). It still passes
  // through each hand's point, so the dots sit on the line.
  const line = smoothPath(stack.map((v, i) => ({ x: x(i), y: y(v) })))
  const zero = y(0)
  const up = stack[stack.length - 1] >= 0

  return (
    <div className="relative mt-3 h-24 w-full lg:h-auto lg:min-h-40 lg:flex-1">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden
      >
        <line
          x1="0"
          x2={W}
          y1={zero}
          y2={zero}
          className="stroke-foreground/15"
          strokeDasharray="3 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <motion.div
        className="absolute inset-0"
        // Open a little past the box, so the ends of the line are not shaved.
        initial={entrance.still ? false : { clipPath: 'inset(-10% 102% -10% -2%)' }}
        animate={
          entrance.still || entrance.play ? { clipPath: 'inset(-10% -2% -10% -2%)' } : undefined
        }
        transition={{ delay: DRAW_DELAY_S, duration: DRAW_S, ease: drawEase }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="size-full overflow-visible"
          role="img"
          aria-label={`Chips across the session, hand by hand. ${up ? 'Up' : 'Down'} at the end.`}
        >
          <path
            d={`${line} L${W},${zero} L0,${zero} Z`}
            className={up ? 'fill-emerald-500/10' : 'fill-suit-red/10'}
          />
          <path
            d={line}
            fill="none"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className={up ? 'stroke-emerald-500' : 'stroke-suit-red'}
          />
        </svg>
      </motion.div>
      {/* Dots over the drawing rather than in it: the drawing stretches to
          the card's width, and a circle inside it would stretch too. */}
      {highlights.map((h) => (
        <span
          key={`${h.index}-${h.kind}`}
          aria-hidden
          className="absolute flex -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${(x(h.index + 1) / W) * 100}%`,
            top: `${(y(stack[h.index + 1]) / H) * 100}%`,
          }}
        >
          <Pop
            entrance={entrance}
            delay={drawnAt(x(h.index + 1) / W)}
            className={cn('size-2.5 rounded-full ring-2 ring-background', HIGHLIGHT_DOTS[h.kind])}
          >
            {null}
          </Pop>
        </span>
      ))}
    </div>
  )
}

function Tile({
  label,
  value,
  entrance,
  format,
}: {
  label: string
  value: number
  entrance: Entrance
  format?: (n: number) => string
}) {
  return (
    // Tight enough that "Good moves" is one line on a phone. Where it still
    // wraps (large text), the numbers stay level along the bottom.
    <div className="flex flex-col justify-between rounded-xl bg-foreground/[0.04] px-2 py-2 sm:px-3">
      <p className="text-3xs uppercase tracking-normal text-muted-foreground sm:tracking-[0.12em]">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold">
        <TallyCount
          value={value}
          entrance={entrance}
          delay={DRAW_DELAY_S}
          duration={DRAW_S}
          format={format}
        />
      </p>
    </div>
  )
}
