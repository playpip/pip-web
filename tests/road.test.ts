import { existsSync, readFileSync } from 'node:fs'
import test from 'ava'
import { ROAD_ART } from '@/components/road/art'
import { walkFrom } from '@/components/road/walk'
import { COURSE } from '@/config/lessons'
import { THE_INVITATIONAL, VENUES } from '@/config/venues'
import { bendAt, placesOn, type RoadShape, roadAt, roadHeight, sideOf } from '@/lib/road/path'
import {
  DRILL_STEP_ANSWERS,
  KNOWS_THE_TOUR_HANDS,
  LADDER_PLACES,
  LADDER_STEPS,
  ladderRoad,
  ladderSteps,
  learnItemId,
  learnItems,
  learnRoad,
  MARK_ACCURACY,
  marksFor,
  rebuildAt,
  standingAt,
  stepsDone,
  TOUR_ID,
} from '@/lib/road/steps'
import { mergeProfiles } from '@/lib/sync/merge'
import { migrateProfile, useProfile, type VenueRecord } from '@/store/profile'

// The roads (docs/road.md): what counts as a step, where the road goes, and that
// progress is only ever read off records that were already kept.

const record = (r: Partial<VenueRecord> = {}): VenueRecord => ({
  entered: 1,
  won: 0,
  bestFinish: null,
  fastestWinHands: null,
  ...r,
})
const nobody = { lessons: [], drills: {}, handsPlayed: 0, exams: {} }

test('the ladder is every rung, five steps each, and starts at the first', (t) => {
  const road = ladderRoad({})
  t.deepEqual(
    road.map((b) => b.id),
    [...VENUES.map((v) => v.id), THE_INVITATIONAL.id],
  )
  for (const bend of road) t.is(bend.steps.length, LADDER_STEPS.length)
  t.is(standingAt(road), 0)
  t.is(stepsDone(road), 0)
})

test('a run from before the road counts for what its record shows', (t) => {
  // Sat down and came second: two steps, with the two between them not seen.
  const second = ladderRoad({ garage: record({ bestFinish: 2 }) })
  t.deepEqual(
    second[0].steps.map((s) => s.done),
    [true, false, false, true, false],
  )
  t.is(standingAt(second), 1)
  // A win is all five, whatever was or was not recorded on the way.
  t.is(standingAt(ladderRoad({ garage: record({ won: 1, bestFinish: 1 }) })), 5)
})

test('a step ahead of you stays ticked, and a cleared ladder has nowhere to stand', (t) => {
  const skipped = ladderRoad({ garage: record(), pub: record({ won: 1 }) })
  t.is(standingAt(skipped), 1)
  t.is(stepsDone(skipped), 1 + 5)
  // The ten rungs bring you to The Invitational, which is the end of it.
  const rungs = Object.fromEntries(VENUES.map((v) => [v.id, record({ won: 1 })]))
  t.is(standingAt(ladderRoad(rungs)), VENUES.length * 5)
  const all = { ...rungs, [THE_INVITATIONAL.id]: record({ won: 1 }) }
  t.is(standingAt(ladderRoad(all)), LADDER_PLACES.length * 5)
  t.is(ladderSteps(all), LADDER_PLACES.length * 5)
})

test('the marks: a win, three wins, and a sharp one', (t) => {
  const done = (r?: VenueRecord) => marksFor(r).map((m) => m.done)
  t.deepEqual(done(), [false, false, false])
  t.deepEqual(done(record({ won: 1 })), [true, false, false])
  t.deepEqual(done(record({ won: 3, bestAccuracy: MARK_ACCURACY - 1 })), [true, true, false])
  t.deepEqual(done(record({ won: 1, bestAccuracy: MARK_ACCURACY })), [true, false, true])
})

test("Webb's road has every lesson, drill and tour of the course, once, and the exams", (t) => {
  const ids = learnRoad(nobody).flatMap((b) => b.about.items.map(learnItemId))
  t.is(new Set(ids).size, ids.length)
  const course = COURSE.flatMap((level) =>
    level.items.flatMap((i) =>
      i.kind === 'tour'
        ? [TOUR_ID]
        : i.kind === 'lesson' || i.kind === 'drill'
          ? [`${i.kind}:${i.id}`]
          : [],
    ),
  )
  const exams = COURSE.map((level) => `exam:${level.level}`)
  t.deepEqual([...ids].sort(), [...course, ...exams].sort())
  // An exam is the last thing in its level.
  for (const level of COURSE) t.is(learnItems(level).at(-1)?.kind, 'exam')
  // Nothing unbuilt, and nothing to read, is a step.
  for (const level of COURSE) t.true(learnItems(level).length > 0, `level ${level.level}`)
})

test('no two steps of a road say the same thing side by side, or hold up a bend alone', (t) => {
  const road = learnRoad(nobody)
  const labels = road.flatMap((b) => b.steps.map((s) => s.label))
  t.is(new Set(labels).size, labels.length)
  for (const bend of road) t.true(bend.steps.length >= 2 && bend.steps.length <= 5, bend.id)
  // One title a level: a level that runs on does not say its name twice.
  t.is(road.filter((b) => b.title).length, COURSE.length)
})

