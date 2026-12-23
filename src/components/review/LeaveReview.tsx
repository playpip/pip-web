'use client'

/**
 * The review's card on a "leave the table?" dialog: the session's own numbers
 * and a button that leaves and opens the review. Shared by the single-player
 * dialog and a multiplayer room's.
 *
 * It was one underlined line under the buttons, which nobody read as the
 * review (Will, 2026-12-20). For everybody since 2026-12-21: the summary is
 * free and one full review a day is (lib/membership/freeReview), and the
 * review's own page says which.
 */

import { useState } from 'react'
import { countMoves } from '@/lib/review/heroMove'
import type { ReviewSession } from '@/lib/review/session'
import { gradedMoves, MoveTiles } from './GradeChip'

export function LeaveReview({
  load,
  label,
  onReview,
}: {
  /** Reads the kept session, once, as the dialog opens. */
  load: () => ReviewSession | null
  label: string
  onReview: () => void
}) {
  const [session] = useState(() => {
    const kept = load()
    return kept && { hands: kept.hands.length, counts: countMoves(kept) }
  })
  return (
    <div className="mt-2 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3">
      {session && session.hands > 0 && (
        <>
          <p className="px-1 pb-2.5 text-sm text-muted-foreground">
            How you played{' '}
            <span className="font-medium text-foreground">
              {session.hands} {session.hands === 1 ? 'hand' : 'hands'}
            </span>
          </p>
          {gradedMoves(session.counts) > 0 && (
            <MoveTiles counts={session.counts} className="mb-3" />
          )}
        </>
      )}
      <button
        type="button"
        onClick={onReview}
        className="flex min-h-11 w-full items-center justify-center rounded-xl bg-foreground/[0.08] py-2.5 text-sm font-semibold transition hover:bg-foreground/[0.14] active:scale-[0.98]"
      >
        {label}
      </button>
    </div>
  )
}
