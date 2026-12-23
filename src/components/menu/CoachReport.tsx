'use client'

/**
 * Your report — coaching across every hand you have played.
 *
 * `deepRead` is pure and does all the thinking; this is a layout and three
 * states. What it is *not*, any more, is three grey cards of prose (Will,
 * 2026-09-21): the findings were the same numbers `/stats` already shows,
 * restated as sentences, with nothing to put them next to and nothing to prove
 * them with. Three things fixed that, and they are the shape of this file:
 *
 * 1. **A number with somewhere to be.** Every finding that is a rate now draws
 *    on the band it was judged against (`BANDS`, lib/deepCoach), so "you fold
 *    to 71% of bets" arrives with what a normal player does, from the same
 *    constant the verdict used.
 * 2. **A number `/stats` cannot show.** Big blinds given up per hundred hands,
 *    split by street — counted at the moment each decision was made, not
 *    inferred from a rate afterwards (lib/review/stats).
 * 3. **The hands behind the claim.** "See the hands" replays the worst spots
 *    the finding actually happened in.
 *
 * The three states it can be in matter as much as the report itself:
 *
 * - **Not a member**: the page still exists and still explains itself, with
 *   your own hand count in it and one text link. No button, no CTA, nothing
 *   that follows you.
 * - **Not a member, free report ready** (2026-11-02): one full report is free,
 *   once (lib/membership/freeReport). A card says so and a tap opens it; it
 *   stays open until midnight UTC, under a one-line banner, then locks again.
 * - **Not enough hands yet**: says so, and says how many. A paid screen that
 *   renders nothing is the worst thing on this list, and the easiest one to
 *   ship by accident.
 */

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowRight, ChevronRight, Lock, Sparkles } from 'lucide-react'
import { PageShell } from '@/components/PageShell'
import { Reveal } from '@/components/Reveal'
import { RollGraph } from '@/components/RollGraph'
import { useRequireProfile } from './useRequireProfile'
import { Splash } from '@/components/Splash'
import { Card, CardLabel } from '@/components/profile/bento'
import { BandMeter } from '@/components/profile/BandMeter'
import { SplitBar } from '@/components/profile/SplitBar'
import { RangePicker } from '@/components/profile/RangePicker'
import { StreetCosts } from '@/components/profile/StreetCosts'
import { RatingSparkline } from '@/components/profile/DrillRating'
import { BET_PACK_ID, DRILL_KINDS, OPEN_PACK_ID, RIVER_PACK_ID } from '@/config/drills'
import { EvidenceDialog } from '@/components/review/EvidenceDialog'
import { useProfile, type RollPoint } from '@/store/profile'
import { useEntitlement } from '@/store/entitlement'
import type { DeepRead, Leak } from '@/lib/deepCoach'
import { FREE_REPORT_COPY } from '@/lib/membership/freeReport'
import { useFreeReport } from '@/lib/useFreeReport'
import { sound } from '@/lib/sound'
import { type EvidenceKey, evidenceFor } from '@/lib/review/stats'
import { ROLL_RANGES, type RollRange, pointsInRange, rollTrend } from '@/lib/rollRange'
import { accentFromSwatch } from '@/lib/avatar'
import { useMoney } from '@/lib/useMoney'
import { cn } from '@/lib/utils'
import { drillHref } from '@/components/drills/exit'
import { membershipFor } from '@/config/membership'
import { dailyDateKey } from '@/lib/daily'
import { type FocusRecord, focusLeak, focusProgress, pickFocus } from '@/lib/report/focus'
import { STREET_WHEN } from '@/lib/deepCoach'
import { strongLabel, strongRows, strongSummary } from '@/lib/report/strongPlayer'

