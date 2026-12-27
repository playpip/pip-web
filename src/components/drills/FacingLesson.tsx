'use client'

import { MotionConfig } from 'framer-motion'
import {
  type FacingFrom,
  type RaisedFrom,
  type RaisingSeat,
  facingLists,
  raisingHands,
} from '@/config/facingRaise'
import { seatById } from '@/config/positions'
import {
  BAND_ROUGHLY,
  HAND_BANDS,
  TOTAL_COMBOS,
  chartHand,
  comboCount,
} from '@/config/startingHands'
import { cn } from '@/lib/utils'
import { CardLesson, type LessonCard, Prose } from './CardLesson'

/**
 * The lesson before the facing-a-raise pack: three cards, one idea.
 *
 * **Every hand and every share on these cards is read off the chart the pack
 * grades from**, so the lesson cannot teach one the pack marks another way.
 */

const share = (hands: readonly string[]) =>
  Math.round((hands.reduce((n, hand) => n + comboCount(hand), 0) / TOTAL_COMBOS) * 100)

/** Card one: a raise is information. */
function SomebodyRaisedCard() {
  const seats = (['utg', 'mp', 'co', 'btn'] as const satisfies readonly RaisingSeat[]).map(
    (seat) => ({ seat, pct: share(raisingHands(seat)) }),
  )
  return (
    <>
      <div className="space-y-1.5">
        <p className="text-2xs uppercase tracking-[0.18em] text-muted-foreground">
          Hands each seat raises first
        </p>
        {seats.map(({ seat, pct }) => (
          <div key={seat} className="flex items-center gap-3">
            <span className="w-10 shrink-0 text-2xs font-semibold">{seatById(seat).short}</span>
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-foreground/[0.08]">
              <span
                className="block h-full rounded-full bg-emerald-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="w-10 shrink-0 text-right text-2xs tabular-nums text-muted-foreground">
              {pct}%
            </span>
          </div>
        ))}
      </div>
      <Prose>
        <p>
          The opening chart is for when everybody folds to you. Once somebody has raised, they have
          told you something: <strong>they like their hand</strong>.
        </p>
        <p>
          How much depends on the seat. The first to act raises about {BAND_ROUGHLY.any.text}. The
          button raises about {BAND_ROUGHLY.late.text}. So look at <strong>who raised</strong>{' '}
          before you look at your own cards.
        </p>
      </Prose>
    </>
  )
}

/** The chart for one cut, as a grid. */
function Grid({ from, you, title }: { from: RaisedFrom; you: FacingFrom; title: string }) {
  const lists = facingLists(from, you)
  return (
    <figure className="min-w-0 flex-1 space-y-1.5">
      <figcaption className="text-2xs font-medium text-muted-foreground">{title}</figcaption>
      <div
        className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-px"
        role="img"
        aria-label={`${title}. Re-raise ${lists.raise.join(', ')}. Call ${lists.call.join(', ')}. Fold the rest.`}
      >
        {Array.from({ length: 169 }, (_, i) => {
          const hand = chartHand(Math.floor(i / 13), i % 13)
          return (
            <span
              key={hand}
              title={hand}
              className={cn(
                'aspect-square rounded-[1px]',
                lists.raise.includes(hand)
                  ? 'bg-primary'
                  : lists.call.includes(hand)
                    ? 'bg-emerald-500/70'
                    : HAND_BANDS[hand] !== undefined
                      ? 'bg-foreground/[0.14]'
                      : 'bg-foreground/[0.05]',
              )}
            />
          )
        })}
      </div>
    </figure>
  )
}

function Key() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted-foreground" aria-hidden>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] bg-primary" /> Re-raise
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] bg-emerald-500/70" /> Call
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] bg-foreground/[0.14]" /> You would have raised it
        first
      </span>
    </div>
  )
}

/** Card two: tighter than you would open. */
function BetterThanOpenCard() {
  return (
    <>
      <div className="flex gap-4">
        <Grid from="early" you="position" title="An early seat raised" />
        <Grid from="late" you="position" title="A late seat raised" />
      </div>
      <Key />
      <Prose>
        <p>
          You need a better hand to play against a raise than to make one. KJ offsuit is fine to
          raise on the button. Against a raise it makes second-best pairs, so fold it.
        </p>
        <p>
          <strong>Re-raise</strong> the hands that beat most of what they raise.{' '}
          <strong>Call</strong> with pairs and strong suited hands, which can win a big pot when
          they hit. Fold the rest.
        </p>
      </Prose>
    </>
  )
}

/** Card three: the big blind. */
function BigBlindCard() {
  return (
    <>
      <div className="flex gap-4">
        <Grid from="early" you="bigBlind" title="An early seat raised" />
        <Grid from="late" you="bigBlind" title="A late seat raised" />
      </div>
      <Key />
      <Prose>
        <p>
          In the big blind you have already paid part of the price, and nobody is left to act behind
          you. So <strong>call with every pair and every suited hand</strong> you would ever raise,
          whoever raised.
        </p>
        <p>
          Be pickier when your two cards are different suits. You act first for the rest of the
          hand, and weak hands like A5 offsuit cost more than they win.
        </p>
      </Prose>
    </>
  )
}

const CARDS: readonly LessonCard[] = [
  { title: 'Who raised?', body: SomebodyRaisedCard },
  { title: 'Better than a raise', body: BetterThanOpenCard },
  { title: 'In the big blind', body: BigBlindCard },
]

export function FacingLesson({ onDone }: { onDone: () => void }) {
  return (
    <MotionConfig reducedMotion="user">
      <CardLesson name="Facing a raise" cards={CARDS} onDone={onDone} />
    </MotionConfig>
  )
}
