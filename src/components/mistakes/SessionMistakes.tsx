'use client'

import { useState } from 'react'
import { AppBar } from '@/components/AppBar'
import { type PackResult, PackSummary } from '@/components/drills/pack'
import type { MistakeSpot } from '@/lib/mistakes/spot'
import { type MistakeItem, MistakeRun } from './MistakeRun'

/**
 * The mistakes from one game, played again from its review: the same cards,
 * your move. It does not touch the deck. They are in there already, and the
 * day they were made is too soon for a right answer to mean much.
 */

const LINES = [
  'Every one, this time.',
  'Most of them. Open the review for the ones you missed.',
  'Some of them. Open the review for the ones you missed.',
  'Not many this time. The review goes through each one.',
] as const

export function SessionMistakes({
  venueName,
  spots,
  onBack,
}: {
  venueName: string
  spots: readonly MistakeSpot[]
  onBack: () => void
}) {
  const [items] = useState<MistakeItem[]>(() =>
    spots.map((spot) => ({
      id: String(spot.record.handNo),
      from: `Hand ${spot.record.handNo}`,
      spot: () => spot,
    })),
  )
  const [round, setRound] = useState(0)
  const [results, setResults] = useState<PackResult[] | null>(null)
  return (
    <div data-felt className="relative flex h-dvh w-full flex-col overflow-hidden">
      <AppBar
        className="z-20"
        leading="back"
        chrome={false}
        showWordmark={false}
        backLabel="Summary"
        onBack={onBack}
        title={<span className="text-sm font-medium text-muted-foreground">{venueName}</span>}
      />
      {results ? (
        <PackSummary
          title="Your mistakes"
          lines={LINES}
          results={results}
          again="Play them again"
          onAgain={() => {
            setResults(null)
            setRound((n) => n + 1)
          }}
          back={{ label: 'Summary', leave: onBack }}
        />
      ) : (
        <MistakeRun key={round} items={items} onDone={setResults} />
      )}
    </div>
  )
}