export function CoachReport() {
  const router = useRouter()
  const ready = useRequireProfile()
  const member = useEntitlement()
  const { tendencies, avatar } = useProfile()
  const openFree = useProfile((s) => s.openFreeReport)
  const rollHistory = useProfile((s) => s.rollHistory)
  const free = useFreeReport()

  if (!ready) return <Splash />

  const read = free.read
  // A non-member reads the report itself on the one day their free one is open.
  const reading = member || free.state === 'open'
  const accent = avatar ? accentFromSwatch(avatar.backgroundColor) : 'var(--color-pip)'

  return (
    // Back goes back, rather than to the lobby. The report is a page you arrive
    // at *from* somewhere — `/stats` or the session review — and a back arrow
    // that lands you on the menu instead of where you came from is the one
    // thing on a sub-screen that should never need thinking about. `/stats` is
    // the fallback for a cold open (a shared link, a restored tab), because it
    // is where the link into here lives.
    <PageShell leading="back" backLabel="Back" onBack={() => backOr(router, '/stats')}>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="flex flex-1 flex-col"
      >
        <header className="mb-6">
          <p className="text-2xs uppercase tracking-[0.2em] text-muted-foreground">
            Every hand you have played
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">Your report</h1>
          <p className="mt-1.5 max-w-2xl text-muted-foreground">
            What you do well, what to work on, and one thing to try next. All of it is counted from
            your own hands.{' '}
            <Link
              href="/game/review"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Or review your last game, hand by hand
            </Link>
            .
          </p>
        </header>

        {!reading && free.state === 'ready' ? (
          <FreeReady
            onOpen={() => {
              sound.play('call')
              openFree(free.today)
            }}
          />
        ) : !reading ? (
          <Locked hands={tendencies.handsDealt} used={free.state === 'used'} />
        ) : read.waitingFor ? (
          <Card>
            <p className="font-medium">Not yet</p>
            <p className="mt-2 text-sm text-muted-foreground">{read.waitingFor}</p>
          </Card>
        ) : (
          <>
            {!member && <FreeBanner />}
            <Report read={read} accent={accent} rollHistory={rollHistory} />
          </>
        )}
      </motion.div>
    </PageShell>
  )
}

/** The one free report, ready and not yet opened: what it is, and the tap that opens it. */
function FreeReady({ onOpen }: { onOpen: () => void }) {
  return (
    <Card className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--color-pip)_22%,transparent),transparent_70%)]"
      />
      <p className="flex items-center gap-2 text-lg font-semibold">
        <Sparkles className="size-5 text-pip" /> {FREE_REPORT_COPY.ready}
      </p>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{FREE_REPORT_COPY.note}</p>
      <button
        type="button"
        onClick={onOpen}
        className="mt-5 inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-primary px-6 text-base font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
      >
        {FREE_REPORT_COPY.action}
        <ArrowRight className="size-4" />
      </button>
    </Card>
  )
}

/** Over the report on the day the free one is open. */
function FreeBanner() {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-pip/[0.08] px-4 py-3 text-sm ring-1 ring-pip/30 ring-inset">
      <span className="font-medium">{FREE_REPORT_COPY.banner}</span>
      <Link
        href={membershipFor('coaching')}
        className="text-muted-foreground underline underline-offset-2 hover:text-foreground"
      >
        What the membership is
      </Link>
    </div>
  )
}

function Locked({ hands, used }: { hands: number; used: boolean }) {
  return (
    <Card>
      <p className="flex items-center gap-2 font-medium">
        <Lock className="size-4" /> Your report comes with the membership.
      </p>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        {used ? FREE_REPORT_COPY.used : FREE_REPORT_COPY.offer} You have played{' '}
        <span className="font-semibold text-foreground tabular-nums">{hands}</span>. The read on
        each hand as you finish it stays free and always will.{' '}
        <Link
          href={membershipFor('coaching')}
          className="underline underline-offset-2 hover:text-foreground"
        >
          What the membership is
        </Link>
        .
      </p>
    </Card>
  )
}

