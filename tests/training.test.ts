import { readFileSync } from 'node:fs'
import test from 'ava'
import { DRILL_KINDS, canPlayDrill } from '@/config/drills'
import { COURSE, LESSONS } from '@/config/lessons'
import {
  AFTER_HOURS_EXAM,
  ALL_VENUES,
  LATE_TABLES,
  TABLE_PAGE_VENUES,
  VENUES,
  venueById,
} from '@/config/venues'
import { awardById } from '@/lib/awards'
import type { DeepRead, Leak } from '@/lib/deepCoach'
import {
  EXAMS,
  EXAM_PASS,
  EXAM_SIZE,
  examAward,
  examPassed,
  examsPassed,
  mergeExams,
  sitExam,
} from '@/lib/exams'
import { FIX_HANDS, fixFree, fixHands, mistakeCost, mistakeName, worstMistake } from '@/lib/fix'
import type { MistakeSpot } from '@/lib/mistakes/spot'
import {
  MONTH_GOAL,
  MONTH_SKILLS,
  MONTH_STOPS,
  addRight,
  daysLeftInMonth,
  mergeMonth,
  rightIn,
  rightThisMonth,
  skillFor,
} from '@/lib/month'
import {
  HELP,
  PLAN_ANSWERS,
  type PlanFacts,
  daysLeft,
  mergePlan,
  planDone,
  planFor,
  planResult,
  planTasks,
  weekOf,
} from '@/lib/plan'
import type { HeroMove } from '@/lib/review/heroMove'
import { type SitDownInput, refuseSitDown, rungBefore } from '@/lib/sitDown'
import { type VenueRecord, migrateProfile, useProfile } from '@/store/profile'

// Getting better, and things to do (docs/training.md): the locks on the ladder,
// Webb's exams, his weekly plan, the month's skill, Fix it now and After hours.

const rec = (r: Partial<VenueRecord> = {}): VenueRecord => ({
  entered: 1,
  won: 0,
  bestFinish: null,
  fastestWinHands: null,
  ...r,
})
const won = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, rec({ won: 1 })]))
const player = (venueRecords: Record<string, VenueRecord>, more: Partial<SitDownInput> = {}) => ({
  roll: 50_000_000,
  escrow: null,
  venueRecords,
  challengeWins: [],
  challengesPlayed: 0,
  ...more,
})
const sit = (id: string, p: SitDownInput, member = true) =>
  refuseSitDown(venueById(id)!, p, 'd', member)

// --- the locks ---------------------------------------------------------------

test('a room opens once the one before it is won, and the first is always open', (t) => {
  t.is(sit('garage', player({})), null)
  t.is(sit('pub', player({})), 'rung-locked')
  t.is(sit('pub', player({ garage: rec() })), 'rung-locked', 'sitting down is not winning')
  t.is(sit('pub', player(won('garage'))), null)
  t.is(sit('poolhall', player(won('garage'))), 'rung-locked')
  // The lock is said before the price: chips would not open it.
  t.is(sit('mainevent', player({}, { roll: 100 })), 'rung-locked')
})

test('nobody is shut out of a room they already had', (t) => {
  // Skipped the Pub, and has sat at the Card Room: everything up to there is open.
  const ahead = player({ garage: rec({ won: 1 }), cardroom: rec() })
  for (const id of ['pub', 'poolhall', 'cardroom']) t.is(sit(id, ahead), null, id)
  t.is(sit('casino', ahead), 'rung-locked')
  t.is(rungBefore(venueById('casino')!, ahead.venueRecords)?.id, 'cardroom')
})

test('the locks are the ladder’s alone', (t) => {
  for (const venue of ALL_VENUES) {
    if (VENUES.some((v) => v.id === venue.id)) continue
    t.is(rungBefore(venue, {}), null, venue.id)
  }
})

// --- After hours -------------------------------------------------------------

const passed = { [AFTER_HOURS_EXAM]: { best: 8, tries: 1, passed: '2027-01-02' } }

test('After hours is the ladder again: harder, faster, and never a rung', (t) => {
  t.is(LATE_TABLES.length, VENUES.length)
  LATE_TABLES.forEach((late, i) => {
    const day = VENUES[i]
    t.is(late.lateOf, day.id)
    t.is(late.buyIn, day.buyIn)
    t.is(late.prize, late.buyIn * late.seats)
    t.true((late.ai.skill ?? 1) >= (day.ai.skill ?? 1), late.id)
    t.true((late.handsPerLevel ?? 6) < (day.handsPerLevel ?? 6), late.id)
    t.true(late.membersOnly)
    t.false(VENUES.some((v) => v.id === late.id))
    t.true(
      TABLE_PAGE_VENUES.some((v) => v.id === late.id),
      `${late.id} has no page to open`,
    )
  })
})

