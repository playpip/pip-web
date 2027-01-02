'use client'

import { useMemo } from 'react'
import type { RoadPlayer } from '@/lib/road/next'
import { useFreerollOnOffer, useSpendableRoll } from '@/lib/useSpendableRoll'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { useProfile } from '@/store/profile'

/** This player, as the roads ask about them (lib/road/next). */
export function useRoadPlayer(): RoadPlayer {
  const records = useProfile((s) => s.venueRecords)
  const exams = useProfile((s) => s.exams)
  const roll = useSpendableRoll()
  const broke = useFreerollOnOffer()
  const entitled = useEntitlement()
  // Not asked for until the membership is known, so a member never sees it flash.
  const member = useMembership((s) => s.checked) ? entitled : true
  return useMemo(
    () => ({ records, exams, member, roll, broke }),
    [records, exams, member, roll, broke],
  )
}