function Report({
  read,
  accent,
  rollHistory,
}: {
  read: DeepRead
  accent: string
  rollHistory: ReturnType<typeof useProfile.getState>['rollHistory']
}) {
  // Findings share a row with each other, so a lone one is the row. Two sit
  // side by side; three or more wrap in halves. A card whose width depends on
  // how many siblings it has is the difference between a page and a pile.
  // **One thing first** (Will, 2026-12-21). The focus is kept on the profile
  // with the counts as they stood when it was set, so the card can say how it
  // has gone since (lib/report/focus). Kept here, where the report is read.
  const stored = useProfile((s) => s.focus)
  const setFocus = useProfile((s) => s.setFocus)
  const today = dailyDateKey()
  const focus = useMemo(() => pickFocus(stored, read, today), [stored, read, today])
  useEffect(() => {
    if (focus !== stored) setFocus(focus)
  }, [focus, stored, setFocus])
  const focused = focusLeak(focus, read)
  const others = read.leaks.filter((leak) => leak.id !== focused?.id)
  const leakSpan = others.length === 1 ? 'lg:col-span-6' : 'lg:col-span-3'

  return (
    // **One grid for the whole report, six columns wide.** Every card is a
    // whole number of them — 2, 3, 4 or 6 — so the edges line up down the page
    // and the gaps are one size. It was four separate grids before, each with
    // its own column count and its own gap, and the result was cards in five
    // widths that agreed with nothing above or below them.
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
      {focused && focus && (
        <Reveal className="lg:col-span-6">
          <LeakCard leak={focused} focus={focus} />
        </Reveal>
      )}

      <Reveal className="lg:col-span-6">
        <StrongCard />
      </Reveal>

      {/* the hero figure: how many calls and folds were right, as a count */}
      <Reveal className="lg:col-span-2">
        <Card className="h-full">
          <CardLabel>Calls and folds you got right</CardLabel>
          {read.cost ? (
            <>
              <p className="mt-2 text-5xl font-semibold tracking-tight tabular-nums">
                {read.cost.right.toLocaleString()}
                <span className="ml-1.5 text-base font-medium text-muted-foreground">
                  of {(read.cost.right + read.cost.wrong).toLocaleString()}
                </span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Each time someone bet and you called or folded, Pip worked out which was better from
                the cards you could see. The wrong ones cost you about{' '}
                {read.cost.bbPer100.toFixed(1)} big blinds every 100 hands. The big blind is the
                larger of the two bets players have to put in before the cards are dealt.
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Not enough calls and folds yet. Each time someone bets and you call or fold, it counts
              here.
            </p>
          )}
        </Card>
      </Reveal>

      {/* right and wrong, as one bar. The single most scannable thing here:
          which way the decisions lean, before a word has been read. */}
      <Reveal className="lg:col-span-4" delay={0.06}>
        <Card className="flex h-full flex-col">
          <div className="flex items-baseline justify-between gap-4">
            <CardLabel>Right against wrong</CardLabel>
            {read.cost && (
              <p className="text-xs text-muted-foreground/70 tabular-nums">
                {read.cost.right + read.cost.wrong} calls and folds counted
              </p>
            )}
          </div>
          {read.cost ? (
            <div className="mt-auto pt-5">
              <SplitBar right={read.cost.right} wrong={read.cost.wrong} unknown={read.cost.close} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Nothing to split yet — play a few more hands.
            </p>
          )}
        </Card>
      </Reveal>

      {read.streets.length > 0 && (
        <>
          <SectionHeading
            title="When your mistakes happen"
            aside="What they cost, in big blinds per 100 hands"
          />
          <Reveal className="lg:col-span-6">
            <Card>
              {/* The sentence first, the chart under it. Somebody who reads one
                  line and scrolls on has still been told the answer. */}
              {/* Under a twentieth of a big blind prints as 0.0, and naming the
                  worst of four zeros would be a finding made of rounding. */}
              <p className="text-lg font-semibold">
                {read.streets[0].bbPer100 >= 0.05 ? (
                  <>
                    Your most expensive mistakes come{' '}
                    <span className="text-suit-red">{STREET_WHEN[read.streets[0].street]}</span>.
                  </>
                ) : (
                  'Your mistakes have cost you next to nothing at any point in a hand.'
                )}
              </p>
              <StreetCosts streets={read.streets} />
            </Card>
          </Reveal>
        </>
      )}

      <SectionHeading title={focused ? 'Also worth working on' : 'What to work on'} />

      {others.length > 0 ? (
        others.map((leak, i) => (
          <Reveal key={leak.id} className={leakSpan} delay={0.04 * (i % 2)}>
            <LeakCard leak={leak} />
          </Reveal>
        ))
      ) : (
        <Reveal className="lg:col-span-6">
          <Card>
            <p className="text-sm text-muted-foreground">
              {focused
                ? 'Nothing else. Stick with the one thing above.'
                : 'Nothing in your play stands out as a problem. That is a good report.'}
            </p>
          </Card>
        </Reveal>
      )}

      {/* which way it is going — the verdict in words, the graph as evidence */}
      {rollHistory.length >= 2 && (
        <>
          <SectionHeading title="Which way it is going" />
          <Reveal className="lg:col-span-6">
            <RollCard points={rollHistory} accent={accent} />
          </Reveal>
        </>
      )}

      <DrillsSummary accent={accent} />

      {read.strengths.length > 0 && (
        <>
          <SectionHeading title="What is working" />
          {/* The same meters, quieter. A strength is a number in the band, and
              showing it on the band is the only way that reads as anything
              other than a pat on the head. */}
          {read.strengths.map((s, i) => (
            <Reveal key={s.id} className="lg:col-span-2" delay={0.04 * i}>
              <Card className="h-full">
                <h3 className="text-sm font-semibold">{s.title}</h3>
                {s.metric ? (
                  <BandMeter className="mt-4" metric={s.metric} />
                ) : (
                  <p className="mt-1.5 text-sm text-muted-foreground">{s.finding}</p>
                )}
                {/* A strength a pack trains keeps the way in: sound selection
                    is a thing to hold on to, and the pack is where it is kept. */}
                <PracticeLink id={s.id} label="Keep it sharp" />
              </Card>
            </Reveal>
          ))}
        </>
      )}

      {/* The small print, and it stays small print: what is measured, what is
          deliberately not, and in what unit. */}
      <p className="px-1 text-xs text-muted-foreground/80 lg:col-span-6">
        Counted from {read.hands?.toLocaleString()} hands. Calls and folds are judged on the cards
        you could see, never on how the hand turned out.
      </p>
    </div>
  )
}

