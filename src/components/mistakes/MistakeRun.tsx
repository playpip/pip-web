'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { MotionConfig, motion } from 'framer-motion'
import { ActionBar, Answer, NextButton, NotSure, TalkLine } from '@/components/drills/felt'
import { PackProgress, type PackResult } from '@/components/drills/pack'
import { SceneTable } from '@/components/lessons/SceneTable'
import {
  type MistakeAnswer,
  type MistakeSpot,
  answersFor,
  facing,
  isRight,
  moveEvent,
  toCall,
} from '@/lib/mistakes/spot'
import { HERO_ID, handStateAt } from '@/lib/review/handState'
import { heroMoveLine } from '@/lib/review/heroMove'
import { sound } from '@/lib/sound'
import { aroundFrom } from '@/lib/tableSeats'
import { useMoney } from '@/lib/useMoney'

/**
 * Your own mistakes, one after another, on the table they were made at.
 *
 * The same run from two places: the game you just finished (from its review)
 * and the deck of all of them (the drill). What a right answer does to the deck
 * is the caller's, through `onAnswer`; this deals, asks and explains.
 *
 * **One missed is asked once more at the end**, while the reason is still in
 * your head. The second go is not counted: the score is what you knew when you
 * sat down.
 */

export interface MistakeItem {
  id: string
  /** Where it came from, over the question. */
  from: string
  /** Worked out when it is dealt: a changed spot is graded again first. */
  spot: () => MistakeSpot
}

const LABEL: Record<MistakeAnswer, string> = {
  fold: 'Fold',
  check: 'Check',
  call: 'Call',
  bet: 'Bet',
  raise: 'Raise',
  allin: 'All in',
}

const KEYS: Record<string, MistakeAnswer> = {
  f: 'fold',
  k: 'check',
  c: 'call',
  b: 'bet',
  r: 'raise',
  a: 'allin',
}

export function MistakeRun({
  items,
  onAnswer,
  onDone,
}: {
  items: readonly MistakeItem[]
  onAnswer?: (id: string, result: PackResult) => void
  onDone: (results: PackResult[]) => void
}) {
  const [queue, setQueue] = useState<readonly MistakeItem[]>(items)
  const [at, setAt] = useState(0)
  const [results, setResults] = useState<PackResult[]>([])
  const [picked, setPicked] = useState<MistakeAnswer | null>(null)
  const [unsure, setUnsure] = useState(false)
  const money = useMoney()

  const item = queue[at]
  const secondGo = at >= items.length
  const spot = useMemo(() => item.spot(), [item])
  const answers = answersFor(spot)
  const right = picked === null ? null : isRight(spot, picked)
  const last = at >= queue.length - 1

  const frame = useMemo(() => handStateAt(spot.record, spot.move.eventIndex), [spot])
  // You sit at the foot of the felt, so the table is turned until you are first.
  const { state, faces } = useMemo(() => {
    const { players, buttonIndex } = frame.hand
    const button = players[buttonIndex]?.id
    const hero = players.filter((p) => p.id === HERO_ID)
    const turned = [...hero, ...aroundFrom(players, HERO_ID)]
    return {
      state: {
        ...frame.hand,
        players: turned.map((p) =>
          p.id === HERO_ID && picked === 'fold' ? { ...p, status: 'folded' as const } : p,
        ),
        buttonIndex: turned.findIndex((p) => p.id === button),
      },
      faces: Object.fromEntries(frame.seats.map((s) => [s.id, { name: s.name, avatar: s.avatar }])),
    }
  }, [frame, picked])

  const pick = useCallback(
    (answer: MistakeAnswer) => {
      if (picked !== null || !answersFor(spot).includes(answer)) return
      const result = { correct: isRight(spot, answer), unsure }
      setPicked(answer)
      sound.play(answer)
      if (secondGo) return
      setResults((r) => [...r, result])
      onAnswer?.(item.id, result)
      // Same cards the second time: it is the reason that is being asked for.
      if (!result.correct) setQueue((q) => [...q, { ...item, spot: () => spot }])
    },
    [picked, spot, unsure, secondGo, onAnswer, item],
  )

  const onward = useCallback(() => {
    if (last) {
      sound.play('turn')
      onDone(results)
      return
    }
    setPicked(null)
    setUnsure(false)
    setAt((n) => n + 1)
    sound.play('deal')
  }, [last, onDone, results])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (picked !== null) {
        if (key === 'enter' || key === ' ') {
          event.preventDefault()
          onward()
        }
        return
      }
      if (key === 'n') setUnsure((on) => !on)
      const answer = KEYS[key] ?? answersFor(spot)[Number(key) - 1]
      if (answer) {
        event.preventDefault()
        pick(answer)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [picked, pick, onward, spot])

  const bettor = facing(spot)
  const label = (answer: MistakeAnswer) =>
    answer === 'call' ? `Call ${money(toCall(spot))}` : LABEL[answer]

  return (
    <MotionConfig reducedMotion="user">
      <PackProgress results={results} size={items.length} />
      <motion.div
        key={at}
        className="flex min-h-0 flex-1 flex-col"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        <SceneTable
          state={state}
          faces={faces}
          pot={frame.pot ?? undefined}
          speaking={picked === null ? HERO_ID : null}
          talk={
            <div className="flex flex-col gap-1">
              <p className="text-center text-2xs text-muted-foreground/70">
                {secondGo ? 'One more go' : item.from}
              </p>
              {right === null ? (
                <TalkLine>
                  {situation(
                    spot,
                    bettor &&
                      `${bettor.name} ${bettor.type === 'bet' ? 'bets' : 'raises to'} ${money(bettor.to)}.`,
                  )}{' '}
                  <span className="whitespace-nowrap font-medium text-foreground">
                    What do you do?
                  </span>
                </TalkLine>
              ) : (
                <TalkLine tone={right ? 'right' : 'wrong'}>{heroMoveLine(spot.move)}</TalkLine>
              )}
            </div>
          }
        />
      </motion.div>

      <ActionBar>
        {picked !== null ? (
          <NextButton label={last ? 'See how you did' : 'Next hand'} onClick={onward} />
        ) : (
          <>
            <div
              className={answers.length === 3 ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-2'}
            >
              {answers.map((answer, i) => (
                <Answer
                  key={answer}
                  label={label(answer)}
                  shortcut={String(i + 1)}
                  state="open"
                  onPick={() => pick(answer)}
                />
              ))}
            </div>
            <NotSure on={unsure} onToggle={() => setUnsure((on) => !on)} />
          </>
        )}
      </ActionBar>
    </MotionConfig>
  )
}

/** What you are looking at, in a sentence. The cards and the chips say the rest. */
function situation(spot: MistakeSpot, bet: string | null): string {
  const first = moveEvent(spot).decision?.firstIn
  if (first) {
    const stack = Math.round(first.effectiveBb)
    return spot.move.kind === 'shove'
      ? `Nobody has raised, and you have ${stack} big blinds.`
      : `Nobody has raised, with ${first.behind} still to act behind you.`
  }
  if (spot.move.kind === 'value') return 'Nobody has bet.'
  return bet ?? 'Nobody has raised.'
}
