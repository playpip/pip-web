'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MotionConfig, motion } from 'framer-motion'
import { SceneTable } from '@/components/lessons/SceneTable'
import { FACING_PACK_ID, type DrillKind, membershipForDrill } from '@/config/drills'
import type { FacingSeat, RaiseAnswer, RaisingSeat } from '@/config/facingRaise'
import { aimFor, gradeDrill, nextDrill, randomSeed } from '@/lib/drills'
import { facingActions, facingWhere, reraiseTo } from '@/lib/drills/facingRaise'
import { PACK_SIZE, dealPlanned, shuffled } from '@/lib/drills/pack'
import { kindFloor } from '@/lib/drills/standing'
import type { Drill } from '@/lib/drills/types'
import { OPEN_TO, playActions, sceneState } from '@/lib/lessons/scene'
import { cardToString } from '@/lib/poker/cards'
import type { HandState } from '@/lib/poker/engine'
import { sound } from '@/lib/sound'
import { formatChips } from '@/lib/useMoney'
import { emptyDrillRecord, useProfile } from '@/store/profile'
import { FacingLesson } from './FacingLesson'
import { openFaces } from './OpenPack'
import { ActionBar, Answer, LockedAnswers, NextButton, NotSure, TalkLine } from './felt'
import { PackProgress, type PackResult, PackSummary } from './pack'

/**
 * Facing a raise: a short lesson, then ten hands.
 *
 * Open-or-fold with one thing changed: somebody got there first. The same six
 * seats, dealt by the engine, everybody else folded and the raise on the table.
 * Three answers, graded by the chart in config/facingRaise.
 *
 * **Four folds, three calls and three re-raises, shuffled**, so pressing the
 * same button every time scores four at best.
 */

const FACING_LINES = [
  'Every one. You read who raised as well as what you held.',
  'Most of them. The ones you missed are worth a second look.',
  'Some of them. Look at who raised before you look at your cards.',
  'Not many this time. The lesson is one tap away, and so is another ten.',
] as const

const ANSWERS: readonly RaiseAnswer[] = [
  ...(['fold', 'fold', 'fold', 'fold'] as const),
  ...(['call', 'call', 'call'] as const),
  ...(['raise', 'raise', 'raise'] as const),
]
const facingPlan = () => shuffled(ANSWERS, Math.random)

/** The table as it is when the raise reaches you. */
export function facingState(drill: Drill): HandState {
  const seat = drill.seat as FacingSeat
  const hero = drill.hands?.[0].cards.map(cardToString) ?? []
  return sceneState(
    {
      heroSeat: seat,
      hero: [hero[0], hero[1]] as const,
      actions: facingActions(drill.raiser as RaisingSeat, seat),
    },
    drill.seed,
  )
}

type Phase = 'lesson' | 'spots' | 'done'

export function FacingPack({
  kind,
  allowed,
  run,
  setRun,
  onRated,
}: {
  kind: DrillKind
  allowed: boolean
  run: number
  setRun: (run: number) => void
  onRated: (delta: number | null) => void
}) {
  const record = useProfile((s) => s.drills[FACING_PACK_ID])
  const progress = record ?? emptyDrillRecord()
  const [phase, setPhase] = useState<Phase>(() =>
    allowed && progress.answered === 0 ? 'lesson' : 'spots',
  )
  const [pack, setPack] = useState(0)
  const [results, setResults] = useState<PackResult[]>([])
  const [plan, setPlan] = useState(facingPlan)
  const [ratingAtStart, setRatingAtStart] = useState(progress.rating)

  const again = useCallback(() => {
    setResults([])
    setPlan(facingPlan())
    setRatingAtStart(useProfile.getState().drills[FACING_PACK_ID]?.rating ?? progress.rating)
    setPack((n) => n + 1)
    setPhase('spots')
    onRated(null)
  }, [progress.rating, onRated])

  return (
    <MotionConfig reducedMotion="user">
      {phase === 'lesson' ? (
        <FacingLesson onDone={results.length >= PACK_SIZE ? again : () => setPhase('spots')} />
      ) : phase === 'done' ? (
        <PackSummary
          title={kind.title}
          lines={FACING_LINES}
          results={results}
          ratingBefore={ratingAtStart}
          rating={progress.rating}
          onAgain={again}
          onLesson={() => setPhase('lesson')}
          lessonLabel="Read the lesson again"
        />
      ) : (
        <>
          {allowed && <PackProgress results={results} onLesson={() => setPhase('lesson')} />}
          <FacingSpot
            key={pack}
            kind={kind}
            allowed={allowed}
            answered={results.length}
            plan={plan}
            run={run}
            setRun={setRun}
            onRated={onRated}
            onAnswered={(result) => setResults((r) => [...r, result])}
            onFinished={() => {
              sound.play('turn')
              setPhase('done')
            }}
          />
        </>
      )}
    </MotionConfig>
  )
}