/** Three numbers beside a strong player's, and what to change where they differ. */
function StrongCard() {
  const tendencies = useProfile((s) => s.tendencies)
  const rows = strongRows(tendencies)
  return (
    <Card>
      <CardLabel>You and a strong player</CardLabel>
      <p className="mt-2 text-lg font-semibold">{strongSummary(rows)}</p>
      {/* A row each, not a column each: a fix, a wait and a bare meter are three
          different heights, and side by side they left holes. With room, the
          words sit left and the meters line up right; without it, they stack. */}
      <ul className="@container mt-3 divide-y divide-foreground/10">
        {rows.map((r) => (
          <li
            key={r.id}
            className="flex flex-col gap-3 py-5 last:pb-0 @2xl:grid @2xl:grid-cols-2 @2xl:items-center @2xl:gap-12"
          >
            {r.metric ? (
              <>
                <div className={cn('order-last @2xl:order-none', !r.fix && 'hidden @2xl:block')}>
                  <p className="hidden text-sm font-semibold @2xl:block">{strongLabel(r.id)}</p>
                  {r.fix && <p className="text-sm @2xl:mt-1 @2xl:text-muted-foreground">{r.fix}</p>}
                </div>
                <BandMeter
                  metric={r.metric}
                  bandName="a strong player"
                  labelClassName="@2xl:hidden"
                />
              </>
            ) : (
              <>
                <p className="text-xs text-muted-foreground @2xl:text-sm @2xl:font-semibold @2xl:text-foreground">
                  {strongLabel(r.id)}
                </p>
                <p className="-mt-1.5 text-sm @2xl:mt-0 @2xl:text-muted-foreground">{r.waiting}</p>
              </>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** A row of the grid that is only a label — the page's one heading style. */
function SectionHeading({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-1 pt-2 lg:col-span-6">
      <h2 className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{title}</h2>
      {aside && <p className="text-xs text-muted-foreground/70 tabular-nums">{aside}</p>}
    </div>
  )
}

/**
 * One finding: the number, the band it was judged on, what to do, and — when
 * there are hands kept for it — the hands themselves.
 */
/**
 * The practice pack that trains a leak, by leak id.
 *
 * The report finds the leak; this is where it stops leaving you there. Only
 * leaks a pack actually trains are listed — a link to a drill that practises
 * something adjacent would be a sales line, not advice. The river three are
 * the same decision at the end of a hand: a bet in front of you, call or fold.
 * The other three are the first decision of a hand: open it, or let it go.
 */
const PRACTICE: Record<string, string> = {
  // Betting for value against checking it back: the other half of the river
  // decision. Too passive is checking hands the calling range pays off; betting
  // almost everything is betting hands it only pays when you are behind.
  passive: BET_PACK_ID,
  'over-aggressive': BET_PACK_ID,
  'paying-off': RIVER_PACK_ID,
  'folds-to-pressure': RIVER_PACK_ID,
  'cannot-fold': RIVER_PACK_ID,
  // Which hands to play at all, and from where: the decision before any of the
  // above. Entering too many pots is opening hands the chart folds from that
  // seat; entering too few is folding the ones it opens late. The pack is that
  // decision, graded by the chart the guides print.
  'too-loose': OPEN_PACK_ID,
  'too-tight': OPEN_PACK_ID,
  selection: OPEN_PACK_ID,
}

/** "Practise this", under a finding a pack trains, or nothing. */
function PracticeLink({ id, label = 'Practise this' }: { id: string; label?: string }) {
  const practice = DRILL_KINDS.find((k) => k.id === PRACTICE[id])
  if (!practice) return null
  return (
    <Link
      href={drillHref(practice.id, 'report')}
      className="group mt-4 flex items-center justify-between gap-3 rounded-xl bg-foreground/[0.05] px-3.5 py-3 text-sm transition hover:bg-foreground/[0.08] active:scale-[0.98]"
    >
      <span>
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="font-medium">{practice.title}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
    </Link>
  )
}

/** What a focus's sample is a count of, in plain words. */
const FOCUS_UNITS: Record<string, string> = {
  'too-loose': 'hands',
  'too-tight': 'hands',
  passive: 'calls, bets and raises',
  'over-aggressive': 'calls, bets and raises',
  'folds-to-pressure': 'bets against you',
  'cannot-fold': 'bets against you',
  'paying-off': 'hands played to the end',
  'too-selective-late': 'hands played to the end',
}

const percent = (n: number) => `${Math.round(n * 100)}%`

/** "21 Dec", from a UTC day key. */
function shortDay(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

/** How the focus has gone since it was set: the rate since, beside the rate before. */
function FocusLine({ leak, focus }: { leak: Leak; focus: FocusRecord }) {
  const progress = focusProgress(focus, leak)
  if (!progress) return null
  const unit = FOCUS_UNITS[leak.id] ?? 'calls and folds'
  if (progress.state === 'early') {
    return (
      <p className="mt-4 rounded-xl bg-foreground/[0.05] px-3.5 py-3 text-sm text-muted-foreground">
        Your focus since {shortDay(focus.since)}. After {progress.more} more {unit}, this will show
        whether it is improving.
      </p>
    )
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-foreground/[0.05] px-3.5 py-3 text-sm">
      <span
        className={cn(
          'rounded-full px-2.5 py-1 text-2xs font-semibold',
          progress.better ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500',
        )}
      >
        {progress.better ? 'Improving' : 'Not yet'}
      </span>
      <span className="tabular-nums">
        Since {shortDay(focus.since)}:{' '}
        <span className="font-semibold">{percent(progress.since)}</span>, from{' '}
        {percent(progress.before)} before.
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        Over {progress.sample} {unit}.
      </span>
    </div>
  )
}

function LeakCard({ leak, focus }: { leak: Leak; focus?: FocusRecord }) {
  const evidence = useProfile((s) => s.reviewStats.evidence)
  const [open, setOpen] = useState(false)
  const hands = leak.evidence ? evidenceFor({ evidence }, leak.evidence as EvidenceKey) : []

  return (
    <article
      className={cn(
        'flex h-full flex-col rounded-2xl border p-5',
        focus
          ? 'border-pip/40 bg-pip/[0.06]'
          : leak.severity === 'costly'
            ? 'border-foreground/25 bg-foreground/[0.05]'
            : 'border-foreground/10 bg-foreground/[0.02]',
      )}
    >
      {focus && (
        <p className="mb-1.5 text-2xs font-medium uppercase tracking-[0.15em] text-pip">
          Work on this first
        </p>
      )}
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={cn('font-semibold', focus && 'text-xl')}>{leak.title}</h3>
        {/* The sample, next to the claim, always. A finding without one is a
            confident sentence about nothing. */}
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{leak.sample}</span>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">{leak.finding}</p>
      {leak.metric && <BandMeter className="mt-4" metric={leak.metric} />}
      <p className="mt-3 text-sm">
        <span className="font-semibold">Try this: </span>
        {leak.advice}
      </p>
      {focus && <FocusLine leak={leak} focus={focus} />}

      <PracticeLink id={leak.id} />

      {hands.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground"
          >
            See the {hands.length === 1 ? 'hand' : `${hands.length} hands`}
            <ArrowRight className="size-3.5" />
          </button>
          <EvidenceDialog open={open} onOpenChange={setOpen} title={leak.title} hands={hands} />
        </>
      )}
    </article>
  )
}

/**
 * The drills, one row a kind: the rating, its line, and the way back in.
 *
 * **A summary, not a second /stats.** The per-shape rows, the accuracy and the
 * standing sentence live on /stats; here each kind is one line you can read
 * across, because the report is about the tables and the drills are the other
 * half of the same player rather than the subject. Nothing at all when no kind
 * has an answer yet: an empty card on a paid page is the report telling you to
 * go and do homework, and it is not that kind of page.
 *
 * Only reached inside `Report`, so members only, like everything around it,
 * and nothing here asks who is paying.
 */
function DrillsSummary({ accent }: { accent: string }) {
  const drills = useProfile((s) => s.drills)
  const played = DRILL_KINDS.filter((kind) => (drills[kind.id]?.answered ?? 0) > 0)
  if (played.length === 0) return null

  return (
    <>
      <SectionHeading title="Your drills" aside="Rating over spots answered" />
      <Reveal className="lg:col-span-6">
        <Card className="p-2 sm:p-3">
          <ul className="grid gap-1 md:grid-cols-2">
            {played.map((kind) => {
              const rec = drills[kind.id]
              return (
                <li key={kind.id}>
                  <Link
                    href={drillHref(kind.id, 'report')}
                    className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-foreground/[0.04] active:scale-[0.99]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{kind.title}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        {rec.answered.toLocaleString()} {rec.answered === 1 ? 'spot' : 'spots'}
                      </p>
                    </div>
                    {(rec.history?.length ?? 0) >= 2 && (
                      <RatingSparkline
                        history={rec.history}
                        accent={accent}
                        className="h-8 w-20 shrink-0 sm:w-28"
                      />
                    )}
                    <p className="w-14 shrink-0 text-right text-lg font-semibold tabular-nums">
                      {rec.rating.toLocaleString()}
                    </p>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      </Reveal>
    </>
  )
}

/**
 * Step back through history, or to `fallback` when there is none.
 *
 * `router.back()` on a tab opened straight onto this URL does nothing at all,
 * which is a back button that looks broken. One entry in the history means
 * this page is the only thing in it.
 */
function backOr(router: ReturnType<typeof useRouter>, fallback: string) {
  if (window.history.length > 1) router.back()
  else router.push(fallback)
}

/**
 * The Roll, over a span you pick.
 *
 * **The sentence is computed from what is drawn, not from the career.** Pick
 * seven days and the line reads the last seven days — a verdict about a year,
 * sitting over a chart of a week, is the one way a control like this can lie.
 *
 * `now` is frozen once per mount rather than read on every render, so the
 * picker, the filter and the sentence all agree about where the window ends.
 */
function RollCard({ points, accent }: { points: RollPoint[]; accent: string }) {
  const money = useMoney()
  const [now] = useState(() => Date.now())
  // Opens on everything, because that is the span that always has something in
  // it. Narrowing is a choice the player makes; a default that lands on an
  // empty week would be the app choosing badly on their behalf.
  const [range, setRange] = useState<RollRange>(ROLL_RANGES[ROLL_RANGES.length - 1])
  const shown = useMemo(() => pointsInRange(points, range, now), [points, range, now])

  const trend = rollTrend(shown)
  const line =
    trend === 'up'
      ? 'Your Roll is heading up.'
      : trend === 'down'
        ? 'Your Roll is heading down.'
        : 'Your Roll is holding about level.'

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <p className="text-lg font-semibold">{line}</p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {shown.length} {shown.length === 1 ? 'result' : 'results'} · Roll now{' '}
            {money(points[points.length - 1].roll)}
          </p>
        </div>
        <RangePicker points={points} now={now} value={range} onPick={setRange} />
      </div>
      {shown.length >= 2 ? (
        // Keyed on the span so switching redraws the line rather than snapping
        // to the new shape.
        <RollGraph
          key={range.id}
          points={shown}
          format={money}
          className="h-40 w-full"
          accent={accent}
        />
      ) : (
        <div className="flex h-40 items-center justify-center rounded-xl bg-foreground/[0.03]">
          <p className="text-sm text-muted-foreground">Nothing recorded in this span.</p>
        </div>
      )}
    </Card>
  )
}
