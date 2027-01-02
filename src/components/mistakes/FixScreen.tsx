'use client'

// Fix it now (lib/fix): the mistake that cost the run most, asked again, and the
// same decision twice more with other cards. Opened from the end of a run.
//
// The free one is spent on the first answer and not on opening it, so looking
// and going back costs nothing. It does not touch the deck of mistakes: this one
// is in there already, and the day it was made is too soon for a right answer to
// say much (mistakes/SessionMistakes).

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppBar } from '@/components/AppBar'
import { ActionBar, Dealing, LockedAnswers, NextButton } from '@/components/drills/felt'
import { type PackResult, PackSummary } from '@/components/drills/pack'
import { membershipFor } from '@/config/membership'
import { tablePagePath, venueById } from '@/config/venues'
import { trackOnce } from '@/lib/analytics'
import { dailyDateKey } from '@/lib/daily'
import { fixFree, fixHands, mistakeCost, mistakeName, worstMistake } from '@/lib/fix'
import { loadReview } from '@/lib/review/session'
import { useHydrated } from '@/lib/useHydrated'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { MistakeRun } from './MistakeRun'

const LINES = [
  'All three. That one is not yours any more.',
  'Two of three. It is coming.',
  'One of three. Worth another look at the review.',
  'None this time. Open the review and read why, then come back to it.',
] as const

export function FixScreen() {
  const router = useRouter()
  const hydrated = useHydrated()
  const settled = useMembership((s) => s.checked)
  return (
    <div data-felt className="relative flex h-dvh w-full flex-col overflow-hidden">
      <AppBar
        className="z-20"
        leading="back"
        backLabel="Home"
        showWordmark={false}
        onBack={() => router.push('/game')}
        title={<span className="text-sm font-medium text-muted-foreground">Fix it now</span>}
      />
      {!hydrated || !settled ? <Dealing slots={5} /> : <Fix />}
    </div>
  )
}

/** Mounted on the client only, so the session is read in the state initialiser. */
function Fix() {
  const router = useRouter()
  const member = useEntitlement()
  const spendFix = useProfile((s) => s.spendFix)
  // Asked once, as it opens: spending it must not shut the run it was spent on.
  const [open] = useState(() => member || fixFree(useProfile.getState().fixedOn, dailyDateKey()))
  const [{ spot, venue }] = useState(() => {
    const session = loadReview()
    return { spot: worstMistake(session), venue: session ? venueById(session.venueId) : undefined }
  })
  const [items] = useState(() =>
    spot
      ? fixHands(spot).map((hand, i) => ({
          id: String(i),
          from:
            i === 0
              ? `Hand ${spot.record.handNo}. ${mistakeName(spot)} that cost ${mistakeCost(spot)}.`
              : 'The same decision, other cards',
          spot: hand,
        }))
      : [],
  )
  const [results, setResults] = useState<PackResult[] | null>(null)
  const [round, setRound] = useState(0)
  const back = venue ? tablePagePath(venue) : '/game'

  if (!spot) {
    return (
      <>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Nothing to fix</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            Your last game has no mistake in it worth asking again. Play another and see.
          </p>
        </div>
        <ActionBar>
          <NextButton label="Find a table" onClick={() => router.push('/game')} />
        </ActionBar>
      </>
    )
  }
  if (!open) {
    return (
      <>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">{mistakeName(spot)}</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            It cost you {mistakeCost(spot)}. Today’s free fix is used, and there is another
            tomorrow.
          </p>
        </div>
        <ActionBar>
          <LockedAnswers
            blurb="Every mistake, asked again until it stops being one."
            onJoin={() => router.push(membershipFor('drills'))}
          />
        </ActionBar>
      </>
    )
  }
  if (results) {
    return (
      <PackSummary
        title="Fix it now"
        lines={LINES}
        results={results}
        again="Back to the table"
        onAgain={() => router.push(back)}
        onLesson={() => {
          setResults(null)
          setRound((n) => n + 1)
        }}
        lessonLabel="Go again"
        back={{ label: 'Home', leave: () => router.push('/game') }}
      />
    )
  }
  return (
    <MistakeRun
      key={round}
      items={items}
      onAnswer={() => {
        if (!member) spendFix(dailyDateKey())
      }}
      onDone={(done) => {
        trackOnce('fix-finished')
        setResults(done)
      }}
    />
  )
}
