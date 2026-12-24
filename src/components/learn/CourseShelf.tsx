'use client'

import Link from 'next/link'
import { BookOpen, ChevronRight, CircleHelp, FileText, Lock, Play, Target } from 'lucide-react'
import { drillHref } from '@/components/drills/exit'
import { PlayingCard } from '@/components/PlayingCard'
import { canPlayDrill, drillKind, membershipForDrill } from '@/config/drills'
import { guideBySlug } from '@/config/learn'
import {
  COURSE,
  type CourseItem,
  type CourseLevel,
  type LessonId,
  canTakeLesson,
  lessonById,
  lessonQuestions,
  membershipForLesson,
} from '@/config/lessons'
import { cardFromString } from '@/lib/poker/cards'
import { sound } from '@/lib/sound'
import { guideHref, useInApp } from './place'
import { useHydrated } from '@/lib/useHydrated'
import { cn } from '@/lib/utils'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { useProfile } from '@/store/profile'

/**
 * Lessons with Webb, on the Learn shelf: five levels, and what is in each.
 *
 * **What is built is a way in, what is paid says so, and what is not built says
 * that.** A lesson or a pack you can play is a row that takes you there; one
 * that comes with the membership wears the padlock and the same plain line the
 * drills room uses, and a tap goes to /membership (docs/membership.md: invited,
 * never uninvited). What the course will teach but does not have yet is on the
 * shelf too, greyed, labelled "Not built yet", and goes nowhere — the house rule
 * is that nothing unbuilt is sold, and a padlock on it would be selling it.
 *
 * **Level 1 is free and says so.** It is the tour, a first lesson and the two
 * free drills; nothing in it is gated or ever will be.
 *
 * **The lessons lead.** Every row used to be the same shape, so the best thing
 * here looked like the articles above it (Will, 2026-12-24). A lesson is a taller
 * row now, with its line said in full and two of the cards it deals, and it comes
 * first in its level. Still one list per level, not a card inside a card.
 *
 * Progress is the drills' own: the rating for a kind you have played, read off
 * the profile. The lessons keep nothing (see LessonScreen), so there is nothing
 * of theirs to show and no "complete" tick to be behind on.
 *
 * **No entrance animation, on purpose.** This is a content page a crawler and
 * the Markdown mirror read from the server render, and a fade-in starts at
 * opacity 0 — which is what a page with no JavaScript would be left showing.
 * The rows press like the drills' tiles instead.
 *
 * The padlocks wait for the membership to be known, like the drills room's, so
 * a member never sees a flash of locks; the server render is the shelf without
 * them, which is also what the Markdown mirror reads.
 */
export function CourseShelf() {
  const inApp = useInApp()
  return (
    <section aria-labelledby="lessons-with-webb" className={cn(!inApp && 'mt-12')}>
      {/* The app's page is called "Learn with Webb" already, just above this. */}
      <h2
        id="lessons-with-webb"
        className={inApp ? 'sr-only' : 'text-xl font-semibold tracking-tight sm:text-2xl'}
      >
        Lessons with Webb
      </h2>
      <p className="mt-1 text-md text-muted-foreground">
        Webb deals a hand and asks what you would do. Level 1 and every guide are free.
      </p>
      {/* A path, not a grid: five steps on one rail, each with a single grouped
          list. The first version was a card per level holding a card per item,
          two columns wide — boxes in boxes, with holes where a level had an odd
          number of things (Will, 2026-09-23: "cluttered and clumsy"). */}
      {/* A container, so the steps can tell when the text size has left them
          no room: under 17rem across (a phone at 150% and up) the number sits
          over the level instead of beside it, and the rows drop their icons
          and chevrons, rather than wrapping each title one letter a line. */}
      <ol className="@container mt-8">
        {COURSE.map((level, index) => (
          <Level key={level.level} level={level} last={index === COURSE.length - 1} />
        ))}
      </ol>
    </section>
  )
}

