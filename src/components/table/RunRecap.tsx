'use client'

/**
 * The recap card on the end-of-tournament overlay. Presentation only: every
 * number and every sentence is built by `lib/recap` at the moment the run
 * ended, and this renders what it was given.
 *
 * Deliberately quiet. No "play again", nothing asking for tomorrow. The buttons
 * underneath already offer the only two things to do.
 *
 * Two exceptions, both static lines at the foot of the card that closing the
 * overlay is the only thing anyone has to do about:
 *
 * - The account offer, for a player who has not made one (Will, #97). This is
 *   the moment the run they just finished is worth keeping.
 * - **One line of the report**, for a non-member whose report has something to
 *   say (2026-10-07). It is the report's own top finding and its sample
 *   (`lib/review/teaser`), never written here, and absent when there is none.
 *   Since 2026-11-02 its button opens their one free report while that is
 *   ready (lib/membership/freeReport), and goes to the membership after.
 *   Since 2026-11-18 (cmo#252) it also says what the report holds back —
 *   the other findings and what the priced decisions cost — and its button
 *   is the card's main one.
 *   A member is shown the same finding (2026-12-20) with a button to their
 *   report and nothing about buying: until then the line went away the day
 *   somebody joined, along with the only prompt to go and read it.
 *   This card is the one place in the game loop allowed to mention the
 *   membership: the run is over and no hand is live
 *   (`tests/membershipSurfaces.test.ts`).
 */

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, Lock, Wrench } from 'lucide-react'
import type { Recap } from '@/lib/recap'
import { deepRead } from '@/lib/deepCoach'
import { FIX_HANDS, fixFree, mistakeCost, mistakeName, worstMistake } from '@/lib/fix'
import { loadReview } from '@/lib/review/session'
import { LastSessionOffer } from '@/components/review/ReviewOffer'
import { Pop, TallyCount, useEntrance } from '@/components/review/Tally'
import { heldBack, reportTeaser } from '@/lib/review/teaser'
import { FREE_REPORT_COPY, freeReportState } from '@/lib/membership/freeReport'
import { dailyDateKey } from '@/lib/daily'
import { cn } from '@/lib/utils'
import { bandFor, isProvisional } from '@/lib/rating'
import { AccountOffer } from '@/components/settings/AccountOffer'
import { membershipFor } from '@/config/membership'
import { track } from '@/lib/analytics'
import { useGame } from '@/store/game'
import { useProfile } from '@/store/profile'

export function RunRecap({
  recap,
  member,
  accountOffer = true,
  onReview,
}: {
  recap: Recap
  member: boolean
  /**
   * Open the game review. Set at every table the review covers, for everybody
   * (2026-12-21): the card then shows the count of good moves, mistakes and
   * blunders the review opens on, and the button to it.
   */
  onReview?: () => void
  /** Off at the Welcome Table, whose next screen is the account. */
  accountOffer?: boolean
}) {
  return (
    <div className="mx-auto mt-6 w-full max-w-sm rounded-3xl bg-white/5 p-5">
      {/* The overlay is always dark, so this block is on white alphas rather
          than theme tokens, matching the buttons and copy around it. */}
      <div className="grid grid-cols-3 gap-2">
        {recap.stats.map((s) => (
          <div key={s.label} className="text-center">
            <div className="text-2xs uppercase tracking-wider text-white/40">{s.label}</div>
            <div className="mt-1 font-semibold text-white">{s.value}</div>
          </div>
        ))}
      </div>
      {recap.rating && <RatingLine from={recap.rating.from} to={recap.rating.to} />}
      {recap.steps ? <RoadLine steps={recap.steps} /> : null}
      {onReview && <FixLine member={member} />}
      {onReview && (
        <div className="mt-4 border-t border-white/10 pt-4">
          <LastSessionOffer onReview={onReview} />
        </div>
      )}
      {recap.lines.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-4">
          {recap.lines.map((line) => (
            <p key={line.id} className="text-left text-xs leading-relaxed text-white/70">
              {line.text}
            </p>
          ))}
        </div>
      )}
      {!member && <ReportLine />}
      {member && <MemberReportLine />}
      {accountOffer && <AccountOffer variant="overlay" />}
    </div>
  )
}

/**
 * *Fix it now* (lib/fix): the run's dearest mistake, and three hands to put it
 * right. Free once a day. Once that is used the page it opens says so, not this card:
 * the end of a run has one line about the membership and it is the report's.
 */
function FixLine({ member }: { member: boolean }) {
  const router = useRouter()
  const [spot] = useState(() => worstMistake(loadReview()))
  const free = useProfile((s) => fixFree(s.fixedOn, dailyDateKey()))
  if (!spot) return null
  const open = member || free
  return (
    <button
      type="button"
      onClick={() => {
        if (open) track('fix-opened')
        router.push('/game/fix')
      }}
      className="group mt-4 flex w-full items-center gap-3 rounded-2xl bg-pip/15 p-3.5 text-left ring-1 ring-inset ring-pip/40 transition hover:bg-pip/20 active:scale-[0.99]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-pip text-primary-foreground">
        {open ? <Wrench className="size-5" /> : <Lock className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-white">Fix it now</span>
        <span className="block text-xs leading-relaxed text-white/70">
          {mistakeName(spot)} cost you {mistakeCost(spot)}.{' '}
          {open ? `${FIX_HANDS} hands to put it right.` : 'Today’s free one is used.'}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-white/50 transition group-hover:translate-x-0.5" />
    </button>
  )
}

/** How far along the ladder's road the run took you, and the way to see it. */
function RoadLine({ steps }: { steps: number }) {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => router.push('/game/ladder')}
      className="mt-4 flex min-h-11 w-full items-center justify-between gap-3 border-t border-white/10 pt-4 text-left text-sm font-medium text-white transition hover:text-white/80"
    >
      {steps === 1 ? '1 step along the road' : `${steps} steps along the road`}
      <ChevronRight className="size-4 shrink-0 text-white/40" />
    </button>
  )
}