test('it asks for the Main Event, then the exam, then the room before', (t) => {
  t.is(sit('late-garage', player({})), 'not-invited')
  t.is(sit('late-garage', player(won('mainevent'))), 'exam-first')
  t.is(sit('late-garage', player(won('mainevent'), { exams: passed })), null)
  t.is(sit('late-garage', player(won('mainevent'), { exams: passed }), false), 'members-only')
  t.is(sit('late-pub', player(won('mainevent'), { exams: passed })), 'not-invited')
  t.is(sit('late-pub', player(won('mainevent', 'late-garage'), { exams: passed })), null)
})

// --- exams -------------------------------------------------------------------

test('every level has an exam of ten, on that course’s own drills', (t) => {
  t.deepEqual(
    EXAMS.map((e) => e.level),
    COURSE.map((l) => l.level),
  )
  for (const exam of EXAMS) {
    t.is(
      exam.sections.reduce((n, s) => n + s.spots, 0),
      EXAM_SIZE,
      exam.title,
    )
    t.is(exam.title, COURSE[exam.level - 1].title)
    t.truthy(awardById(examAward(exam.level)))
    // A free exam never deals a drill that is not free.
    for (const { kind } of exam.sections) {
      const drill = DRILL_KINDS.find((k) => k.id === kind)!
      if (!exam.membersOnly) t.true(canPlayDrill(drill, false), kind)
    }
  }
  t.deepEqual(
    EXAMS.filter((e) => !e.membersOnly).map((e) => e.level),
    [1],
  )
  t.true(EXAMS.some((e) => e.level === AFTER_HOURS_EXAM))
})

test('a pass is kept for good, and a fail costs nothing', (t) => {
  const failed = sitExam(undefined, EXAM_PASS - 1, '2027-01-02')
  t.deepEqual(failed, { best: EXAM_PASS - 1, tries: 1, passed: null })
  const through = sitExam(failed, EXAM_PASS, '2027-01-03')
  t.is(through.passed, '2027-01-03')
  const worse = sitExam(through, 2, '2027-02-01')
  t.deepEqual(worse, { best: EXAM_PASS, tries: 3, passed: '2027-01-03' })
  t.true(examPassed({ 2: worse }, 2))
  t.is(examsPassed({ 2: worse, 3: failed }), 1)
  // Passed on either device, on the earlier day.
  t.deepEqual(mergeExams({ 2: failed }, { 2: through })[2].passed, '2027-01-03')
})

test.serial('passing for the first time is a chip, once', (t) => {
  const { recordExam } = useProfile.getState()
  t.false(recordExam(1, 7, '2027-01-02'))
  t.false('exam-1' in useProfile.getState().awards)
  t.true(recordExam(1, 9, '2027-01-02'))
  t.true('exam-1' in useProfile.getState().awards)
  t.false(recordExam(1, 10, '2027-01-03'))
})

// --- the weekly plan ---------------------------------------------------------

const leak = (id: string, hit = 20, of = 150): Leak => ({
  id,
  title: id,
  finding: '',
  advice: '',
  severity: 'watch',
  sample: of,
  counts: { hit, of, better: 'higher' },
})
const read = (...leaks: Leak[]): DeepRead => ({
  leaks,
  strengths: [],
  hands: 400,
  waitingFor: null,
  cost: null,
  streets: [],
})
const facts = (o: Partial<PlanFacts> = {}): PlanFacts => ({
  read: read(leak('cannot-fold'), leak('passive')),
  lessons: [],
  drills: {},
  tournamentsEntered: 10,
  ...o,
})

test('a week runs Monday to Sunday', (t) => {
  t.is(weekOf('2027-01-04'), '2027-01-04')
  t.is(weekOf('2027-01-10'), '2027-01-04')
  t.is(weekOf('2027-01-03'), '2026-12-28')
  t.is(daysLeft('2027-01-04'), 7)
  t.is(daysLeft('2027-01-10'), 1)
})

