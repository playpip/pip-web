// The short version of a guide, for reading inside the app.
//
// The written guides answer a search: 1,500 to 2,000 words, and on a phone
// between seven and ten screens of them. The app used to open those very pages,
// and a player who tapped "Pot odds" between two hands got an article (Will,
// 2026-12-24: "super long walls of text"). A brief is the same subject in four
// parts: the answer, one thing to look at or tap, three things to remember, and
// the lesson that plays it out. The long version is one link away and has lost
// nothing.
//
// Every number is computed where the guide computes it, so a brief cannot
// disagree with the page it is short for.

import Link from 'next/link'
import { ArrowRight, BookOpen, Target } from 'lucide-react'
import { DoItWithWebb } from '@/components/learn/DoItWithWebb'
import { LearnFrame } from '@/components/learn/place'
import { WebbFace } from '@/components/learn/WebbFace'
import { drillKind } from '@/config/drills'
import { guideBySlug } from '@/config/learn'
import type { LessonId } from '@/config/lessons'
import type { DrillKindId } from '@/lib/drills/types'

export interface Point {
  /** The thing to remember, in a few words. */
  title: string
  /** Why, in a sentence or two. */
  body: string
}

export function Brief({
  slug,
  answer,
  children,
  points,
  lesson,
  drill,
}: {
  slug: string
  /** The whole subject in a sentence or two, set large. */
  answer: React.ReactNode
  /** The one thing to look at or tap. */
  children: React.ReactNode
  points: readonly [Point, Point, Point]
  lesson: LessonId
  drill: DrillKindId
}) {
  const guide = guideBySlug(slug)
  if (!guide) throw new Error(`No guide "${slug}" to be short for`)
  return (
    <LearnFrame title={guide.title}>
      <p className="text-lg leading-relaxed text-foreground/90 text-pretty">{answer}</p>

      {children}

      <section className="@container mt-10">
        <h2 className="text-lg font-semibold tracking-tight">Three things to remember</h2>
        <ol className="mt-4 space-y-5">
          {points.map((point, i) => (
            <li key={point.title} className="flex flex-col gap-2 @[18rem]:flex-row @[18rem]:gap-4">
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-items-center rounded-full bg-pip/15 text-sm font-semibold tabular-nums text-pip"
              >
                {i + 1}
              </span>
              <div className="min-w-0">
                <h3 className="font-medium leading-7">{point.title}</h3>
                <p className="text-md leading-relaxed text-muted-foreground text-pretty">
                  {point.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <DoItWithWebb lesson={lesson} face={<WebbFace />} />

      <ul className="mt-3 divide-y divide-foreground/[0.07] overflow-hidden rounded-2xl border border-foreground/10">
        <Row
          href={`/game/drills/${drill}?from=app`}
          icon={Target}
          label={`Practise: ${drillKind(drill).title}`}
        />
        <Row href={`/game/learn/${slug}/full`} icon={BookOpen} label="Read the full guide" />
      </ul>
    </LearnFrame>
  )
}

function Row({ href, icon: Icon, label }: { href: string; icon: typeof Target; label: string }) {
  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3 px-4 py-3.5 text-md font-medium transition hover:bg-foreground/[0.03] active:bg-foreground/[0.06] motion-reduce:transition-none"
      >
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">{label}</span>
        <ArrowRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
        />
      </Link>
    </li>
  )
}
