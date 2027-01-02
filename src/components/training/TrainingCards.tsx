'use client'

// The two things to come back for, on Home under the ladder (docs/training.md):
// Webb's plan for the week and the month's skill. Each is one line of where you
// are and one tap to the rest.

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { PlaceArt } from '@/components/road/RoadPanel'
import { dailyDateKey } from '@/lib/daily'
import { MONTH_GOAL, monthOf, rightThisMonth, skillFor } from '@/lib/month'
import { planLeak, planLesson, planTasks } from '@/lib/plan'
import { sound } from '@/lib/sound'
import { useAccent } from '@/lib/useAccent'
import { useHydrated } from '@/lib/useHydrated'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { monthName } from './MonthScreen'
import { usePlan } from './usePlan'
import { lessonArt } from './WeekScreen'

/** Hands before either is offered: a newcomer has a game to learn first. */
const FROM_HANDS = 20

export function TrainingCards({ delay = 0 }: { delay?: number }) {
  const hydrated = useHydrated()
  const settled = useMembership((s) => s.checked)
  const hands = useProfile((s) => s.stats.handsPlayed)
  if (!hydrated || !settled || hands < FROM_HANDS) return null
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: 'easeOut' }}
      className="@container"
    >
      <div className="grid grid-cols-1 gap-3 md:gap-4 @[40rem]:grid-cols-2">
        <WeekCard />
        <MonthCard />
      </div>
    </motion.div>
  )
}

function Card({
  href,
  art,
  accent,
  label,
  title,
  line,
  share,
}: {
  href: string
  art: string
  accent: string
  label: string
  title: string
  line: string
  /** How far along, 0 to 1, or null for nothing to draw. */
  share: number | null
}) {
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      className="group relative isolate flex items-center gap-4 overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.02] p-4 transition hover:border-foreground/25 hover:bg-foreground/[0.05] active:scale-[0.99]"
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 -z-10 w-48 opacity-25"
        style={{ background: `radial-gradient(circle at 30% 50%, ${accent}, transparent 70%)` }}
      />
      <PlaceArt
        name={art}
        className="hidden h-20 w-24 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 @[17rem]:block motion-reduce:transition-none"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-muted-foreground">{label}</span>
        <span className="mt-0.5 block font-semibold leading-snug tracking-tight text-balance">
          {title}
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">{line}</span>
        {share !== null && (
          <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.round(100 * share)}%`, backgroundColor: accent }}
            />
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
    </Link>
  )
}

function WeekCard() {
  const member = useEntitlement()
  const { plan, facts } = usePlan(member)
  const tasks = planTasks(plan, facts)
  const done = tasks.filter((t) => t.have >= t.need).length
  return (
    <Card
      href="/game/week"
      art={lessonArt(plan.lesson)}
      accent="var(--color-pip)"
      label="Webb’s week"
      title={planLeak(plan, facts.read)?.title ?? planLesson(plan).title}
      line={
        !member
          ? 'A plan for it, with the membership'
          : done === tasks.length
            ? 'All done'
            : `${done} of ${tasks.length} done`
      }
      share={member ? tasks.reduce((n, t) => n + t.have / t.need, 0) / tasks.length : null}
    />
  )
}

function MonthCard() {
  const accent = useAccent()
  const month = monthOf(dailyDateKey())
  const right = useProfile((s) => rightThisMonth(s.month, month))
  return (
    <Card
      href="/game/month"
      art="cards"
      accent={accent}
      label={`${monthName(month)}’s skill`}
      title={skillFor(month).title}
      line={`${right} of ${MONTH_GOAL} right`}
      share={Math.min(1, right / MONTH_GOAL)}
    />
  )
}
