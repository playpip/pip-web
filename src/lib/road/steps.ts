// The roads: the ladder and Webb's course, each as one long path of steps
// (Will, 2027-01-02: "like chess.com... an awesome feeling of a road").
//
// **A road keeps no score of its own.** Every step is read off something the
// profile already holds (a venue's record, a drill's count, a lesson finished),
// so a player who was here before the road starts with the steps they have
// earned, and two devices cannot disagree about it.
//
// **Steps pay nothing** (Will, 2027-01-02). The daily reward is the one thing
// that hands out chips for turning up; a step is for the feeling of it.
//
// Pure: no clock, no store, no React.

import { LATE_TABLES, THE_INVITATIONAL, type Venue, VENUES } from '@/config/venues'
import type { DrillKindId } from '@/lib/drills/types'
import { drillKind } from '@/config/drills'
import { COURSE, type CourseLevel, type LessonId, lessonById } from '@/config/lessons'
import { type ExamRecords, examFor, examPassed } from '@/lib/exams'
import type { DrillRecord, VenueRecord } from '@/store/profile'

export type StepKind = 'table' | 'win' | 'tour' | 'lesson' | 'drill' | 'exam'

export interface RoadStep {
  /** Unique on its road. */
  id: string
  /** The few words under the chip. */
  label: string
  kind: StepKind
  done: boolean
  /** How it is done, in a line, where the label does not say it all. */
  how?: string
}

/**
 * One bend of a road: a place beside it, and the steps that pass it. A level
 * with more steps than a bend holds runs on into bends with no `title`.
 */
export interface Bend<T = unknown> {
  id: string
  title: string | null
  sub: string
  accent: string
  /** The model standing in the bend (components/road/art). */
  art: string
  /** Two small things to put beside the road. */
  props: readonly [string, string]
  /** What the bend is about: the venue, or the level. */
  about: T
  steps: RoadStep[]
}

/**
 * Where to win the buy-in for `at` when the Roll does not cover it: the dearest
 * room before it that the Roll does. Null when it covers none, which is the
 * freeroll's case. Every room before the one you are on is open (`rungBefore`).
 */
export function rebuildAt(
  bends: readonly Bend<Venue>[],
  at: Bend<Venue>,
  roll: number,
): Bend<Venue> | null {
  return (
    bends
      .slice(0, bends.indexOf(at))
      .filter((b) => b.about.buyIn <= roll)
      .sort((a, b) => b.about.buyIn - a.about.buyIn)[0] ?? null
  )
}

/** How many steps of a road are done, wherever they fall. */
export function stepsDone(bends: readonly Bend[]): number {
  return bends.reduce((n, bend) => n + bend.steps.filter((s) => s.done).length, 0)
}

/**
 * Where you stand: the first step not done, counted from 0, or the number of
 * steps once they all are. Steps done past it stay ticked, ahead of you.
 */
export function standingAt(bends: readonly Bend[]): number {
  const all = bends.flatMap((bend) => bend.steps)
  const next = all.findIndex((s) => !s.done)
  return next === -1 ? all.length : next
}

// --- the ladder ------------------------------------------------------------

/**
 * The five steps at every rung. **Winning the table does them all**: somebody
 * who took it down without a showdown has nothing left to prove there.
 */
export const LADDER_STEPS = [
  {
    id: 'sit',
    label: 'Sit down',
    how: 'Buy in and take a seat.',
    done: (r: VenueRecord) => r.entered > 0,
  },
  {
    id: 'showdown',
    label: 'Win a showdown',
    how: 'Win a hand where the cards are turned over.',
    done: (r: VenueRecord) => Boolean(r.showdown),
  },
  {
    id: 'knockout',
    label: 'Knock someone out',
    how: 'Win the last of somebody’s chips.',
    done: (r: VenueRecord) => Boolean(r.knockout),
  },
  {
    id: 'heads-up',
    label: 'Get to heads-up',
    how: 'Be one of the last two at the table.',
    // Second is heads-up by definition, which is how a run from before the road counts.
    done: (r: VenueRecord) => Boolean(r.headsUp) || (r.bestFinish !== null && r.bestFinish <= 2),
  },
  { id: 'win', label: 'Win the table', how: 'Finish first.', done: () => false },
] as const

