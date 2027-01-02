'use client'

// An exam with Webb (lib/exams, docs/training.md): ten spots on the drills his
// level teaches, on the felts those drills already have, and a mark out of ten.
//
// It is the drills themselves, run one after another, so a spot here looks and
// is graded exactly as it is in practice, and every answer counts on that
// drill's rating as well. The only new things are the count and the end.

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MotionConfig, motion } from 'framer-motion'
import { AppBar } from '@/components/AppBar'
import { AwardChip } from '@/components/AwardChip'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Burst } from '@/components/road/Burst'
import { characterById } from '@/config/cast'
import { drillKind } from '@/config/drills'
import { included, membershipFor } from '@/config/membership'
import { trackOnce } from '@/lib/analytics'
import { awardById } from '@/lib/awards'
import { dailyDateKey } from '@/lib/daily'
import { shuffled } from '@/lib/drills/pack'
import type { DrillKindId } from '@/lib/drills/types'
import { EXAM_PASS, EXAM_SIZE, type Exam, examAward } from '@/lib/exams'
import { sound } from '@/lib/sound'
import { useHydrated } from '@/lib/useHydrated'
import { cn } from '@/lib/utils'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { BetSpot } from './BetPack'
import { Run } from './DrillRunner'
import { FacingSpot } from './FacingPack'
import { ActionBar, Dealing, LockedAnswers, NextButton } from './felt'
import { OpenSpot } from './OpenPack'
import { PackProgress, type PackResult } from './pack'
import { RiverSpot } from './RiverPack'
import { ShoveSpot } from './ShovePack'

export function ExamScreen({ exam }: { exam: Exam }) {
  const router = useRouter()
  const hydrated = useHydrated()
  const member = useEntitlement()
  const settled = useMembership((s) => s.checked)
  const known = !exam.membersOnly || settled
  return (
    <MotionConfig reducedMotion="user">
      <div data-felt className="relative flex h-dvh w-full flex-col overflow-hidden">
        <AppBar
          className="z-20"
          leading="back"
          backLabel="Learn"
          showWordmark={false}
          onBack={() => router.push('/game/learn')}
          title={
            <span className="flex flex-col items-center">
              <span className="text-sm font-medium text-muted-foreground">{exam.title}</span>
              <span className="text-2xs text-muted-foreground/60">Webb’s exam</span>
            </span>
          }
        />
        {!hydrated || !known ? (
          <Dealing slots={5} />
        ) : (
          <Sitting exam={exam} allowed={included(exam, member)} />
        )}
      </div>
    </MotionConfig>
  )
}

type Phase = 'door' | 'spots' | 'done'

