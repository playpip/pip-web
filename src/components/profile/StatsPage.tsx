'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PageShell } from '@/components/PageShell'
import { Reveal } from '@/components/Reveal'
import { LineGraph, RollGraph } from '@/components/RollGraph'
import { CountUp } from '@/components/CountUp'
import { GameReviews } from '@/components/games/GameReviews'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { AwardChip } from '@/components/AwardChip'
import { BandLadder } from '@/components/rating/BandLadder'
import { RatingSheet } from '@/components/rating/RatingSheet'
import { RatingGraph } from './DrillRating'
import { PlayStyleChart } from './PlayStyleChart'
import { Card, CardLabel, Mini, Stat } from './bento'
import { RangePicker } from './RangePicker'
import { ROLL_RANGES, type RollRange, pointsInRange } from '@/lib/rollRange'
import { useProfile } from '@/store/profile'
import { avatarRingById } from '@/config/cosmetics'
import { VENUES, SIDE_TABLES, KITCHEN_TABLE } from '@/config/venues'
import { DRILL_KINDS } from '@/config/drills'
import type { DrillKindId } from '@/lib/drills/types'
import { drillAccuracy, standingLine } from '@/lib/drills/standing'
import { shapeBreakdown } from '@/lib/drills/shapes'
import { derivePlayStyle } from '@/lib/playStyle'
import { accentFromSwatch } from '@/lib/avatar'
import { useMoney } from '@/lib/useMoney'
import { drillHref } from '@/components/drills/exit'
import { AWARDS, ROLL_MILESTONES } from '@/lib/awards'
import { PROVISIONAL_DECISIONS, bandProgress, isProvisional, ratingOf } from '@/lib/rating'
import { ratingEnabled } from '@/lib/rating/local'
import { devMember } from '@/lib/multiplayer/client'
import { sound } from '@/lib/sound'
import { useEntitlement } from '@/store/entitlement'
import { cn } from '@/lib/utils'

/** The Roll's milestones as chips: the token of a big Roll, and never a rank. */
const MILESTONE_CHIPS = AWARDS.filter((a) => ROLL_MILESTONES.some((m) => m.id === a.id))

const ALL_VENUES = [...VENUES, ...SIDE_TABLES, KITCHEN_TABLE]

/**
 * Lifetime stats: the Pip Rating and its bands first, because that is the only
 * rank there is (docs/rating.md), then a bento with the play-style quadrant at
 * its centre. The Roll is one card in it, with its peak and its milestone chips.
 */