const LADDER_PROPS: Readonly<Record<string, readonly [string, string]>> = {
  garage: ['trees', 'bench'],
  pub: ['barrel', 'lamp'],
  poolhall: ['chips', 'pine'],
  cardroom: ['cards', 'lamp'],
  casino: ['dice', 'palm'],
  riverboat: ['trees', 'barrel'],
  penthouse: ['lamp', 'bench'],
  montecarlo: ['palm', 'chips'],
  vegas: ['palm', 'dice'],
  mainevent: ['chips', 'cards'],
  invitational: ['lamp', 'chips'],
}

type Records = Readonly<Record<string, VenueRecord | undefined>>

/**
 * The places on the ladder's road: the ten rungs, then The Invitational. It is
 * on the road and still not a rung (config/venues): the daily reward, a room's
 * stakes and the lobby's strip read `VENUES`, and none of them reads this.
 */
export const LADDER_PLACES: readonly Venue[] = [...VENUES, THE_INVITATIONAL]

export function ladderRoad(records: Records): Bend<Venue>[] {
  return roadPast(LADDER_PLACES, records)
}

/** After hours: the same ten rooms, late, as a road of their own. */
export function lateRoad(records: Records): Bend<Venue>[] {
  return roadPast(LATE_TABLES, records)
}

function roadPast(places: readonly Venue[], records: Records): Bend<Venue>[] {
  return places.map((venue) => {
    const record = records[venue.id]
    const won = (record?.won ?? 0) > 0
    return {
      id: venue.id,
      title: venue.name,
      sub: '',
      accent: venue.accent,
      art: venue.id,
      props: LADDER_PROPS[venue.lateOf ?? venue.id] ?? ['trees', 'lamp'],
      about: venue,
      steps: LADDER_STEPS.map((step) => ({
        id: `${venue.id}:${step.id}`,
        label: step.label,
        how: step.how,
        kind: step.id === 'win' ? ('win' as const) : ('table' as const),
        done: won || (record !== undefined && step.done(record)),
      })),
    }
  })
}

/** Steps done on both of the table roads, for the end of a run to say how far it took you. */
export const ladderSteps = (records: Records): number =>
  stepsDone(ladderRoad(records)) + stepsDone(lateRoad(records))

/**
 * The accuracy a win needs for the third mark. In a sample of players' own wins
 * (2027-01-02, 110 of them) about one in six reached it at the first three
 * rungs and just under half above.
 */
export const MARK_ACCURACY = 90
/** Wins the second mark needs. */
export const MARK_WINS = 3

export interface Mark {
  id: 'won' | 'thrice' | 'sharp'
  label: string
  done: boolean
  /** How far along, when it is not done and there is something to say. */
  note: string | null
}

/**
 * Three marks a rung, past the road itself: they never hold anybody up. The
 * last is the one luck does not win.
 */
export function marksFor(record: VenueRecord | undefined): Mark[] {
  const won = record?.won ?? 0
  const best = record?.bestAccuracy ?? null
  return [
    { id: 'won', label: 'Win it', done: won > 0, note: null },
    {
      id: 'thrice',
      label: `Win it ${MARK_WINS} times`,
      done: won >= MARK_WINS,
      note: won > 0 ? `${won} of ${MARK_WINS}` : null,
    },
    {
      id: 'sharp',
      label: `Win it with ${MARK_ACCURACY}% accuracy`,
      done: best !== null && best >= MARK_ACCURACY,
      note: best === null ? null : `Best ${best}%`,
    },
  ]
}

// --- Learn with Webb ---------------------------------------------------------

/** Answers that make a drill a step done. A pack is ten hands, so one pack. */
export const DRILL_STEP_ANSWERS = 10
/** Hands that say somebody already knows what the tour teaches. */
export const KNOWS_THE_TOUR_HANDS = 20
/** What the tour is called in `profile.lessons`, beside the lessons' own ids. */
export const TOUR_ID = 'tour'
/** Most steps a bend holds before the road goes round another. */
const BEND_STEPS = 5

export type LearnItem =
  | { kind: 'tour' }
  | { kind: 'lesson'; id: LessonId }
  | { kind: 'drill'; id: DrillKindId }
  /** The end of a level (lib/exams). */
  | { kind: 'exam'; level: number }

const LEARN_LOOK: Readonly<
  Record<number, { accent: string; props: readonly (readonly [string, string])[] }>
