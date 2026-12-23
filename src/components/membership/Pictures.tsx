'use client'

// The pictures on the membership page: a hand marked by the review, a report's
// bars, a drill's spot and a lesson's question.
//
// Drawn here, worked out in `lib/membership/pageSamples`: every verdict, number
// and word comes from the code that does the job in the app, and
// `tests/membershipSamples.test.ts` holds them to it. They are pictures, so
// nothing in them is a button, and the cards are hidden from a screen reader
// while the words around them are not.

import { PlayerAvatar } from '@/components/PlayerAvatar'
import { type CardSize, PlayingCard } from '@/components/PlayingCard'
import { MoveBadge, MoveChip } from '@/components/review/GradeChip'
import { characterById } from '@/config/cast'
import type { MembershipSamples } from '@/lib/membership/pageSamples'
import { cardFromString } from '@/lib/poker/cards'
import { cn } from '@/lib/utils'

function Cards({
  cards,
  size = 'sm',
  className,
}: {
  cards: readonly string[]
  size?: CardSize
  className?: string
}) {
  return (
    <span data-mirror="skip" aria-hidden className={cn('flex gap-1', className)}>
      {cards.map((card) => (
        <PlayingCard key={card} card={cardFromString(card)} size={size} />
      ))}
    </span>
  )
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">
    {children}
  </span>
)

/** An answer as the drill and the lesson show one, but not one you can press. */
export const Choice = ({ children }: { children: React.ReactNode }) => (
  <span className="flex h-9 flex-1 items-center justify-center rounded-xl bg-foreground/[0.08] text-sm font-semibold">
    {children}
  </span>
)

/** The top of the page: one mistake, and what the review says about it. */
export function MistakePicture({ sample }: { sample: MembershipSamples['mistake'] }) {
  return (
    <figure
      data-mirror="skip"
      className="w-full max-w-xl overflow-hidden rounded-3xl border border-foreground/10 bg-foreground/[0.04]"
    >
      <div className="flex flex-col items-center gap-3 bg-[radial-gradient(ellipse_at_50%_30%,color-mix(in_oklab,var(--color-pip)_26%,var(--color-table-cloth)),var(--color-table-cloth)_80%)] px-3 py-5">
        <Cards cards={sample.board} />
        <Cards cards={sample.hole} />
        <figcaption className="text-center text-sm text-muted-foreground">{sample.said}</figcaption>
      </div>
      <div className="p-4">
        <p className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <MoveBadge verdict={sample.verdict} />
            <MoveChip verdict={sample.verdict} />
          </span>
          <span className="rounded-full bg-foreground/[0.08] px-3 py-1 text-sm font-semibold">
            Best move: {sample.better}
          </span>
        </p>
        <p className="mt-2.5 text-sm leading-relaxed">{sample.line}</p>
      </div>
    </figure>
  )
}

const STREETS = { preflop: 'Before the flop', flop: 'Flop', turn: 'Turn', river: 'River' } as const

/** Where a made-up player's chips go, one bar a street, from the report's own reading. */
function ReportPicture({ sample }: { sample: MembershipSamples['report'] }) {
  return (
    <div className="flex w-full flex-col gap-2.5">
      <Label>Example: big blinds lost per 100 hands</Label>
      <StreetBars streets={sample.streets} />
    </div>
  )
}

export function StreetBars({ streets }: { streets: MembershipSamples['report']['streets'] }) {
  const worst = Math.max(...streets.map((s) => s.bbPer100), 0.1)
  return (
    <div className="flex w-full flex-col gap-2.5">
      {streets.map((s, i) => (
        <div key={s.street} className="flex items-center gap-3 text-sm">
          <span className="w-28 shrink-0 text-muted-foreground">{STREETS[s.street]}</span>
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span
              aria-hidden
              className={cn('h-2.5 rounded-r-sm', i === 0 ? 'bg-suit-red' : 'bg-foreground/25')}
              style={{ width: `${(s.bbPer100 / worst) * 75}%` }}
            />
            <span className="font-medium tabular-nums">{s.bbPer100.toFixed(1)}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

function ReviewPicture({ sample }: { sample: MembershipSamples['bluff'] }) {
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <Cards cards={sample.hole} />
        <Cards cards={sample.board} />
      </div>
      <p className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <MoveBadge verdict={sample.verdict} />
        <MoveChip verdict={sample.verdict} />
        <span className="text-muted-foreground">{sample.said}</span>
      </p>
    </div>
  )
}

function DrillPicture({ sample }: { sample: MembershipSamples['drill'] }) {
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div
        data-mirror="skip"
        className="flex w-full max-w-xs flex-wrap items-end justify-center gap-x-4 gap-y-2"
      >
        <span className="flex flex-col items-center gap-1">
          <Label>You</Label>
          <Cards cards={sample.you} size="xs" />
        </span>
        <span className="flex flex-col items-center gap-1">
          <Label>Board</Label>
          <Cards cards={sample.board} size="xs" />
        </span>
        <span className="flex flex-col items-center gap-1">
          <Label>They</Label>
          <Cards cards={sample.them} size="xs" />
        </span>
      </div>
      <p className="text-sm">
        {sample.toCall} to win {sample.pot}. Is it worth it?
      </p>
      <div aria-hidden data-mirror="skip" className="flex w-full max-w-xs gap-2">
        {sample.choices.map((choice) => (
          <Choice key={choice}>{choice}</Choice>
        ))}
      </div>
    </div>
  )
}

export function LessonPicture({
  sample,
}: {
  sample: MembershipSamples['lesson'] & { board?: string[] }
}) {
  const webb = characterById('webb')
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-start gap-3">
        {webb && <PlayerAvatar spec={webb.avatar} size={44} className="shrink-0" />}
        <p className="rounded-2xl rounded-tl-sm bg-foreground/[0.08] px-3.5 py-2.5 text-sm leading-snug">
          {sample.say}
        </p>
      </div>
      {sample.board && sample.board.length > 0 && (
        <Cards cards={sample.board} className="min-[22rem]:pl-14" />
      )}
      <div className="flex items-center justify-between gap-3 min-[22rem]:pl-14">
        <Cards cards={sample.hole} />
        <span className="text-sm font-semibold">{sample.ask}</span>
      </div>
    </div>
  )
}

/** The picture for a "Get better" feature, or nothing for one without. */
export function FeaturePicture({ id, samples }: { id: string; samples: MembershipSamples }) {
  switch (id) {
    case 'coaching':
      return <ReportPicture sample={samples.report} />
    case 'review':
      return <ReviewPicture sample={samples.bluff} />
    case 'drills':
      return <DrillPicture sample={samples.drill} />
    case 'lessons':
      return <LessonPicture sample={samples.lesson} />
    default:
      return null
  }
}