/** What the run did to your Pip Rating: the number now, and the move. */
function RatingLine({ from, to }: { from: number; to: number }) {
  const move = to - from
  const box = useRef<HTMLDivElement>(null)
  const entrance = useEntrance(box)
  const provisional = useProfile((s) => isProvisional(s.rating.core.decisions))
  return (
    <div
      ref={box}
      className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4"
    >
      <div className="text-left">
        <div className="text-2xs uppercase tracking-wider text-white/40">Pip Rating</div>
        <div className="mt-0.5 text-xs text-white/60">
          {provisional ? 'Provisional' : bandFor(to)}
        </div>
      </div>
      <div className="flex items-baseline gap-2 tabular-nums">
        <TallyCount
          value={to}
          from={from}
          entrance={entrance}
          delay={0.3}
          className="text-xl font-semibold text-white"
        />
        {move !== 0 && (
          <Pop
            entrance={entrance}
            delay={0.9}
            className={cn('text-sm font-semibold', move > 0 ? 'text-emerald-400' : 'text-suit-red')}
          >
            {move > 0 ? '▲' : '▼'}
            {Math.abs(move)}
          </Pop>
        )}
      </div>
    </div>
  )
}

/** The player's report as it stands, from their own hands. */
function useRead() {
  const tendencies = useProfile((s) => s.tendencies)
  const stats = useProfile((s) => s.stats)
  const venueRecords = useProfile((s) => s.venueRecords)
  const rollHistory = useProfile((s) => s.rollHistory)
  const reviewStats = useProfile((s) => s.reviewStats)
  return useMemo(
    () => deepRead({ tendencies, stats, venueRecords, rollHistory, reviewStats }),
    [tendencies, stats, venueRecords, rollHistory, reviewStats],
  )
}

/**
 * A member's line: the same top finding, and a button to the report they
 * already have. Absent while the report has nothing to say.
 */
function MemberReportLine() {
  const router = useRouter()
  const read = useRead()
  const teaser = reportTeaser(read)
  if (!teaser) return null

  // One row that opens the report, not a button of its own: the card under it
  // already has the run's buttons, and a second filled one inside the recap
  // made the end of a run a wall of things to press (Will, 2026-12-20).
  return (
    <button
      type="button"
      onClick={() => {
        track('member-report-line-tapped')
        useGame.getState().leave()
        router.push('/game/report')
      }}
      className="group mt-4 flex w-full items-center gap-3 border-t border-white/10 pt-4 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-2xs uppercase tracking-wider text-white/40">
          From your report
        </span>
        <span className="mt-1 block text-sm font-medium text-white">{teaser.title}</span>
        <span className="mt-0.5 block text-xs text-white/60">
          Counted over {teaser.sample.toLocaleString('en-GB')} {teaser.unit}.
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-white/50 transition group-hover:translate-x-0.5 group-hover:text-white" />
    </button>
  )
}

/**
 * The player's own report, at the foot of the card: its top finding, and a
 * button to the rest.
 *
 * While their one free report (lib/membership/freeReport) is ready or open
 * today, the button opens it. Once it is used, the button goes to the
 * membership, as it always did. Nothing here is written for the card: the
 * line is the report's own, and the free report is the report itself.
 */
function ReportLine() {
  const router = useRouter()
  const read = useRead()
  const record = useProfile((s) => s.freeReport)
  const teaser = reportTeaser(read)
  const free = freeReportState(record, dailyDateKey(), read)
  const yours = free === 'ready' || free === 'open'
  if (!teaser && !yours) return null

  return (
    <div className="mt-4 border-t border-white/10 pt-4 text-left">
      {teaser && (
        <>
          <p className="text-2xs uppercase tracking-wider text-white/40">From your report</p>
          <p className="mt-1 text-sm font-medium text-white">{teaser.title}</p>
          <p className="mt-0.5 text-xs text-white/60">
            Counted over {teaser.sample.toLocaleString('en-GB')} {teaser.unit}.
          </p>
          {!yours && (teaser.more > 0 || teaser.costBb100 !== null) && (
            <p className="mt-3 text-sm text-white/80">{heldBack(teaser)}</p>
          )}
        </>
      )}
      <button
        type="button"
        onClick={() => {
          useGame.getState().leave()
          router.push(yours ? '/game/report' : membershipFor('coaching'))
        }}
        // Quiet: the card's one filled button is the game review (2026-12-21).
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-white/15 py-3 text-sm font-medium text-white ring-1 ring-white/25 transition ring-inset hover:bg-white/20 active:scale-[0.98]"
      >
        {free === 'ready'
          ? FREE_REPORT_COPY.ready
          : free === 'open'
            ? FREE_REPORT_COPY.open
            : teaser && teaser.more > 0
              ? `See all ${teaser.more + 1} findings`
              : 'See your full report'}
        <ChevronRight className="size-4" />
      </button>
    </div>
  )
}
