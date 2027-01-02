// Webb's weekly plan (docs/training.md), the membership's: one thing to work on,
// picked from your own games, and three things to do about it by Sunday.
//
// **Why it exists** (Will, 2027-01-02: "we need to keep people getting better at
// poker and giving them things to do"). Most players with a hundred hands behind
// them had never opened a drill. The report says what is wrong and stops there;
// this turns it into a week.
//
// - **The thing is the report's** (`lib/deepCoach`), the worst finding that was
//   not last week's, so the plan moves on even when a habit does not. With too
//   few hands for a report it is the next lesson of the course instead.
// - **Three tasks**: one lesson, one drill, and some tables to use it at. They
//   are read off counters the profile already keeps.
// - **The result is counted, never guessed**: how often it happened in the play
//   since Monday against all the play before, with the focus's own minimum
//   sample (`lib/report/focus`). Too little play says so.
// - **Nothing is lost by not doing it.** No streak, no red. On Monday there is
//   another one.
//
// Weeks start on Monday, UTC. Pure: the day is passed in.

import {
  BET_PACK_ID,
  FACING_PACK_ID,
  OPEN_PACK_ID,
  RIVER_PACK_ID,
  SHOVE_PACK_ID,
} from '@/config/drills'
import { LESSONS, type LessonId, lessonById } from '@/config/lessons'
import type { DeepRead, Leak } from '@/lib/deepCoach'
import type { DrillKindId } from '@/lib/drills/types'
import { type FocusProgress, focusProgress } from '@/lib/report/focus'

export const PLAN_ANSWERS = 20
export const PLAN_TABLES = 3

export interface PlanRecord {
  /** The Monday it is for, a UTC day key. */
  week: string
  /** The report's finding it works on, or null for a week of the course. */
  finding: string | null
  lesson: LessonId
  drill: DrillKindId
  /** Counters as they stood when it was made: what the tasks count from. */
  from: { answers: number; tables: number; hit: number; of: number }
  lessonDone: boolean
}

/** What helps with each finding. Every one the report can lead with is here. */
export const HELP: Readonly<Record<string, { lesson: LessonId; drill: DrillKindId }>> = {
  'too-loose': { lesson: 'starting-hands', drill: OPEN_PACK_ID },
  'too-tight': { lesson: 'position', drill: OPEN_PACK_ID },
  passive: { lesson: 'bet-sizing', drill: BET_PACK_ID },
  'over-aggressive': { lesson: 'bluffing', drill: BET_PACK_ID },
  'folds-to-pressure': { lesson: 'pot-odds', drill: 'pot-odds' },
  'cannot-fold': { lesson: 'ranges', drill: RIVER_PACK_ID },
  'paying-off': { lesson: 'ranges', drill: RIVER_PACK_ID },
  'too-selective-late': { lesson: 'pot-odds', drill: RIVER_PACK_ID },
  'leaky-preflop': { lesson: 'starting-hands', drill: FACING_PACK_ID },
  'leaky-flop': { lesson: 'outs', drill: 'count-your-outs' },
  'leaky-turn': { lesson: 'pot-odds', drill: 'pot-odds' },
  'leaky-river': { lesson: 'ranges', drill: RIVER_PACK_ID },
  'costly-calls': { lesson: 'pot-odds', drill: RIVER_PACK_ID },
  'costly-folds': { lesson: 'pot-odds', drill: 'pot-odds' },
  'wrong-table': { lesson: 'stack-sizes', drill: SHOVE_PACK_ID },
  'trending-down': { lesson: 'stack-sizes', drill: SHOVE_PACK_ID },
}

const day = (key: string) => new Date(`${key}T00:00:00Z`)
const keyOf = (d: Date) => d.toISOString().slice(0, 10)

/** The Monday of the week a day is in. */
export function weekOf(today: string): string {
  const d = day(today)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return keyOf(d)
}

