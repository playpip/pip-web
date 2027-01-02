'use client'

// Webb's weekly plan (lib/plan, docs/training.md): what it is about, three things
// to do, and on Sunday how it went. The membership's.
//
// Without the membership it is the same page with the player's own finding on it
// and the tasks out of reach, so what is for sale is what they would get.

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Check, ChevronRight, Lock, TrendingDown, TrendingUp } from 'lucide-react'
import { PageShell } from '@/components/PageShell'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Splash } from '@/components/Splash'
import { drillHref } from '@/components/drills/exit'
import { PlaceArt } from '@/components/road/RoadPanel'
import { characterById } from '@/config/cast'
import { drillKind } from '@/config/drills'
import { COURSE } from '@/config/lessons'
import { membershipFor } from '@/config/membership'
import { trackOnce } from '@/lib/analytics'
import {
  PLAN_ANSWERS,
  PLAN_TABLES,
  type PlanResult,
  type PlanTask,
  daysLeft,
  planDone,
  planLeak,
  planLesson,
  planResult,
  planTasks,
} from '@/lib/plan'
import { sound } from '@/lib/sound'
import { useHydrated } from '@/lib/useHydrated'
import { cn } from '@/lib/utils'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { usePlan } from './usePlan'

export function WeekScreen() {
  const router = useRouter()
  const hydrated = useHydrated()
  const settled = useMembership((s) => s.checked)
  if (!hydrated || !settled) return <Splash />
  return (
    <PageShell leading="back" backLabel="Menu" onBack={() => router.push('/game')}>
      <Week />
    </PageShell>
  )
}

/** The model of the level a lesson is in, for the picture. */
export function lessonArt(id: string): string {
  const level = COURSE.find((l) => l.items.some((i) => i.kind === 'lesson' && i.id === id))
  return `learn-${level?.level ?? 1}`
}

function Week() {
  const member = useEntitlement()
  const { plan, facts, today } = usePlan(member)
  const webb = characterById('webb')
  const leak = planLeak(plan, facts.read)
  const lesson = planLesson(plan)
  const drill = drillKind(plan.drill)
  const tasks = planTasks(plan, facts)
  const left = daysLeft(today)
  const done = member && planDone(tasks)
  const result = planResult(plan, facts.read)
  useEffect(() => trackOnce('week-opened'), [])

  const words: Record<PlanTask['id'], { title: string; line: string; href: string }> = {
    lesson: {
      title: lesson.title,
      line: `Lesson. ${lesson.hook}`,
      href: `/game/lessons/${lesson.id}`,
    },
    drill: {
      title: drill.title,
      line: `Practice. ${PLAN_ANSWERS} spots this week.`,
      href: drillHref(drill.id, 'app'),
    },
    tables: {
      title: 'Use it',
      line: `${PLAN_TABLES} tournaments, any table, with this in mind.`,
      href: '/game/ladder',
    },
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="@container mx-auto flex w-full max-w-4xl flex-col gap-6"
    >
      <header className="flex items-center gap-4 px-1">
        {webb && <PlayerAvatar spec={webb.avatar} size={56} className="hidden @[16rem]:block" />}
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Webb’s week</h1>
          <p className="mt-1 text-muted-foreground">
            {left === 1 ? 'The last day. A new one tomorrow.' : `${left} days left in this one.`}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="relative isolate flex flex-col overflow-hidden rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-4 @[16rem]:p-6">
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(60%_80%_at_50%_30%,color-mix(in_oklch,var(--color-pip)_22%,transparent),transparent)]"
          />
          <PlaceArt name={lessonArt(plan.lesson)} className="h-52" />
          <p className="mt-4 text-sm font-medium text-pip">This week</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-balance">
            {leak?.title ?? lesson.title}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {leak
              ? leak.finding
              : plan.finding
                ? 'This one has gone from your report. Finish the week anyway.'
                : 'Not enough hands for a report yet, so the next page of the book.'}
          </p>
          {leak && (
            <p className="mt-4 rounded-2xl bg-foreground/[0.05] px-4 py-3 text-sm leading-relaxed">
              {leak.advice}
            </p>
          )}
        </section>

        <div className="flex flex-col gap-3">
          <ol className="flex flex-col gap-3">
            {tasks.map((task) => (
              <li key={task.id}>
                <Task task={task} {...words[task.id]} locked={!member} />
              </li>
            ))}
          </ol>
          {member ? (
            <Result result={result} sunday={left === 1} done={done} />
          ) : (
            <section className="flex flex-col gap-4 rounded-3xl bg-pip/12 p-4 ring-1 @[16rem]:p-6 ring-inset ring-pip/30">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  A plan a week, off your play
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Webb reads your games, picks the one thing costing you most, and sets a lesson,
                  some practice and a few tables. On Sunday he counts whether it worked.
                </p>
              </div>
              <Link
                href={membershipFor('plan')}
                onClick={() => sound.play('tap')}
                className="flex min-h-13 items-center justify-center rounded-2xl bg-primary px-3 py-3 text-center font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
              >
                See the membership
              </Link>
            </section>
          )}
        </div>
      </div>
    </motion.div>
  )
}