export function StatsPage() {
  const {
    name,
    avatar,
    roll,
    peakRoll,
    stats,
    rollHistory,
    venueRecords,
    tendencies,
    drills,
    avatarRing,
    awards,
    rating,
  } = useProfile()
  const ring = avatarRingById(avatarRing)
  const money = useMoney()

  const style = derivePlayStyle(tendencies)
  const rated = ratingEnabled()
  const value = ratingOf(rating.core)
  const decisions = rating.core.decisions
  const provisional = isProvisional(decisions)
  const { band } = bandProgress(value)
  // The chips earned and the one after them, never the whole row: a new player
  // has no use for being told about a billion.
  const nextMilestone = MILESTONE_CHIPS.findIndex((chip) => awards[chip.id] === undefined)
  const milestones =
    nextMilestone < 0 ? MILESTONE_CHIPS : MILESTONE_CHIPS.slice(0, nextMilestone + 1)
  // The charts glow in the player's own colour — a darker take on their avatar swatch.
  const accent = avatar ? accentFromSwatch(avatar.backgroundColor) : 'var(--color-pip)'

  const winRate =
    stats.handsPlayed > 0 ? Math.round((stats.handsWon / stats.handsPlayed) * 100) : null
  const showdownRate =
    tendencies.showdowns > 0 ? Math.round((stats.showdownsWon / tendencies.showdowns) * 100) : null
  const tourneyRate =
    stats.tournamentsEntered > 0
      ? Math.round((stats.tournamentsWon / stats.tournamentsEntered) * 100)
      : null

  // The graph's span, and the moment it is measured from. `now` is frozen once
  // per mount so the picker and the filter cannot disagree by a render.
  const [now] = useState(() => Date.now())
  const [range, setRange] = useState<RollRange>(ROLL_RANGES[ROLL_RANGES.length - 1])
  const shown = useMemo(() => pointsInRange(rollHistory, range, now), [rollHistory, range, now])

  // A kind you have answered at least one spot in. Absent otherwise, so the
  // whole section is missing for a player who has never opened a drill rather
  // than sitting there full of zeros. Driven off the registry rather than off
  // the profile's keys so that the order matches the drills room, and so that a
  // record left behind by a kind we later withdrew does not resurface here with
  // no title to put on it.
  const playedDrills = DRILL_KINDS.filter((kind) => (drills[kind.id]?.answered ?? 0) > 0)

  const playedVenues = ALL_VENUES.filter((v) => (venueRecords[v.id]?.entered ?? 0) > 0)
  const favourite = playedVenues
    .slice()
    .sort((a, b) => (venueRecords[b.id]?.entered ?? 0) - (venueRecords[a.id]?.entered ?? 0))[0]

  return (
    <PageShell leading="back">
      {/* masthead — identity on the left, the rating on the right */}
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 flex flex-wrap items-center justify-between gap-6"
      >
        <div className="flex items-center gap-4">
          {avatar && <PlayerAvatar spec={avatar} size={64} ring={ring} />}
          <div>
            <p className="text-2xs uppercase tracking-[0.2em] text-muted-foreground">
              The story so far
            </p>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{name}</h1>
            {rated && (
              <p className="text-sm text-muted-foreground">
                {decisions === 0 ? 'Unrated' : provisional ? 'Provisional' : band.name}
              </p>
            )}
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xs uppercase tracking-[0.2em] text-muted-foreground">
            {rated ? 'Pip Rating' : 'Peak Roll'}
          </p>
          {rated && decisions === 0 ? (
            <p className="text-3xl font-semibold tracking-tight text-muted-foreground md:text-4xl">
              Unrated
            </p>
          ) : (
            <CountUp
              value={rated ? value : peakRoll}
              format={rated ? points : money}
              className="text-3xl font-semibold tracking-tight tabular-nums md:text-4xl"
            />
          )}
          {rated && !provisional && rating.peak !== null && rating.peak > value && (
            <p className="text-sm text-muted-foreground tabular-nums">Peak {points(rating.peak)}</p>
          )}
        </div>
      </motion.header>

      {/* the bands: reads straight on from the rating above it */}
      {rated && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.03, duration: 0.4, ease: 'easeOut' }}
          className="mb-4"
        >
          <RankCard accent={accent} />
        </motion.section>
      )}

      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.04, duration: 0.4, ease: 'easeOut' }}
        className="mb-4"
      >
        <GameReviews />
      </motion.section>

      {/* bento */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.4, ease: 'easeOut' }}
        className="@container"
      >
        {/* Columns by the room there is, not the window: the sidebar takes 16rem
            of it, and at 1024px three columns left the play style 11rem wide
            (Will, 2026-12-24). */}
        <div className="grid grid-cols-1 gap-4 @[60rem]:grid-cols-3">
          {/* play style — the centrepiece: full-height on the left with room for
            three columns, and the chart beside its words in between. */}
          <Card className="flex flex-col">
            <CardLabel>Your play style</CardLabel>
            <div className="flex flex-1 flex-col @[36rem]:flex-row @[36rem]:items-center @[36rem]:gap-6 @[60rem]:flex-col @[60rem]:items-stretch @[60rem]:gap-0">
              <div className="mt-3 @[36rem]:w-72 @[36rem]:shrink-0 @[60rem]:w-auto">
                <PlayStyleChart style={style} accent={accent} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                {style.ready ? (
                  <>
                    <div className="mt-4 text-center">
                      <p className="text-xl font-semibold" style={{ color: accent }}>
                        {style.name}
                      </p>
                      <p className="mx-auto mt-1 max-w-xs text-sm leading-snug text-muted-foreground">
                        {style.blurb}
                      </p>
                    </div>
                    <div className="mt-auto grid grid-cols-3 gap-2 pt-5">
                      <Mini
                        label="Hands"
                        value={`${Math.round(style.looseness * 100)}%`}
                        sub="VPIP"
                      />
                      <Mini
                        label="Aggression"
                        value={`${Math.round(style.aggression * 100)}%`}
                        sub="bet/call"
                      />
                      <Mini
                        label="Fold to bet"
                        value={`${Math.round(style.foldToBet * 100)}%`}
                        sub="discipline"
                      />
                    </div>
                  </>
                ) : (
                  <p className="mt-4 text-center text-sm text-muted-foreground">
                    {Math.max(0, 20 - style.hands)} more hands and your style earns a name.
                  </p>
                )}
                {/* The chart says where you are; the report says what it is costing
              you and what to do about it. A button, and the only one in the
              card: as one of a stack of text links nobody could tell what to
              press (Will, 2026-12-24). */}
                <Link
                  href="/game/report"
                  onClick={() => sound.play('tap')}
                  className="mt-5 flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
                >
                  Read your full report
                  <ChevronRight className="size-4" />
                </Link>
              </div>
            </div>
          </Card>

          {/* right column: roll graph over a grid of numbers */}
          <div className="flex flex-col gap-4 @[60rem]:col-span-2">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <CardLabel>Your Roll</CardLabel>
                <div className="text-right">
                  <p className="text-2xl font-semibold tabular-nums">{money(roll)}</p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    Peak {money(peakRoll)}
                  </p>
                </div>
              </div>
              {rollHistory.length >= 2 ? (
                <>
                  <RangePicker
                    className="mt-3"
                    points={rollHistory}
                    now={now}
                    value={range}
                    onPick={setRange}
                  />
                  {shown.length >= 2 ? (
                    <div className="mt-3">
                      {/* Keyed on the span so switching redraws the line. */}
                      <RollGraph
                        key={range.id}
                        points={shown}
                        format={money}
                        className="h-40 w-full"
                        accent={accent}
                      />
                      {/* Low and high are of what is drawn, not of the career:
                        a span that hides a crash must not keep reporting it. */}
                      <div className="mt-1 flex justify-between text-2xs tabular-nums text-muted-foreground/70">
                        <span>low {money(Math.min(...shown.map((p) => p.roll)))}</span>
                        <span>high {money(Math.max(...shown.map((p) => p.roll)))}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex h-40 items-center justify-center rounded-xl bg-foreground/[0.03]">
                      <p className="text-sm text-muted-foreground">
                        Nothing recorded in this span.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-3 flex h-40 items-center justify-center rounded-xl bg-foreground/[0.03]">
                  <p className="text-sm text-muted-foreground">
                    Win a few, lose a few. Your story starts here.
                  </p>
                </div>
              )}
              {/* The Roll's milestones, as the award chips they are. */}
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2" aria-label="Roll milestones">
                {milestones.map((chip) => {
                  const earned = awards[chip.id] !== undefined
                  return (
                    <li key={chip.id} title={chip.how} className="flex items-center gap-2">
                      <AwardChip award={chip} earned={earned} size={26} />
                      <span
                        className={cn(
                          'text-xs',
                          earned ? 'text-foreground' : 'text-muted-foreground/60',
                        )}
                      >
                        {chip.name}
                        <span className="sr-only">{earned ? ', earned' : `, ${chip.how}`}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Card>

            {/* Columns by the room in rem rather than the viewport, so the
              labels keep their tiles at a bigger text size. */}
            <div className="@container flex flex-1 flex-col">
              <div className="grid flex-1 grid-cols-1 gap-4 @[19rem]:grid-cols-2 @[37rem]:grid-cols-3">
                <Stat label="Hands played" value={stats.handsPlayed.toLocaleString()} />
                <Stat
                  label="Hands won"
                  value={stats.handsWon.toLocaleString()}
                  detail={winRate !== null ? `${winRate}%` : undefined}
                />
                <Stat
                  label="Showdowns won"
                  value={stats.showdownsWon.toLocaleString()}
                  detail={showdownRate !== null ? `${showdownRate}%` : undefined}
                />
                <Stat label="Biggest pot" value={money(stats.biggestPot)} />
                <Stat
                  label="Tournaments won"
                  value={stats.tournamentsWon.toLocaleString()}
                  detail={tourneyRate !== null ? `${tourneyRate}%` : undefined}
                />
                <Stat
                  label="Best rating"
                  value={rating.peak === null ? '–' : points(rating.peak)}
                  detail={rating.peak === null ? undefined : bandProgress(rating.peak).band.name}
                />
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* venues — full-width footer */}
      {playedVenues.length > 0 && (
        // Below the fold, so it arrives when you reach it rather than a tenth
        // of a second after the page loads, off-screen, where nobody sees it.
        <Reveal className="mt-4">
          <Card>
            <div className="mb-3 flex items-baseline justify-between">
              <CardLabel>Venues</CardLabel>
              {favourite && (
                <p className="text-xs text-muted-foreground/70">
                  Most played · <span className="text-muted-foreground">{favourite.name}</span>
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
              {playedVenues.map((venue) => {
                const rec = venueRecords[venue.id]!
                return (
                  <div key={venue.id} className="flex items-center gap-2.5 py-1.5">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: venue.accent }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{venue.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {rec.won > 0
                        ? `${rec.won} ${rec.won === 1 ? 'win' : 'wins'}`
                        : rec.bestFinish !== null
                          ? `best ${ordinal(rec.bestFinish)}`
                          : `played ${rec.entered}`}
                    </span>
                  </div>
                )
              })}
            </div>
          </Card>
        </Reveal>
      )}

      {/* drills: the practice room's side of the story, under the table's */}
      <Reveal className="mt-4">
        <Card>
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <CardLabel>Drills</CardLabel>
            {/* The one thing worth saying about these numbers, and it is the
                opposite of what a streak says. No count of what is left, no
                date, nothing to be behind on. */}
            <p className="text-xs text-muted-foreground/70">Yours. None of it expires</p>
          </div>
          {playedDrills.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {playedDrills.map((kind) => (
                <DrillStanding key={kind.id} kindId={kind.id} title={kind.title} accent={accent} />
              ))}
            </div>
          ) : (
            // A line and a way in, and nothing more. Not a row of zeroes and not
            // a pitch: the drills are there whenever somebody wants them.
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl bg-foreground/[0.03] px-4 py-8 text-center">
              <p className="text-sm text-muted-foreground">
                Every spot you answer draws a line here.
              </p>
              <Link
                href="/game/drills"
                className="text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground"
              >
                Open the drills
              </Link>
            </div>
          )}
        </Card>
      </Reveal>
    </PageShell>
  )
}

/** A rating, written the way the rest of the app writes one. */
const points = (n: number) => Math.round(n).toLocaleString('en-GB')

/** "4 Nov" from a UTC day key. */
const dayLabel = (key: string) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/**
 * Where you stand: the six bands, how far the next one is, and the ways on.
 * The rating by day is the member's half, as in the rating sheet; a free player
 * gets no locked picture of it here, because the sheet already says so once.
 */
function RankCard({ accent }: { accent: string }) {
  const rating = useProfile((s) => s.rating)
  const member = useEntitlement() || devMember()
  const [sheet, setSheet] = useState(false)

  const value = ratingOf(rating.core)
  const decisions = rating.core.decisions
  const provisional = isProvisional(decisions)
  const { band, next, toNext } = bandProgress(value)
  const left = PROVISIONAL_DECISIONS - decisions
  const link =
    'text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground'

  return (
    <Card>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <CardLabel>Rank</CardLabel>
        <p className="text-right text-xs text-muted-foreground/70">
          Earned on your decisions, not your chips
        </p>
      </div>
      <BandLadder rating={value} provisional={provisional} />
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className="text-sm text-muted-foreground tabular-nums">
          {provisional ? (
            `Ranked after ${left} more ${left === 1 ? 'hand' : 'hands'}.`
          ) : (
            <>
              <span className="font-medium text-foreground">{band.name}</span>
              {next ? ` · ${points(toNext)} to ${next.name}` : ' · the top band'}
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              sound.play('tap')
              setSheet(true)
            }}
            className={link}
          >
            How it’s graded
          </button>
          <Link href="/game/leaderboard" className={link}>
            Leaderboard
          </Link>
        </div>
      </div>
      {member && !provisional && rating.history.length >= 2 && (
        <LineGraph
          points={rating.history.map((p) => ({
            x: Date.parse(`${p.date}T12:00:00Z`),
            y: p.rating,
          }))}
          caption={(i) => dayLabel(rating.history[i].date)}
          minSpan={100}
          accent={accent}
          className="mt-4 h-32 w-full"
        />
      )}
      <RatingSheet open={sheet} onOpenChange={setSheet} />
    </Card>
  )
}

/**
 * One drill kind's record: the rating, what it means, and the arithmetic under
 * it.
 *
 * The rating is the big number because it is the one that moves and the one
 * worth coming back for, but on its own it is four digits with no unit, and
 * until now four digits with no unit on a tile was the only place any of this
 * could be seen. The sentence under it is the unit: the rating sits on the same
 * scale as the spots, so it can name which shapes of spot it clears (see
 * lib/drills/standing.ts).
 *
 * A record exists here because you answered a spot in that kind, which is a
 * fact about what you did rather than about what you can currently open. Should
 * a kind ever stop being available to somebody, their history of it stays.
 */
function DrillStanding({
  kindId,
  title,
  accent,
}: {
  kindId: DrillKindId
  title: string
  accent: string
}) {
  const record = useProfile((s) => s.drills[kindId])
  if (!record || record.answered === 0) return null

  const accuracy = drillAccuracy(record)
  const line = standingLine(kindId, record.rating)
  const shapes = shapeBreakdown(kindId, record.shapes)
  const history = record.history ?? []
  const ratings = history.map(([, r]) => r)

  return (
    <div className="flex flex-col rounded-2xl bg-foreground/[0.04] p-4">
      <div className="flex items-start justify-between gap-3">
        {/* The title is the way back into the kind: the card is about a thing
            you can go and do again, so the name of it goes there. */}
        <Link
          href={drillHref(kindId, 'stats')}
          className="group -m-1 inline-flex min-w-0 items-center gap-1 rounded-lg p-1 text-sm font-semibold transition hover:text-foreground/80"
        >
          <span className="truncate">{title}</span>
          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
        </Link>
        <div className="shrink-0 text-right">
          <CountUp
            value={record.rating}
            className="block text-2xl font-semibold tabular-nums leading-none"
          />
          <p className="mt-1 text-3xs uppercase tracking-[0.12em] text-muted-foreground">Rating</p>
        </div>
      </div>

      {/* The line over spots answered. Two points is the least a line needs;
          a record always has them after one answer, and a migrated one arrives
          with them. */}
      {history.length >= 2 && (
        <div className="mt-3">
          <RatingGraph history={history} accent={accent} className="h-24 w-full" />
          <div className="mt-1 flex justify-between text-2xs tabular-nums text-muted-foreground/70">
            <span>low {Math.min(...ratings).toLocaleString()}</span>
            <span>high {Math.max(...ratings).toLocaleString()}</span>
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Fact label="Answered" value={record.answered.toLocaleString()} />
        <Fact label="Right" value={accuracy !== null ? `${accuracy}%` : '–'} />
        {/* A personal best, not a streak: nothing here can be lost by being
            away. "Best 1" is one right answer rather than a run, so it waits. */}
        <Fact label="Best run" value={record.bestRun > 1 ? record.bestRun.toLocaleString() : '–'} />
      </div>

      {line && <p className="mt-3 text-sm leading-snug text-muted-foreground">{line}</p>}
      {shapes.length > 0 && (
        <dl className="mt-3 space-y-1 border-t border-foreground/10 pt-3">
          {shapes.map((shape) => (
            <div key={shape.settledBy} className="flex items-baseline justify-between gap-3">
              {/* The label is the ladder's own, so this row and the sentence
                  above it call a shape the same thing. Lower case because that
                  is how ./standing writes them: they are made to sit inside a
                  line, not to head a column. */}
              <dt className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                {shape.label}
              </dt>
              {/* "7 of 21", never 33%. A percentage hides how many answers are
                  under it and invites a comparison between rows that ten
                  answers cannot support. */}
              <dd className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {shape.correct} of {shape.answered}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

/** One small figure under a drill's graph. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-foreground/[0.04] px-2 py-2 text-center">
      <p className="text-base font-semibold tabular-nums leading-none">{value}</p>
      <p className="mt-1 text-3xs uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
    </div>
  )
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