/** Whether every built thing on a level is free. Level 1, by construction. */
function isFree(level: CourseLevel): boolean {
  return level.items.every((item) => {
    if (item.kind === 'drill') return !drillKind(item.id).membersOnly
    if (item.kind === 'lesson') return !lessonById(item.id).membersOnly
    return item.kind === 'tour' || item.kind === 'guide'
  })
}

function Level({ level, last }: { level: CourseLevel; last: boolean }) {
  const free = isFree(level)
  const built = level.items.filter((item) => item.kind !== 'planned')
  const planned = level.items.flatMap((item) => (item.kind === 'planned' ? [item.title] : []))
  const empty = built.length === 0
  const inApp = useInApp()
  // In the app the lessons and the tour are the rows, and what there is to read
  // and practise folds under them: as a row each it was twenty more, and the
  // shelf ran to six screens of a phone. The website keeps a row for every
  // guide, because there the line under the title is what a reader (and a
  // search) goes by.
  const rows = inApp ? built.filter((i) => i.kind === 'lesson' || i.kind === 'tour') : built
  return (
    <li
      className={cn(
        'relative pt-12 @[17rem]:pl-12 @[17rem]:pt-0 @[36rem]:pl-14',
        last ? 'pb-0' : 'pb-10',
      )}
    >
      {/* The rail between one step and the next. */}
      {!last && (
        <span
          aria-hidden
          className="absolute bottom-0 left-[1.0625rem] top-11 hidden w-px bg-foreground/10 @[17rem]:block"
        />
      )}
      <span
        aria-hidden
        className={cn(
          'absolute left-0 top-0 grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums',
          empty
            ? 'border border-dashed border-foreground/20 text-muted-foreground'
            : 'bg-primary text-primary-foreground',
        )}
      >
        {level.level}
      </span>

      <div className="flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1">
        <h3
          className={cn('text-lg font-semibold tracking-tight', empty && 'text-muted-foreground')}
        >
          <span className="sr-only">Level {level.level}: </span>
          {level.title}
        </h3>
        {!empty && (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-2xs font-medium',
              free
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-foreground/[0.06] text-muted-foreground',
            )}
          >
            {free ? 'Free' : 'Members'}
          </span>
        )}
      </div>
      <p className="mt-0.5 text-md leading-relaxed text-muted-foreground">{level.blurb}</p>

      {!empty && (
        <ul className="mt-4 divide-y divide-foreground/[0.07] overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.02]">
          {rows.map((item) => (
            <li key={itemKey(item)}>
              <Item item={item} />
            </li>
          ))}
          {inApp && <Extras items={built} />}
        </ul>
      )}

      {planned.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground/80">
          <span className="font-medium">Not built yet:</span> {planned.join(' · ')}
        </p>
      )}
    </li>
  )
}

const itemKey = (item: CourseItem) =>
  item.kind === 'planned'
    ? `planned:${item.title}`
    : item.kind === 'tour'
      ? 'tour'
      : item.kind === 'guide'
        ? `guide:${item.slug}`
        : // A lesson and its drill can share an id (pot-odds), so the kind leads.
          `${item.kind}:${item.id}`

/** What a row on the shelf says and where it goes, before the membership is asked. */
function rowFor(
  item: Exclude<CourseItem, { kind: 'planned' | 'lesson' }>,
  /** On the app's shelf: every row opens inside the app and comes back to it. */
  inApp: boolean,
): {
  label: string
  title: string
  blurb: string
  href: string
  icon: typeof BookOpen
  paid: boolean
  drill: ReturnType<typeof drillKind> | null
} {
  if (item.kind === 'guide') {
    const guide = guideBySlug(item.slug)
    if (!guide) throw new Error(`No guide ${item.slug}`)
    const answer = guide.kind === 'answer'
    return {
      label: answer ? 'Quick answer' : 'Guide',
      title: guide.title,
      blurb: guide.description,
      href: guideHref(guide.slug, inApp),
      icon: answer ? CircleHelp : FileText,
      paid: false,
      drill: null,
    }
  }
  if (item.kind === 'tour') {
    return {
      label: 'Tour',
      title: 'Learn poker in three minutes',
      blurb: 'The order of play and what beats what, in eight short pages.',
      href: inApp ? '/game/learn/tour' : '/tutorial?from=learn',
      icon: BookOpen,
      paid: false,
      drill: null,
    }
  }
  const kind = drillKind(item.id)
  return {
    label: 'Practice',
    title: kind.title,
    blurb: kind.blurb,
    href: drillHref(kind.id, inApp ? 'app' : 'learn'),
    icon: Target,
    paid: Boolean(kind.membersOnly),
    drill: kind,
  }
}

