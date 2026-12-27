'use client'

import { useState } from 'react'
import { dailyDateKey } from '@/lib/daily'
import { readyCards } from '@/lib/mistakes/deck'
import { loadMistakes } from '@/lib/mistakes/store'

/**
 * "3 ready", or nothing. Mounted on the client only: the deck is this device's.
 * It never says how many are late, because none of them can be.
 */
export function MistakesReady() {
  const [ready] = useState(() => readyCards(loadMistakes(), dailyDateKey()).length)
  if (ready === 0) return null
  return (
    <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
      {ready} ready
    </span>
  )
}