test('the report can lead with nothing the plan has no help for', (t) => {
  const coach = readFileSync(new URL('../src/lib/deepCoach.ts', import.meta.url), 'utf-8')
  const found = [...coach.matchAll(/leaks\.push\(\{\s+id: ['`]([^'`]+)['`]/g)].flatMap(([, id]) =>
    id.includes('${') ? ['preflop', 'flop', 'turn', 'river'].map((s) => `leaky-${s}`) : [id],
  )
  t.true(found.length >= 10)
  for (const id of found) t.truthy(HELP[id], id)
  for (const [id, { lesson, drill }] of Object.entries(HELP)) {
    t.true(
      LESSONS.some((l) => l.id === lesson),
      id,
    )
    t.true(
      DRILL_KINDS.some((k) => k.id === drill),
      id,
    )
  }
})

test('a plan stands all week, and the next is about something else', (t) => {
  const plan = planFor(null, facts(), '2027-01-04')
  t.is(plan.finding, 'cannot-fold')
  t.is(planFor(plan, facts(), '2027-01-10'), plan)
  t.is(planFor(plan, facts(), '2027-01-11').finding, 'passive')
  // With only the one finding, it is worth another week.
  t.is(
    planFor(plan, facts({ read: read(leak('cannot-fold')) }), '2027-01-11').finding,
    'cannot-fold',
  )
})

test('too few hands for a report is a week of the course', (t) => {
  const empty = { ...read(), hands: null }
  const plan = planFor(null, facts({ read: empty, lessons: ['first-hand'] }), '2027-01-04')
  t.is(plan.finding, null)
  t.not(plan.lesson, 'first-hand')
  t.deepEqual(planResult(plan, empty), { state: 'none' })
})

test('tasks count from Monday, and the result is counted or not given', (t) => {
  const plan = planFor(null, facts(), '2027-01-04')
  t.deepEqual(
    planTasks(plan, facts()).map((x) => x.have),
    [0, 0, 0],
  )
  const later = facts({ drills: { [plan.drill]: { answered: 99 } }, tournamentsEntered: 12 })
  t.deepEqual(
    planTasks({ ...plan, lessonDone: true }, later).map((x) => x.have),
    [1, PLAN_ANSWERS, 2],
  )
  t.false(planDone(planTasks({ ...plan, lessonDone: true }, later)))
  t.is(planResult(plan, read(leak('cannot-fold', 22, 155))).state, 'early')
  const measured = planResult(plan, read(leak('cannot-fold', 35, 190)))
  t.like(measured, { state: 'measured', better: true, sample: 40 })
  t.deepEqual(planResult(plan, read()), { state: 'gone' })
})

test('two devices keep the later week, and the lesson either played', (t) => {
  const a = planFor(null, facts(), '2027-01-04')
  const b = planFor(null, facts(), '2027-01-11')
  t.is(mergePlan(a, b), b)
  t.true(mergePlan(a, { ...a, lessonDone: true })?.lessonDone)
})

// --- the month ---------------------------------------------------------------

test('every month has a skill, they go round, and each has a drill', (t) => {
  t.is(skillFor('2027-01').id, 'river')
  t.is(skillFor('2027-08').id, skillFor('2027-01').id)
  t.is(new Set(MONTH_SKILLS.map((s) => s.id)).size, MONTH_SKILLS.length)
  for (const skill of MONTH_SKILLS)
    for (const id of skill.drills)
      t.true(
        DRILL_KINDS.some((k) => k.id === id),
        id,
      )
  t.is(MONTH_STOPS.at(-1), MONTH_GOAL)
  t.is(daysLeftInMonth('2027-02-28'), 1)
  t.is(daysLeftInMonth('2027-01-01'), 31)
})

const move = (o: Partial<HeroMove>): HeroMove => ({
  eventIndex: 0,
  kind: 'price',
  action: 'call',
  verdict: 'good',
  better: null,
  cost: 0,
  ...o,
})
const at = (board: number) => ({
  events: [
    {
      kind: 'action' as const,
      playerId: 'a',
      playerName: 'A',
      type: 'call' as const,
      decision: {
        pot: 10,
        toCall: 5,
        opponents: 1,
        selectivity: [0],
        board: Array(board).fill({ rank: 'A', suit: 's' }),
      },
    },
  ],
})

test('only the month’s own decision counts, and only when it was right', (t) => {
  const river = skillFor('2027-01')
  t.is(rightIn(river, at(5) as never, [move({})]), 1)
  t.is(rightIn(river, at(4) as never, [move({})]), 0)
  t.is(rightIn(river, at(5) as never, [move({ verdict: 'mistake', cost: 3 })]), 0)
  t.is(rightIn(river, at(5) as never, [move({ kind: 'bet' })]), 0)
})

test('a new month starts from nothing', (t) => {
  const jan = addRight(addRight(null, '2027-01', 3), '2027-01', 2)
  t.deepEqual(jan, { month: '2027-01', right: 5 })
  t.is(rightThisMonth(jan, '2027-02'), 0)
  t.deepEqual(addRight(jan, '2027-02', 1), { month: '2027-02', right: 1 })
  t.deepEqual(mergeMonth(jan, { month: '2027-01', right: 9 }), { month: '2027-01', right: 9 })
})

// --- Fix it now --------------------------------------------------------------

const spot = (cost: number, board = 5): MistakeSpot =>
  ({
    record: { ...at(board), handNo: 4, reveals: [] },
    move: move({ verdict: 'mistake', better: 'fold', cost }),
  }) as never

test('the fix is three hands, the first of them your own, free once a day', (t) => {
  const own = spot(7.4)
  const hands = fixHands(own)
  t.is(hands.length, FIX_HANDS)
  t.is(hands[0](), own)
  t.is(worstMistake(null), null)
  t.is(mistakeName(own), 'A call on the river')
  t.is(mistakeCost(own), '7 big blinds')
  t.is(mistakeCost(spot(0.7)), 'less than a big blind')
  t.true(fixFree(null, '2027-01-02'))
  t.false(fixFree('2027-01-02', '2027-01-02'))
  t.true(fixFree('2027-01-01', '2027-01-02'))
})

test('a profile from before all this opens with nothing counted', (t) => {
  const old = { ...useProfile.getInitialState() } as Record<string, unknown>
  for (const key of ['exams', 'fixedOn', 'plan', 'month']) delete old[key]
  t.like(migrateProfile(old, 45), { exams: {}, fixedOn: null, plan: null, month: null })
})
