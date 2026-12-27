'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppBar } from '@/components/AppBar'
import { ActionBar, Dealing, LockedAnswers, NextButton } from '@/components/drills/felt'
import { type PackResult, PackSummary } from '@/components/drills/pack'
import { MISTAKES_DRILL } from '@/config/drills'
import { included, membershipFor } from '@/config/membership'
import { trackOnce } from '@/lib/analytics'
import { dailyDateKey } from '@/lib/daily'
import {
  type MistakeCard,
  SITTING,
  answerCard,
  dayAfter,
  nextReady,
  readyCards,
} from '@/lib/mistakes/deck'
import { variantOf } from '@/lib/mistakes/spot'
import { loadMistakes, saveMistakes } from '@/lib/mistakes/store'
import { useHydrated } from '@/lib/useHydrated'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { type MistakeItem, MistakeRun } from './MistakeRun'

/**
 * Your mistakes: the drill made of the hands you got wrong.
 *
 * Up to ten that are ready, dearest first. The first time a hand comes back it
 * is the hand you played; after that its cards have changed, so the answer has
 * to be worked out and not remembered (lib/mistakes/spot, `variantOf`).
 */

const LINES = [
  'Every one. Those are not your mistakes any more.',
  'Most of them. The rest come back tomorrow.',
  'Some of them. The ones you missed come back tomorrow.',
  'Not many this time. They come back tomorrow.',
] as const

export function MistakesScreen() {
  const router = useRouter()
  const hydrated = useHydrated()
  const member = useEntitlement()
  const settled = useMembership((state) => state.checked)
  return (
    <div data-felt className="relative flex h-dvh w-full flex-col overflow-hidden">
      <AppBar
        className="z-20"
        leading="back"
        backLabel="Drills"
        showWordmark={false}
        onBack={() => router.push('/game/drills')}
        title={
          <span className="text-sm font-medium text-muted-foreground">{MISTAKES_DRILL.title}</span>
        }
      />
      {!hydrated || !settled ? (
        <Dealing slots={5} />
      ) : included(MISTAKES_DRILL, member) ? (
        <Sitting />
      ) : (
        <Locked />
      )}
    </div>
  )
}

/** Without the membership: how many are waiting, and the way to them. */
function Locked() {
  const router = useRouter()
  const [kept] = useState(() => loadMistakes().length)
  return (
    <>
      <Message
        title={kept === 0 ? 'Nothing kept yet' : `${kept} kept`}
        body="Pip keeps the mistakes from your games. The membership deals them back to you until you get them right."
      />
      <ActionBar>
        <LockedAnswers
          blurb={MISTAKES_DRILL.blurb}
          onJoin={() => router.push(membershipFor('drills'))}
        />
      </ActionBar>
    </>
  )
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
    </div>
  )
}

/** "tomorrow", "in 3 days". */
function until(day: string, today: string): string {
  let days = 1
  while (dayAfter(today, days) < day) days++
  return days === 1 ? 'tomorrow' : `in ${days} days`
}

const itemOf = (card: MistakeCard): MistakeItem => ({
  id: card.id,
  from: `${card.venueName}, hand ${card.record.handNo}${card.seen > 0 ? ', with other cards' : ''}`,
  spot: () => (card.seen === 0 ? card : variantOf(card, card.record.handNo * 7_919 + card.seen)),
})

type Phase =
  | { at: 'rest' }
  | { at: 'play'; items: MistakeItem[]; early: boolean }
  | { at: 'done'; results: PackResult[] }

/** Mounted on the client only, so the deck is read in the state initialisers. */
function Sitting() {
  const router = useRouter()
  const [today] = useState(() => dailyDateKey())
  const [deck, setDeck] = useState(loadMistakes)
  const play = (cards: readonly MistakeCard[], early: boolean): Phase => {
    trackOnce('mistakes-started')
    return { at: 'play', items: cards.slice(0, SITTING).map(itemOf), early }
  }
  const [phase, setPhase] = useState<Phase>(() => {
    const ready = readyCards(deck, today)
    return ready.length > 0 ? play(ready, false) : { at: 'rest' }
  })
  const early = phase.at === 'play' && phase.early

  const onAnswer = useCallback(
    (id: string, result: PackResult) => {
      // Played before it was ready, a right answer does not move it on: the
      // wait is what makes the next one worth something. A miss still counts.
      if (early && result.correct) return
      // Read again: a game in another tab may have added to it.
      const next = answerCard(
        loadMistakes(),
        id,
        { right: result.correct, unsure: result.unsure },
        today,
      )
      saveMistakes(next)
      setDeck(next)
    },
    [early, today],
  )
  const onDone = useCallback((results: PackResult[]) => {
    trackOnce('mistakes-finished')
    setDeck(loadMistakes())
    setPhase({ at: 'done', results })
  }, [])

  if (phase.at === 'play') {
    return <MistakeRun items={phase.items} onAnswer={onAnswer} onDone={onDone} />
  }

  const ready = readyCards(deck, today)
  if (phase.at === 'done') {
    return (
      <PackSummary
        title={MISTAKES_DRILL.title}
        lines={LINES}
        results={phase.results}
        again={ready.length > 0 ? `Play ${Math.min(SITTING, ready.length)} more` : 'Find a table'}
        onAgain={() => (ready.length > 0 ? setPhase(play(ready, false)) : router.push('/game'))}
      />
    )
  }

  const next = nextReady(deck, today)
  if (deck.length === 0 || next === null) {
    return (
      <>
        <Message
          title="No mistakes yet"
          body="Play a few hands of Hold’em. When a move costs you, the hand is kept here to play again."
        />
        <ActionBar>
          <NextButton label="Find a table" onClick={() => router.push('/game')} />
        </ActionBar>
      </>
    )
  }
  return (
    <>
      <Message
        title="None ready today"
        body={`${deck.length} ${deck.length === 1 ? 'mistake is' : 'mistakes are'} resting. The next one is ready ${until(next, today)}.`}
      />
      <ActionBar>
        <NextButton
          label="Play them anyway"
          onClick={() =>
            setPhase(
              play(
                [...deck].sort((a, b) => b.move.cost - a.move.cost),
                true,
              ),
            )
          }
        />
      </ActionBar>
    </>
  )
}