export function FacingSpot({
  kind,
  allowed,
  answered,
  plan,
  run,
  setRun,
  onRated,
  onAnswered,
  onFinished,
  until = PACK_SIZE,
}: {
  kind: DrillKind
  allowed: boolean
  answered: number
  plan: readonly RaiseAnswer[]
  run: number
  setRun: (run: number) => void
  onRated: (delta: number | null) => void
  onAnswered: (result: PackResult) => void
  onFinished: () => void
  /** How many answers this run of spots stops at: fewer where an exam moves on (drills/ExamScreen). */
  until?: number
}) {
  const router = useRouter()
  const last = answered >= until
  const record = useProfile((s) => s.drills[FACING_PACK_ID])
  const recordDrill = useProfile((s) => s.recordDrill)
  const progress = record ?? emptyDrillRecord()

  const aim = useCallback(
    () => aimFor(kindFloor(FACING_PACK_ID), progress.rating, progress.answered),
    [progress.rating, progress.answered],
  )
  // Dealt in the state initialiser, on the client only (see DrillRunner).
  const [drill, setDrill] = useState<Drill>(() =>
    allowed
      ? dealPlanned(FACING_PACK_ID, plan[answered] ?? 'fold', aim(), randomSeed)
      : nextDrill(FACING_PACK_ID, randomSeed(), aim()),
  )
  const [picked, setPicked] = useState<string | null>(null)
  const [unsure, setUnsure] = useState(false)
  const grade = picked === null ? null : gradeDrill(drill, picked)

  const seat = drill.seat as FacingSeat
  const raiser = drill.raiser as RaisingSeat
  const to = reraiseTo(seat)
  const base = useMemo(() => facingState(drill), [drill])
  // Once you have answered, the table plays what you did.
  const state = useMemo(() => {
    if (picked === null) return base
    if (picked === 'raise') return playActions(base, [{ seat, type: 'raise', to }])
    return playActions(base, [{ seat, type: picked === 'call' ? 'call' : 'fold' }])
  }, [base, picked, seat, to])
  const faces = useMemo(() => openFaces(drill), [drill])
  const call = seat === 'bb' ? OPEN_TO - base.bigBlind : OPEN_TO

  const pick = useCallback(
    (choiceId: string) => {
      if (picked !== null || !allowed) return
      const result = gradeDrill(drill, choiceId)
      const next = result.correct ? run + 1 : 0
      const was = progress.rating
      setPicked(choiceId)
      setRun(next)
      recordDrill(FACING_PACK_ID, result.correct, result.difficulty, next, drill.settledBy)
      onRated(useProfile.getState().drills[FACING_PACK_ID].rating - was)
      onAnswered({ correct: result.correct, unsure })
      sound.play(choiceId === 'raise' ? 'raise' : choiceId === 'call' ? 'call' : 'fold')
    },
    [
      drill,
      picked,
      allowed,
      run,
      setRun,
      progress.rating,
      recordDrill,
      onRated,
      onAnswered,
      unsure,
    ],
  )

  const onward = useCallback(() => {
    if (last) {
      onFinished()
      return
    }
    setPicked(null)
    setUnsure(false)
    onRated(null)
    setDrill(dealPlanned(FACING_PACK_ID, plan[answered] ?? 'fold', aim(), randomSeed))
    sound.play('deal')
  }, [last, onFinished, onRated, aim, plan, answered])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || !allowed) return
      const key = event.key.toLowerCase()
      if (picked !== null) {
        if (key === 'enter' || key === ' ') {
          event.preventDefault()
          onward()
        }
        return
      }
      if (key === 'n') setUnsure((on) => !on)
      const byKey: Record<string, string> = {
        f: 'fold',
        '1': 'fold',
        c: 'call',
        '2': 'call',
        r: 'raise',
        '3': 'raise',
      }
      const choice = byKey[key]
      if (choice) {
        event.preventDefault()
        pick(choice)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [picked, pick, onward, allowed])

  return (
    <>
      <motion.div
        key={drill.seed}
        className="flex min-h-0 flex-1 flex-col"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        <SceneTable
          state={state}
          faces={faces}
          speaking={picked === null ? raiser : null}
          dim={!allowed}
          talk={
            grade ? (
              <TalkLine tone={grade.correct ? 'right' : 'wrong'}>{grade.explanation}</TalkLine>
            ) : (
              <TalkLine>
                {allowed ? (
                  <>
                    {facingWhere(raiser, seat)}{' '}
                    <span className="whitespace-nowrap font-medium text-foreground">
                      Fold, call or re-raise?
                    </span>
                  </>
                ) : (
                  kind.question
                )}
              </TalkLine>
            )
          }
        />
      </motion.div>

      <ActionBar>
        {!allowed ? (
          <LockedAnswers
            blurb={kind.blurb}
            onJoin={() => router.push(membershipForDrill(kind.id))}
          />
        ) : grade ? (
          <NextButton
            label={
              answered >= PACK_SIZE
                ? 'See how you did'
                : `Next hand · ${answered + 1} of ${PACK_SIZE}`
            }
            onClick={onward}
          />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Answer label="Fold" shortcut="1" state="open" onPick={() => pick('fold')} />
              <Answer
                label={`Call ${formatChips(call)}`}
                spoken={`Call ${formatChips(call)} chips`}
                shortcut="2"
                state="open"
                onPick={() => pick('call')}
              />
              <Answer
                label={`Raise to ${formatChips(to)}`}
                spoken={`Re-raise to ${formatChips(to)} chips`}
                shortcut="3"
                state="open"
                onPick={() => pick('raise')}
              />
            </div>
            <NotSure on={unsure} onToggle={() => setUnsure((on) => !on)} />
          </>
        )}
      </ActionBar>
    </>
  )
}