function Sitting({ exam, allowed }: { exam: Exam; allowed: boolean }) {
  const router = useRouter()
  const record = useProfile((s) => s.exams[String(exam.level)])
  const recordExam = useProfile((s) => s.recordExam)
  const [phase, setPhase] = useState<Phase>('door')
  const [sitting, setSitting] = useState(0)
  const [results, setResults] = useState<PackResult[]>([])
  const [section, setSection] = useState(0)
  const [run, setRun] = useState(0)
  const [first, setFirst] = useState(false)
  const webb = characterById('webb')

  const start = () => {
    trackOnce('exam-started')
    sound.play('deal')
    setResults([])
    setSection(0)
    setRun(0)
    setFirst(false)
    setSitting((n) => n + 1)
    setPhase('spots')
  }

  if (phase === 'door') {
    return (
      <>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-6 py-6 text-center">
          {webb && <PlayerAvatar spec={webb.avatar} size={84} />}
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{exam.title}</h1>
            <p className="mt-2 max-w-sm text-muted-foreground text-balance">{exam.line}</p>
          </div>
          <dl className="grid w-full max-w-sm grid-cols-3 gap-2">
            {(
              [
                ['Spots', String(EXAM_SIZE)],
                ['To pass', String(EXAM_PASS)],
                ['Your best', record ? String(record.best) : 'Not sat'],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-foreground/[0.05] px-2 py-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-sm text-sm text-muted-foreground text-balance">
            {record?.passed
              ? 'You have passed this one. Webb will still deal it.'
              : 'Sit it as often as you like. Webb says he failed his own twice.'}
          </p>
        </div>
        <ActionBar>
          {allowed ? (
            <NextButton label={record ? 'Sit it again' : 'Begin'} onClick={start} />
          ) : (
            <LockedAnswers blurb={exam.line} onJoin={() => router.push(membershipFor('lessons'))} />
          )}
        </ActionBar>
      </>
    )
  }

  if (phase === 'done') {
    return (
      <Result
        exam={exam}
        results={results}
        first={first}
        onAgain={start}
        onLeave={() => router.push('/game/learn')}
      />
    )
  }

  const { kind } = exam.sections[section]
  const until = exam.sections.slice(0, section + 1).reduce((n, s) => n + s.spots, 0)
  return (
    <>
      <PackProgress results={results} size={EXAM_SIZE} />
      <Section
        key={`${sitting}:${section}`}
        kind={kind}
        answered={results.length}
        until={until}
        run={run}
        setRun={setRun}
        onAnswered={(result) => setResults((r) => [...r, result])}
        onFinished={() => {
          if (section < exam.sections.length - 1) {
            sound.play('deal')
            setSection((n) => n + 1)
            return
          }
          const right = results.filter((r) => r.correct).length
          const passed = right >= EXAM_PASS
          setFirst(recordExam(exam.level, right, dailyDateKey()))
          if (passed) trackOnce('exam-passed')
          sound.play(passed ? 'arrive' : 'turn')
          setPhase('done')
        }}
      />
    </>
  )
}

const noop = () => {}

/** One drill's share of the exam, on that drill's own felt. */
function Section({
  kind: id,
  answered,
  until,
  run,
  setRun,
  onAnswered,
  onFinished,
}: {
  kind: DrillKindId
  answered: number
  until: number
  run: number
  setRun: (run: number) => void
  onAnswered: (result: PackResult) => void
  onFinished: () => void
}) {
  const kind = drillKind(id)
  // As many of each answer as will fit, in no order, as the packs plan their ten.
  const [plans] = useState(() => {
    const mixed = <T,>(answers: readonly T[]): T[] =>
      shuffled(
        Array.from({ length: EXAM_SIZE }, (_, i) => answers[i % answers.length]),
        Math.random,
      )
    return {
      open: mixed(['raise', 'fold'] as const),
      facing: mixed(['fold', 'call', 'raise'] as const),
      bet: mixed(['bet', 'check'] as const),
      river: mixed(['call', 'fold'] as const),
      shove: mixed(['shove', 'fold'] as const),
    }
  })
  const shared = {
    kind,
    allowed: true,
    answered,
    run,
    setRun,
    onRated: noop,
    onAnswered,
    onFinished,
    until,
  }
  switch (id) {
    case 'open-or-fold':
      return <OpenSpot {...shared} plan={plans.open} />
    case 'facing-a-raise':
      return <FacingSpot {...shared} plan={plans.facing} />
    case 'bet-or-check':
    case 'when-to-check':
      return <BetSpot {...shared} plan={plans.bet} />
    case 'calling-the-river':
      return <RiverSpot {...shared} plan={plans.river} />
    case 'shove-or-fold':
      return <ShoveSpot {...shared} plan={plans.shove} />
    default:
      return (
        <Run
          kind={kind}
          allowed
          run={run}
          setRun={setRun}
          onRated={noop}
          onAnswered={(correct) => onAnswered({ correct, unsure: false })}
          next={{
            label:
              answered >= EXAM_SIZE
                ? 'See how you did'
                : `Next hand · ${answered + 1} of ${EXAM_SIZE}`,
            finish: answered >= until ? onFinished : null,
          }}
        />
      )
  }
}

function Result({
  exam,
  results,
  first,
  onAgain,
  onLeave,
}: {
  exam: Exam
  results: readonly PackResult[]
  first: boolean
  onAgain: () => void
  onLeave: () => void
}) {
  const right = results.filter((r) => r.correct).length
  const passed = right >= EXAM_PASS
  const award = useMemo(() => awardById(examAward(exam.level)), [exam.level])
  const short = EXAM_PASS - right
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-6 text-center">
        <motion.div
          className="relative"
          initial={{ scale: 0.5, opacity: 0, rotate: -40 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 16 }}
        >
          {passed && award && (
            <span className="absolute inset-x-0 top-1/3 grid place-items-center">
              <span className="relative block w-32">
                <Burst accent={award.color} big width={128} />
              </span>
            </span>
          )}
          {award && <AwardChip award={award} earned={passed} size={128} />}
        </motion.div>
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            {passed ? 'Passed' : 'Not this time'}
          </p>
          <p className="mt-2 text-6xl font-semibold tabular-nums tracking-tight">
            {right}
            <span className="text-muted-foreground"> of {EXAM_SIZE}</span>
          </p>
          <p className="mx-auto mt-3 max-w-xs text-sm text-muted-foreground text-balance">
            {passed
              ? first
                ? 'Webb signs it without looking up. That is a compliment.'
                : 'Again. Webb is running out of things to ask.'
              : `${short} more and it is yours. The spots are new every time.`}
          </p>
        </div>
        <ol aria-hidden className="flex gap-1.5">
          {results.map(({ correct }, i) => (
            <li
              key={i}
              className={cn(
                'size-2.5 rounded-full',
                correct ? 'bg-emerald-500' : 'bg-foreground/25',
              )}
            />
          ))}
        </ol>
      </div>
      <ActionBar>
        <NextButton
          label={passed ? 'Back to the road' : 'Sit it again'}
          onClick={passed ? onLeave : onAgain}
        />
        <button
          type="button"
          onClick={passed ? onAgain : onLeave}
          className="mt-1 w-full py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          {passed ? 'Sit it again' : 'Back to the road'}
        </button>
      </ActionBar>
    </>
  )
}
