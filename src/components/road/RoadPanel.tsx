'use client'

// The pieces both roads share beside and under the road itself: the steps of
// one place as a list, the bar across the top of it all, and the button on.

import Link from 'next/link'
import { Check, Lock } from 'lucide-react'
import type { RoadStep } from '@/lib/road/steps'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { ROAD_ART } from './art'

/** A place's model on its own, for the panel and the sheets. */
export function PlaceArt({ name, className }: { name: string; className?: string }) {
  const art = ROAD_ART[name]
  if (!art) return null
  return (
    <img
      src={`/road/${name}.svg`}
      alt=""
      width={art[0]}
      height={art[1]}
      draggable={false}
      className={cn('mx-auto object-contain', className)}
    />
  )
}

export function StepList({
  steps,
  accent,
  next,
}: {
  steps: readonly RoadStep[]
  accent: string
  /** The id of the step you are on, if it is one of these. */
  next: string | null
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {steps.map((step) => (
        <li
          key={step.id}
          className={cn(
            'flex items-center gap-3',
            step.id === next
              ? 'font-semibold'
              : step.done
                ? 'text-foreground'
                : 'text-muted-foreground',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'grid size-5 shrink-0 place-items-center rounded-full border-2',
              step.id === next ? 'border-foreground' : 'border-foreground/25',
            )}
            style={step.done ? { backgroundColor: accent, borderColor: accent } : undefined}
          >
            {step.done && <Check className="size-3 text-cardface" strokeWidth={4} />}
          </span>
          {step.label}
          {step.done && <span className="sr-only">, done</span>}
        </li>
      ))}
    </ul>
  )
}

/** How much of the road is behind you. */
export function RoadProgress({ done, of }: { done: number; of: number }) {
  return (
    <div>
      <p className="text-sm tabular-nums text-muted-foreground">
        {done} of {of} steps
      </p>
      <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
        <div
          className="h-full rounded-full bg-pip transition-[width] duration-700"
          style={{ width: `${of ? (100 * done) / of : 0}%` }}
        />
      </div>
    </div>
  )
}

/** The one big button: on to the next step. */
export function OnButton({
  href,
  locked = false,
  children,
}: {
  href: string
  locked?: boolean
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      className="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      {locked && <Lock aria-hidden className="size-4 shrink-0" />}
      {children}
    </Link>
  )
}

/** The road beside its panel where there is room, and alone where there is not. */
export function RoadLayout({ panel, road }: { panel: React.ReactNode; road: React.ReactNode }) {
  return (
    <div className="@container absolute inset-0">
      <div className="flex h-full">
        <aside className="my-4 ml-6 hidden w-80 shrink-0 flex-col gap-5 overflow-y-auto rounded-3xl border border-foreground/10 bg-card p-6 @4xl:flex">
          {panel}
        </aside>
        <div className="relative min-w-0 flex-1">{road}</div>
      </div>
    </div>
  )
}
