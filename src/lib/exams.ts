// Webb's exams (docs/training.md): one at the end of each level of his course,
// ten spots on the drills that level teaches, eight to pass.
//
// **You can sit one as often as you like, and nothing is taken away.** Every
// answer is explained as it is given, a fail costs nothing, and the spots are
// new each time, so the way to pass the second go is to have read the first.
//
// Passing is kept for good: a chip on the shelf (`exam-<level>`, lib/awards), a
// step on Webb's road, and Tournaments is the key to After hours (`AFTER_HOURS_EXAM`,
// config/venues).
//
// Pure: the day is passed in.

import {
  BET_PACK_ID,
  CHECK_PACK_ID,
  FACING_PACK_ID,
  OPEN_PACK_ID,
  RIVER_PACK_ID,
  SHOVE_PACK_ID,
} from '@/config/drills'
import type { MembersOnly } from '@/config/membership'
import type { DrillKindId } from '@/lib/drills/types'

export const EXAM_SIZE = 10
export const EXAM_PASS = 8

export interface ExamSection {
  kind: DrillKindId
  spots: number
}

export interface Exam extends MembersOnly {
  /** The level of the course it ends. */
  level: number
  title: string
  /** What it asks, in a line. */
  line: string
  sections: readonly ExamSection[]
}

/**
 * Level 1's is free, like everything in Level 1. The rest come with the course
 * they are the end of.
 */
export const EXAMS: readonly Exam[] = [
  {
    level: 1,
    title: 'First hands',
    line: 'What you are holding, and which hand wins.',
    sections: [
      { kind: 'whats-your-hand', spots: 5 },
      { kind: 'which-hand-wins', spots: 5 },
    ],
  },
  {
    level: 2,
    title: 'Choosing hands',
    line: 'Raise or fold, then what to do when somebody has raised.',
    membersOnly: true,
    sections: [
      { kind: OPEN_PACK_ID, spots: 5 },
      { kind: FACING_PACK_ID, spots: 5 },
    ],
  },
  {
    level: 3,
    title: 'Pricing hands',
    line: 'Outs, prices, and when to bet rather than check.',
    membersOnly: true,
    sections: [
      { kind: 'count-your-outs', spots: 3 },
      { kind: 'pot-odds', spots: 3 },
      { kind: BET_PACK_ID, spots: 2 },
      { kind: CHECK_PACK_ID, spots: 2 },
    ],
  },
  {
    level: 4,
    title: 'Tournaments',
    line: 'A short stack, and it folds to you. Ten times.',
    membersOnly: true,
    sections: [{ kind: SHOVE_PACK_ID, spots: EXAM_SIZE }],
  },
  {
    level: 5,
    title: 'Reading players',
    line: 'They bet. Work out what they have, then what to do about it.',
    membersOnly: true,
    sections: [
      { kind: RIVER_PACK_ID, spots: 6 },
      { kind: BET_PACK_ID, spots: 4 },
    ],
  },
]

export const examFor = (level: number): Exam | undefined => EXAMS.find((e) => e.level === level)
export const examAward = (level: number): string => `exam-${level}`

export interface ExamRecord {
  /** The most right in one sitting. */
  best: number
  tries: number
  /** The UTC day it was first passed, or null. */
  passed: string | null
}

/** By level, as a string key: it is persisted JSON. */
export type ExamRecords = Record<string, ExamRecord>

export const examPassed = (records: ExamRecords | undefined, level: number): boolean =>
  Boolean(records?.[String(level)]?.passed)

export const examsPassed = (records: ExamRecords | undefined): number =>
  EXAMS.filter((e) => examPassed(records, e.level)).length

/** The record after a sitting. A pass is never lost to a worse one. */
export function sitExam(was: ExamRecord | undefined, right: number, today: string): ExamRecord {
  return {
    best: Math.max(was?.best ?? 0, right),
    tries: (was?.tries ?? 0) + 1,
    passed: was?.passed ?? (right >= EXAM_PASS ? today : null),
  }
}

/** Two devices' records: passed on either is passed, on the earlier day. */
export function mergeExams(a: ExamRecords | undefined, b: ExamRecords | undefined): ExamRecords {
  const out: ExamRecords = {}
  for (const level of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) {
    const x = a?.[level]
    const y = b?.[level]
    if (!x || !y) {
      out[level] = (x ?? y) as ExamRecord
      continue
    }
    const days = [x.passed, y.passed].filter((d): d is string => d !== null).sort()
    out[level] = {
      best: Math.max(x.best, y.best),
      tries: Math.max(x.tries, y.tries),
      passed: days[0] ?? null,
    }
  }
  return out
}