/** What there is to read and to practise on a level, as links in a line each. */
function Extras({ items }: { items: readonly CourseItem[] }) {
  const guides = items.flatMap((i) => (i.kind === 'guide' ? [i] : []))
  const drills = items.flatMap((i) => (i.kind === 'drill' ? [i] : []))
  return (
    <>
      {guides.length > 0 && (
        <ExtraLine title="Read" note="Free">
          {guides.map((item) => (
            <Chip key={item.slug} item={item} />
          ))}
        </ExtraLine>
      )}
      {drills.length > 0 && (
        <ExtraLine title="Practise">
          {drills.map((item) => (
            <Chip key={item.id} item={item} />
          ))}
        </ExtraLine>
      )}
    </>
  )
}

function ExtraLine({
  title,
  note,
  children,
}: {
  title: string
  note?: string
  children: React.ReactNode
}) {
  return (
    <li className="px-4 py-3.5">
      <p className="text-xs font-medium text-muted-foreground">
        {title}
        {note && <span className="ml-1.5 text-emerald-400">{note}</span>}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">{children}</div>
    </li>
  )
}

function Chip({ item }: { item: Extract<CourseItem, { kind: 'guide' | 'drill' }> }) {
  const { row, href, gated } = useRow(item)
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      aria-label={gated ? `${row.title} — what the membership is` : undefined}
      className="flex items-center gap-1.5 rounded-xl bg-foreground/[0.06] px-3 py-2 text-sm font-medium leading-snug transition hover:bg-foreground/[0.12] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      {gated && <Lock aria-hidden className="size-3 shrink-0 text-muted-foreground" />}
      {row.title}
      {!gated && row.drill && <Rating id={row.drill.id} />}
    </Link>
  )
}

function Item({ item }: { item: Exclude<CourseItem, { kind: 'planned' }> }) {
  return item.kind === 'lesson' ? <LessonRow id={item.id} /> : <PlainRow item={item} />
}

/** A row's words, whether it is locked, and where a tap on it goes. */
function useRow(item: Exclude<CourseItem, { kind: 'planned' | 'lesson' }>) {
  const hydrated = useHydrated()
  const member = useEntitlement()
  const settled = useMembership((state) => state.checked)
  const row = rowFor(item, useInApp())
  const known = hydrated && (!row.paid || settled)
  const gated = known && row.drill !== null && !canPlayDrill(row.drill, member)
  const href = gated && row.drill ? membershipForDrill(row.drill.id) : row.href
  return { row, href, gated }
}

