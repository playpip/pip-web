'use client'

/**
 * The way into the review from the end of a game: how you played it, as three
 * counts, and the button. One component for the single-player end card and a
 * multiplayer room's, so a win at one says what a win at the other does.
 *
 * The counts are the review's own (`countMoves` over the kept session), so the
 * card and the screen it opens cannot disagree. Graded on the cards the player
 * could see, never on how a hand turned out. Drawn on the end overlay, which is
 * always dark.
 */

import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { countMoves } from '@/lib/review/heroMove'
import { loadReview, type ReviewSession } from '@/lib/review/session'
import { gradedMoves, MoveTiles } from './GradeChip'

export function ReviewOffer({
  session,
  onReview,
}: {
  /** Null when nothing was kept: the button still stands, without counts. */
  session: ReviewSession | null
  onReview: () => void
}) {
  const counts = useMemo(() => (session ? countMoves(session) : null), [session])
  return (
    <>
      {counts && gradedMoves(counts) > 0 && <MoveTiles counts={counts} className="mb-3" />}
      <button
        type="button"
        onClick={onReview}
        className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
      >
        Game review
        <ChevronRight className="size-4" />
      </button>
    </>
  )
}

/** The same, for the single-player session just played: read once, as the card opens. */
export function LastSessionOffer({ onReview }: { onReview: () => void }) {
  const [session] = useState(loadReview)
  return <ReviewOffer session={session} onReview={onReview} />
}