/** Days left in the week, today included: 7 on Monday, 1 on Sunday. */
export const daysLeft = (today: string): number => 7 - ((day(today).getUTCDay() + 6) % 7)

/** What a plan is made from, and its tasks are counted against. */
export interface PlanFacts {
  read: DeepRead
  lessons: readonly string[]
  drills: Readonly<Record<string, { answered: number } | undefined>>
  tournamentsEntered: number
}

const answersIn = (facts: PlanFacts, drill: DrillKindId) => facts.drills[drill]?.answered ?? 0

/**
 * This week's plan: the one already made, or a new one on a new week. The same
 * object back when nothing changed, so a caller can tell.
 */
export function planFor(was: PlanRecord | null, facts: PlanFacts, today: string): PlanRecord {
  const week = weekOf(today)
  if (was && was.week === week) return was
  const known = facts.read.leaks.filter((leak) => HELP[leak.id])
  // Not the same thing two weeks running while there is anything else to do.
  const leak = known.find((l) => l.id !== was?.finding) ?? known[0] ?? null
  const course = LESSONS.find((l) => !facts.lessons.includes(l.id) && l.practice) ?? null
  const help = leak
    ? HELP[leak.id]
    : {
        lesson: course?.id ?? ('ranges' as const),
        drill: course?.practice ?? RIVER_PACK_ID,
      }
  return {
    week,
    finding: leak?.id ?? null,
    ...help,
    from: {
      answers: answersIn(facts, help.drill),
      tables: facts.tournamentsEntered,
      hit: leak?.counts?.hit ?? 0,
      of: leak?.counts?.of ?? 0,
    },
    lessonDone: false,
  }
}

export interface PlanTask {
  id: 'lesson' | 'drill' | 'tables'
  have: number
  need: number
}

export function planTasks(plan: PlanRecord, facts: PlanFacts): PlanTask[] {
  const upTo = (n: number, need: number) => Math.min(need, Math.max(0, n))
  return [
    { id: 'lesson', have: plan.lessonDone ? 1 : 0, need: 1 },
    {
      id: 'drill',
      have: upTo(answersIn(facts, plan.drill) - plan.from.answers, PLAN_ANSWERS),
      need: PLAN_ANSWERS,
    },
    {
      id: 'tables',
      have: upTo(facts.tournamentsEntered - plan.from.tables, PLAN_TABLES),
      need: PLAN_TABLES,
    },
  ]
}

export const planDone = (tasks: readonly PlanTask[]): boolean =>
  tasks.every((t) => t.have >= t.need)

/** The finding the plan works on, as the report has it now. Null once it is gone. */
export const planLeak = (plan: PlanRecord, read: DeepRead): Leak | null =>
  read.leaks.find((l) => l.id === plan.finding) ?? null

export type PlanResult =
  /** The finding is no longer in the report at all. */
  | { state: 'gone' }
  /** A week of the course, or a finding with nothing to count. */
  | { state: 'none' }
  | FocusProgress

export function planResult(plan: PlanRecord, read: DeepRead): PlanResult {
  if (!plan.finding) return { state: 'none' }
  const leak = planLeak(plan, read)
  if (!leak) return read.hands === null ? { state: 'none' } : { state: 'gone' }
  const { hit, of } = plan.from
  return focusProgress({ id: leak.id, since: plan.week, hit, of }, leak) ?? { state: 'none' }
}

/** Two devices' plans: the later week, and for the same week whatever either did. */
export function mergePlan(a: PlanRecord | null | undefined, b: PlanRecord | null | undefined) {
  if (!a || !b) return a ?? b ?? null
  if (a.week !== b.week) return a.week > b.week ? a : b
  // Made twice, on two devices: the one made from fewer answers was made first.
  const first = a.from.tables <= b.from.tables ? a : b
  return { ...first, lessonDone: a.lessonDone || b.lessonDone }
}

/** The lesson's name, for a line about the plan. */
export const planLesson = (plan: PlanRecord) => lessonById(plan.lesson)