> = {
  1: { accent: '#7C8CF0', props: [['books', 'lamp']] },
  2: { accent: '#4FB477', props: [['trees', 'cards']] },
  3: {
    accent: '#E0A458',
    props: [
      ['lamp', 'chips'],
      ['bench', 'dice'],
      ['pine', 'books'],
    ],
  },
  4: { accent: '#D9534F', props: [['palm', 'lamp']] },
  5: { accent: '#C049D4', props: [['dice', 'trees']] },
}
/** What stands in a level's second bend and on. */
const RUN_ON_ART = ['chips', 'cards', 'books'] as const

/**
 * A level's steps in the order to do them: the tour, then each lesson with the
 * practice it hands you into, the drills no lesson leads to after the first, and
 * its exam at the end.
 */
export function learnItems(level: CourseLevel): LearnItem[] {
  const drills = level.items.flatMap((i) => (i.kind === 'drill' ? [i.id as DrillKindId] : []))
  const lessons = level.items.flatMap((i) => (i.kind === 'lesson' ? [i.id] : []))
  const led = new Set<DrillKindId>()
  const pairs = lessons.map((id): LearnItem[] => {
    const practice = lessonById(id).practice
    if (!practice || !drills.includes(practice) || led.has(practice))
      return [{ kind: 'lesson', id }]
    led.add(practice)
    return [
      { kind: 'lesson', id },
      { kind: 'drill', id: practice },
    ]
  })
  const loose = drills.filter((id) => !led.has(id)).map((id): LearnItem => ({ kind: 'drill', id }))
  const tour: LearnItem[] = level.items.some((i) => i.kind === 'tour') ? [{ kind: 'tour' }] : []
  const exam: LearnItem[] = examFor(level.level) ? [{ kind: 'exam', level: level.level }] : []
  return [...tour, ...(pairs[0] ?? []), ...loose, ...pairs.slice(1).flat(), ...exam]
}

export const learnItemId = (item: LearnItem): string =>
  item.kind === 'tour'
    ? TOUR_ID
    : item.kind === 'exam'
      ? `exam:${item.level}`
      : `${item.kind}:${item.id}`

export interface LearnProgress {
  /** Lessons finished, and `TOUR_ID`. */
  lessons: readonly string[]
  drills: Readonly<Record<string, Pick<DrillRecord, 'answered'> | undefined>>
  handsPlayed: number
  exams: ExamRecords
}

function learnDone(item: LearnItem, p: LearnProgress): boolean {
  if (item.kind === 'tour')
    return p.lessons.includes(TOUR_ID) || p.handsPlayed >= KNOWS_THE_TOUR_HANDS
  if (item.kind === 'lesson') return p.lessons.includes(item.id)
  if (item.kind === 'exam') return examPassed(p.exams, item.level)
  return (p.drills[item.id]?.answered ?? 0) >= DRILL_STEP_ANSWERS
}

function learnLabel(item: LearnItem): string {
  if (item.kind === 'tour') return 'The tour'
  if (item.kind === 'lesson') return lessonById(item.id).title
  if (item.kind === 'exam') return `${examFor(item.level)?.title}, the exam`
  const { title } = drillKind(item.id)
  // Two drills share their lesson's name, and side by side they need telling apart.
  const shared = COURSE.some((level) =>
    level.items.some((i) => i.kind === 'lesson' && lessonById(i.id).title === title),
  )
  return shared ? `${title} drill` : title
}

export interface LearnStop {
  level: CourseLevel
  /** One for each step of the bend, in the same order. */
  items: LearnItem[]
}

export function learnRoad(p: LearnProgress): Bend<LearnStop>[] {
  return COURSE.flatMap((level) => {
    const items = learnItems(level)
    const look = LEARN_LOOK[level.level] ?? LEARN_LOOK[1]
    const bends = Math.max(1, Math.ceil(items.length / BEND_STEPS))
    return Array.from({ length: bends }, (_, b): Bend<LearnStop> => {
      // Shared out evenly, so a level never ends on a bend of one.
      const mine = items.slice(
        Math.round((items.length * b) / bends),
        Math.round((items.length * (b + 1)) / bends),
      )
      return {
        id: `level-${level.level}${b ? `-${b + 1}` : ''}`,
        title: b === 0 ? level.title : null,
        sub: `Level ${level.level}`,
        accent: look.accent,
        art: b === 0 ? `learn-${level.level}` : RUN_ON_ART[(b - 1) % RUN_ON_ART.length],
        props: look.props[b % look.props.length],
        about: { level, items: mine },
        steps: mine.map((item) => ({
          id: learnItemId(item),
          label: learnLabel(item),
          kind: item.kind,
          done: learnDone(item, p),
        })),
      }
    })
  })
}
