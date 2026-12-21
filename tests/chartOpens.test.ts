import test from 'ava'
import { CHART_OPENS } from '@/config/aiGates'
import { venueById, type Venue } from '@/config/venues'
import { mulberry32 } from '@/lib/poker/cards'
import { applyAction, isHandComplete, startHand } from '@/lib/poker/engine'
import { firstInSpot } from '@/lib/poker/ai/pushFold'
import { decideAction, type AiProfile } from '@/lib/poker/ai/policy'
import { RANGED_AI, WPF4 } from '@/lib/poker/ai/tableAi'
import { gradeFirstIn } from '@/lib/rating/preflop'

// `chartOpens` (CHART_OPENS in config/aiGates): first in and deep, a seat opens
// by the chart the Pip Rating grades a first move against. At a skill of 1 it
// always does, so every first move the chart answers costs nothing; at or
// below `fromSkill` the switch changes no decision at all.

const CHART = RANGED_AI

/** Play hands with `profile` in every chair, and hand each first-in decision to `seen`. */
function firstMoves(
  profile: AiProfile,
  stack: number,
  seen: (state: Parameters<typeof decideAction>[0], seed: number) => void,
) {
  const deal = mulberry32(11)
  let decisions = 0
  for (let hand = 0; hand < 120; hand++) {
    let s = startHand({
      seats: Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, name: `s${i}`, stack })),
      buttonIndex: hand % 6,
      smallBlind: 1,
      bigBlind: 2,
      rng: deal,
    })
    while (!isHandComplete(s)) {
      const seed = hand * 1000 + decisions++
      const actor = s.players[s.toActIndex]
      if (firstInSpot(s, actor.id)) seen(s, seed)
      s = applyAction(s, decideAction(s, profile, mulberry32(seed)))
    }
  }
}

test('at a skill of 1, every first move the opening chart answers costs nothing', (t) => {
  const venue = venueById('mainevent') as Venue
  const on: AiProfile = { ...venue.ai, iterations: 40, experiment: CHART }
  let graded = 0
  let opened = 0
  firstMoves(on, 200, (s, seed) => {
    const actor = s.players[s.toActIndex]
    const spot = firstInSpot(s, actor.id)
    if (!spot) return
    const move = decideAction(s, on, mulberry32(seed))
    const grade = gradeFirstIn(actor.hole, spot, move, s.bigBlind)
    if (grade?.kind !== 'preflop-open') return
    graded++
    if (move.type === 'raise') opened++
    t.is(grade.loss, 0, `${actor.hole.map((c) => c.rank + c.suit).join('')} ${move.type}`)
  })
  t.true(graded > 50)
  t.true(opened > 10)
})

test('at or below the skill it starts from, the switch changes no decision', (t) => {
  const venue = venueById('casino') as Venue
  t.true((venue.ai.skill ?? 1) <= CHART_OPENS.fromSkill)
  const off: AiProfile = { ...venue.ai, iterations: 40, experiment: WPF4 }
  const on: AiProfile = { ...off, experiment: CHART }
  let seenSpots = 0
  firstMoves(off, 200, (s, seed) => {
    seenSpots++
    t.deepEqual(decideAction(s, on, mulberry32(seed)), decideAction(s, off, mulberry32(seed)))
  })
  t.true(seenSpots > 50)
})

test('short of the chart, a seat opens as it always has', (t) => {
  const venue = venueById('mainevent') as Venue
  const off: AiProfile = { ...venue.ai, iterations: 40, experiment: WPF4 }
  const on: AiProfile = { ...off, experiment: CHART }
  let seenSpots = 0
  // Twenty big blinds: past the shove chart, short of the opening chart.
  firstMoves(off, 40, (s, seed) => {
    const spot = firstInSpot(s, s.players[s.toActIndex].id)
    if (!spot || spot.effectiveBb >= CHART_OPENS.fromBb) return
    seenSpots++
    t.deepEqual(decideAction(s, on, mulberry32(seed)), decideAction(s, off, mulberry32(seed)))
  })
  t.true(seenSpots > 50)
})
