// What to do next, in one place: Home's road card and the road itself both ask
// this, so they cannot give two answers (Will, 2027-01-02: "super easy to know
// what to do next on the road and how to unlock after hours").
//
// Pure: no clock, no store, no React.

import { membershipFor } from '@/config/membership'
import { AFTER_HOURS_EXAM, KITCHEN_TABLE, type Venue, VENUES, tablePagePath } from '@/config/venues'
import { type ExamRecords, EXAM_PASS, EXAM_SIZE, examFor, examPassed } from '@/lib/exams'
import type { VenueRecord } from '@/store/profile'
import { type Bend, ladderRoad, lateRoad, rebuildAt, standingAt } from './steps'

export interface RoadPlayer {
  records: Readonly<Record<string, VenueRecord | undefined>>
  exams: ExamRecords
  member: boolean
  /** What they can sit down with (`useSpendableRoll`). */
  roll: number
  /** Out of chips, so the freeroll is open (`useFreerollOnOffer`). */
  broke: boolean
}

// --- the way into After hours --------------------------------------------------

export interface Key {
  id: 'win' | 'member' | 'exam'
  label: string
  /** How far along, or what it takes. */
  note: string
  done: boolean
  /** The button that goes and does it. */
  go: string
  href: string
}

const won = (p: RoadPlayer, id: string) => (p.records[id]?.won ?? 0) > 0

/** The three things After hours asks for, in the order to do them. */
export function lateKeys(p: RoadPlayer): Key[] {
  const exam = examFor(AFTER_HOURS_EXAM)?.title
  const rooms = VENUES.filter((v) => won(p, v.id)).length
  return [
    {
      id: 'win',
      label: 'Win The Main Event',
      note: `${rooms} of ${VENUES.length} rooms won`,
      done: won(p, 'mainevent'),
      go: 'Back to The Ladder',
      href: '/game/ladder',
    },
    {
      id: 'member',
      label: 'Join the membership',
      note: 'The exam and the rooms are part of it',
      done: p.member,
      go: 'See the membership',
      href: membershipFor('after-hours'),
    },
    {
      id: 'exam',
      label: `Pass Webb’s ${exam} exam`,
      note: `${EXAM_SIZE} spots, ${EXAM_PASS} to pass. Retake it as often as you like`,
      done: examPassed(p.exams, AFTER_HOURS_EXAM),
      go: 'Sit the exam',
      href: `/game/exam/${AFTER_HOURS_EXAM}`,
    },
  ]
}

// --- the next thing ------------------------------------------------------------

export interface RoadNext {
  kind: 'step' | 'free' | 'rebuild' | 'gate' | 'done'
  /** The thing to do. */
  title: string
  /** How, in a line. */
  line: string
  go: string
  href: string
}

/** The place you are at: the one with your next step, or the last once all are done. */
export function placeAt(bends: readonly Bend<Venue>[]): Bend<Venue> {
  return bends.find((b) => b.steps.some((s) => !s.done)) ?? bends[bends.length - 1]
}

export function nextOn(
  road: 'ladder' | 'late',
  bends: readonly Bend<Venue>[],
  p: RoadPlayer,
  money: (chips: number) => string,
): RoadNext {
  const key = road === 'late' ? lateKeys(p).find((k) => !k.done) : undefined
  if (key)
    return { kind: 'gate', title: key.label, line: `${key.note}.`, go: key.go, href: key.href }

  if (p.broke)
    return {
      kind: 'free',
      title: `Win ${KITCHEN_TABLE.name}`,
      line: `You are out of chips. This one is free to play and the winner gets ${money(KITCHEN_TABLE.prize)}. Your place on the road is kept.`,
      go: 'Play free',
      href: tablePagePath(KITCHEN_TABLE),
    }

  const at = placeAt(bends)
  const rebuild = at.about.buyIn > p.roll ? rebuildAt(bends, at, p.roll) : null
  if (rebuild)
    return {
      kind: 'rebuild',
      title: `Save up for ${at.title}`,
      line: `It costs ${money(at.about.buyIn)} and you have ${money(p.roll)}. Winning ${rebuild.title} pays ${money(rebuild.about.prize)}.`,
      go: `Play ${rebuild.title}`,
      href: tablePagePath(rebuild.about),
    }

  const go = `Play ${at.title}`
  const href = tablePagePath(at.about)
  const step = at.steps.find((s) => !s.done)
  if (!step)
    return {
      kind: 'done',
      title: 'Every step done',
      line: 'There is nothing left to prove here. Play it again anyway.',
      go,
      href,
    }
  const after = bends[bends.indexOf(at) + 1]
  const opens = after ? ` Win the table and ${after.title} opens.` : ''
  return { kind: 'step', title: step.label, line: `${step.how ?? ''}${opens}`.trim(), go, href }
}

/**
 * The road Home shows. The ladder, until The Main Event is won; then After
 * hours once it is open, and again when the ladder has nothing left on it.
 */
export function homeRoad(p: RoadPlayer): 'ladder' | 'late' {
  if (!won(p, 'mainevent')) return 'ladder'
  const over = (bends: readonly Bend[]) =>
    standingAt(bends) === bends.reduce((n, b) => n + b.steps.length, 0)
  if (over(lateRoad(p.records))) return 'ladder'
  return lateKeys(p).every((k) => k.done) || over(ladderRoad(p.records)) ? 'late' : 'ladder'
}