test('a lesson is done once finished, a drill after a pack, the tour for anybody who has played', (t) => {
  const done = (p: Partial<typeof nobody>, id: string) =>
    learnRoad({ ...nobody, ...p })
      .flatMap((b) => b.steps)
      .find((s) => s.id === id)?.done
  t.false(done({}, 'lesson:position'))
  t.true(done({ lessons: ['position'] as never[] }, 'lesson:position'))
  const answered = (n: number) => ({ drills: { 'pot-odds': { answered: n } } })
  t.false(done(answered(DRILL_STEP_ANSWERS - 1), 'drill:pot-odds'))
  t.true(done(answered(DRILL_STEP_ANSWERS), 'drill:pot-odds'))
  t.false(done({ handsPlayed: KNOWS_THE_TOUR_HANDS - 1 }, TOUR_ID))
  t.true(done({ handsPlayed: KNOWS_THE_TOUR_HANDS }, TOUR_ID))
})

test('every place and every small thing beside a road has a picture', (t) => {
  for (const bend of [...ladderRoad({}), ...learnRoad(nobody)]) {
    for (const name of [bend.art, ...bend.props]) {
      t.truthy(ROAD_ART[name], name)
      t.true(existsSync(new URL(`../public/road/${name}.svg`, import.meta.url)), name)
    }
  }
})

const shape: RoadShape = {
  bends: 10,
  width: 390,
  top: 300,
  bottom: 200,
  bend: 560,
  swing: 110,
  sweep: 0.045,
}

test('the road climbs all the way, swings to alternate sides and stays on the page', (t) => {
  let last = Number.POSITIVE_INFINITY
  for (let k = 0; k <= 400; k++) {
    const [x, y] = roadAt(shape, k / 40)
    t.true(y < last, `turns back at ${k / 40}`)
    t.true(x > 0 && x < shape.width)
    last = y
  }
  for (const bend of [0, 1, 2, 9]) {
    t.is(Math.sign(roadAt(shape, bend + 0.5)[0] - shape.width / 2), sideOf(bend))
  }
  t.true(roadAt(shape, 0)[1] < roadHeight(shape))
})

test('steps are evenly spaced along a bend, and the page knows which bend it is at', (t) => {
  const at = placesOn(shape, 3, 5).map((p) => roadAt(shape, p))
  const gaps = at.slice(1).map(([x, y], i) => Math.hypot(x - at[i][0], y - at[i][1]))
  t.true(Math.max(...gaps) / Math.min(...gaps) < 1.1)
  for (const [, y] of at) t.is(bendAt(shape, y), 3)
  t.is(bendAt(shape, -50), 9)
  t.is(bendAt(shape, 99_999), 0)
})

test('a walk starts from where you last saw yourself, and never from nothing', (t) => {
  t.is(walkFrom(null, 40), 40)
  t.is(walkFrom(3, 5), 3)
  t.is(walkFrom(5, 5), 5)
  t.is(walkFrom(9, 5), 5)
  t.is(walkFrom(0, 40), 34)
})

test.serial('feats only ever add, and say nothing when there is nothing new', (t) => {
  const { recordVenueFeats, recordLesson } = useProfile.getState()
  recordVenueFeats('garage', { knockout: true, bestAccuracy: 88 })
  const before = useProfile.getState().venueRecords
  recordVenueFeats('garage', { knockout: false, showdown: false, bestAccuracy: 70 })
  t.is(useProfile.getState().venueRecords, before)
  t.like(before.garage, { knockout: true, bestAccuracy: 88 })
  recordLesson('outs')
  recordLesson('outs')
  t.deepEqual(useProfile.getState().lessons, ['outs'])
})

test('two devices keep everything either of them did', (t) => {
  const base = migrateProfile({ ...useProfile.getInitialState() }, 45)
  const a = { ...base, lessons: ['outs'], venueRecords: { pub: record({ knockout: true }) } }
  const b = {
    ...base,
    lessons: ['outs', 'ranges'],
    venueRecords: { pub: record({ headsUp: true, bestAccuracy: 81 }) },
  }
  const merged = mergeProfiles(a, b, 'local')
  t.deepEqual(merged.lessons, ['outs', 'ranges'])
  t.like(merged.venueRecords.pub, { knockout: true, headsUp: true, bestAccuracy: 81 })
  t.false('showdown' in merged.venueRecords.pub)
})

test('a profile from before the road opens on it', (t) => {
  const old = { ...useProfile.getInitialState() } as Record<string, unknown>
  delete old.lessons
  t.deepEqual(migrateProfile(old, 44).lessons, [])
})

test('the game store records what a hand did only on the ladder', (t) => {
  const game = readFileSync(new URL('../src/store/game.ts', import.meta.url), 'utf-8')
  t.regex(game, /if \(onLadder\(venue\) && dealtIn\) \{\s+profile\.recordVenueFeats/)
})

test('short of the next room, the road points at the dearest one behind you', (t) => {
  const bends = ladderRoad({})
  const at = bends[3]
  t.is(rebuildAt(bends, at, 400)?.id, 'pub')
  t.is(rebuildAt(bends, at, 100)?.id, 'garage')
  // Nothing behind you is in reach: that is the Kitchen Table's case.
  t.is(rebuildAt(bends, at, 99), null)
  t.is(rebuildAt(bends, bends[0], 50), null)
  t.truthy(ROAD_ART.kitchen)
})