function PlainRow({ item }: { item: Exclude<CourseItem, { kind: 'planned' | 'lesson' }> }) {
  const { row, href, gated } = useRow(item)
  const Icon = row.icon

  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      aria-label={gated ? `${row.title} — what the membership is` : undefined}
      className="group flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-foreground/[0.03] active:bg-foreground/[0.06] motion-reduce:transition-none"
    >
      <span
        className={cn(
          'hidden size-8 shrink-0 place-items-center rounded-full @[17rem]:grid',
          gated
            ? 'bg-foreground/[0.05] text-muted-foreground'
            : 'bg-foreground/[0.07] text-foreground',
        )}
        aria-hidden
      >
        {gated ? <Lock className="size-3.5" /> : <Icon className="size-3.5" />}
      </span>
      <span className="min-w-0 flex-1">
        {/* The title wraps rather than truncating: at 390px an ellipsis ate
            "Learn poker in three minutes" down to "Learn poker i…". The line
            under it is the kind on a phone and the kind plus the blurb wider. */}
        <span className="block font-medium leading-snug">{row.title}</span>
        <span className="mt-0.5 flex items-center gap-2 text-sm text-muted-foreground">
          {item.kind === 'tour' && (
            <span className="shrink-0 rounded-full bg-foreground/[0.07] px-2 py-0.5 text-2xs font-medium">
              Start here
            </span>
          )}
          {item.kind === 'guide' && (
            // Reading is free on every level, including the members' ones, and
            // the row says so where a padlock would otherwise be expected.
            <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-2xs font-medium text-emerald-600 dark:text-emerald-400">
              Free
            </span>
          )}
          <span className="min-w-0 truncate">
            {row.label}
            {gated ? ' · Members' : <span className="hidden sm:inline"> · {row.blurb}</span>}
          </span>
        </span>
      </span>
      {row.drill && !gated && <Rating id={row.drill.id} />}
      <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground/60 transition @[17rem]:block group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
    </Link>
  )
}

/**
 * A lesson on the shelf: its two cards, what you will be able to do, and how
 * often it stops to ask. The cards are the ones its first question deals, so the
 * row shows the hand you are about to play. Locked, the cards stay and the
 * padlock says why; the tap goes where every locked row goes.
 */
function LessonRow({ id }: { id: LessonId }) {
  const lesson = lessonById(id)
  const hydrated = useHydrated()
  const member = useEntitlement()
  const settled = useMembership((state) => state.checked)
  const known = hydrated && (!lesson.membersOnly || settled)
  const gated = known && !canTakeLesson(lesson, member)
  const cards = (lesson.beats.find((beat) => beat.ask) ?? lesson.beats[0]).scene.hero
  return (
    <Link
      href={gated ? membershipForLesson(id) : `/game/lessons/${id}`}
      onClick={() => sound.play('tap')}
      aria-label={gated ? `${lesson.title} — what the membership is` : undefined}
      className="group flex items-center gap-4 bg-foreground/[0.02] px-4 py-4 transition hover:bg-foreground/[0.05] active:bg-foreground/[0.08] motion-reduce:transition-none"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-snug tracking-tight">
          {lesson.title}
        </span>
        <span className="mt-1 block text-sm leading-relaxed text-muted-foreground text-pretty">
          {lesson.hook}
        </span>
        <span className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium">
          {gated ? (
            <Lock aria-hidden className="size-3.5 text-muted-foreground" />
          ) : (
            <Play aria-hidden className="size-3.5 fill-current text-pip" />
          )}
          <span className={gated ? 'text-muted-foreground' : 'text-pip'}>
            {gated ? 'Members' : 'Play'}
          </span>
          <span className="font-normal text-muted-foreground">
            · {lessonQuestions(lesson)} questions
          </span>
        </span>
      </span>
      <span
        aria-hidden
        data-mirror="skip"
        className="hidden shrink-0 pr-2 transition-transform duration-300 group-hover:-translate-y-0.5 @[17rem]:flex motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
      >
        {cards.map((code, i) => (
          <PlayingCard
            key={code}
            card={cardFromString(code)}
            size="sm"
            className={i === 0 ? '-rotate-6' : '-ml-4 mt-1 rotate-6'}
          />
        ))}
      </span>
    </Link>
  )
}

/** Your rating on a kind, once you have answered one. The drills' own mirror. */
function Rating({ id }: { id: string }) {
  const hydrated = useHydrated()
  const record = useProfile((s) => s.drills[id])
  if (!hydrated || !record || record.answered === 0) return null
  return (
    <span className="shrink-0 rounded-full bg-foreground/[0.06] px-2 py-0.5 text-xs font-semibold tabular-nums">
      {record.rating}
    </span>
  )
}