function Task({
  task,
  title,
  line,
  href,
  locked,
}: {
  task: PlanTask
  title: string
  line: string
  href: string
  locked: boolean
}) {
  const done = !locked && task.have >= task.need
  const body = (
    <>
      <span
        aria-hidden
        className={cn(
          'hidden size-11 shrink-0 place-items-center rounded-full border-2 @[16rem]:grid text-sm font-semibold tabular-nums',
          done ? 'border-pip bg-pip text-cardface' : 'border-foreground/15 text-muted-foreground',
        )}
      >
        {done ? (
          <Check className="size-5" strokeWidth={3.5} />
        ) : locked ? (
          <Lock className="size-4" />
        ) : (
          `${task.have}`
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-snug tracking-tight">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{line}</span>
        {!locked && task.need > 1 && (
          <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
            <motion.span
              className="block h-full rounded-full bg-pip"
              initial={{ width: 0 }}
              animate={{ width: `${(100 * task.have) / task.need}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 22, delay: 0.25 }}
            />
          </span>
        )}
        <span className="sr-only">{done ? ', done' : `, ${task.have} of ${task.need}`}</span>
      </span>
      {!locked && (
        <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 @[16rem]:block" />
      )}
    </>
  )
  const box =
    'flex w-full items-center gap-4 rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-4 hyphens-auto'
  if (locked) return <div className={cn(box, 'opacity-60')}>{body}</div>
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      className={cn(
        box,
        'group transition hover:border-foreground/25 hover:bg-foreground/[0.05] active:scale-[0.99]',
      )}
    >
      {body}
    </Link>
  )
}

const percent = (n: number) => `${Math.round(n * 100)}%`

/** How it is going, counted and never guessed (lib/plan `planResult`). */
function Result({ result, sunday, done }: { result: PlanResult; sunday: boolean; done: boolean }) {
  const box = 'flex flex-col gap-3 rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-5'
  if (result.state === 'measured') {
    const Icon = result.better ? TrendingUp : TrendingDown
    return (
      <section className={box}>
        <h2 className="flex items-center gap-2 font-semibold">
          <Icon
            aria-hidden
            className={cn('size-5', result.better ? 'text-emerald-400' : 'text-muted-foreground')}
          />
          {result.better ? 'It is working' : 'Not yet'}
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['Before', result.before],
              ['This week', result.since],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-foreground/[0.05] px-4 py-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight">
                {percent(value)}
              </p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Over {result.sample} since Monday.{' '}
          {result.better
            ? 'Keep doing that.'
            : 'A week is a short time to change a habit. Webb took a decade.'}
        </p>
      </section>
    )
  }
  const line =
    result.state === 'gone'
      ? 'Gone from your report altogether. That is as good as it gets.'
      : result.state === 'early'
        ? `${result.more} more hands like these and Webb can say whether it is working.`
        : done
          ? 'All three done. The next one is set on Monday.'
          : sunday
            ? 'Last day. Whatever is done is done, and nothing is held against you.'
            : 'Do them in any order. Nothing is lost if you do not.'
  return (
    <section className={box}>
      <h2 className="font-semibold">{done ? 'That is the week' : 'How it is going'}</h2>
      <p className="text-sm text-muted-foreground">{line}</p>
    </section>
  )
}
