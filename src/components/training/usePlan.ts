'use client'

import { useEffect, useMemo } from 'react'
import { dailyDateKey } from '@/lib/daily'
import { deepRead } from '@/lib/deepCoach'
import { type PlanFacts, type PlanRecord, planFor } from '@/lib/plan'
import { useProfile } from '@/store/profile'

/**
 * This week's plan, from the player's own games (lib/plan).
 *
 * `keep` stores it, which is what starts its counters, and only a member's is
 * kept: for anybody else it is worked out to show them what theirs would be,
 * and is worked out again next time. Call it once the profile has been read.
 */
export function usePlan(keep: boolean): { plan: PlanRecord; facts: PlanFacts; today: string } {
  const tendencies = useProfile((s) => s.tendencies)
  const stats = useProfile((s) => s.stats)
  const venueRecords = useProfile((s) => s.venueRecords)
  const rollHistory = useProfile((s) => s.rollHistory)
  const reviewStats = useProfile((s) => s.reviewStats)
  const lessons = useProfile((s) => s.lessons)
  const drills = useProfile((s) => s.drills)
  const was = useProfile((s) => s.plan)
  const setPlan = useProfile((s) => s.setPlan)
  const today = dailyDateKey()
  const facts = useMemo<PlanFacts>(
    () => ({
      read: deepRead({ tendencies, stats, venueRecords, rollHistory, reviewStats }),
      lessons,
      drills,
      tournamentsEntered: stats.tournamentsEntered,
    }),
    [tendencies, stats, venueRecords, rollHistory, reviewStats, lessons, drills],
  )
  const plan = useMemo(() => planFor(was, facts, today), [was, facts, today])
  useEffect(() => {
    if (keep && plan !== was) setPlan(plan)
  }, [keep, plan, was, setPlan])
  return { plan, facts, today }
}
