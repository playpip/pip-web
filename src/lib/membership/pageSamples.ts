import { BLUFF_AIR, BLUFF_BET, BLUFF_FLOP, bluffGrades } from '@/config/bluffHands'
import { READ_SAMPLE } from '@/config/landingMocks'
import { LESSONS } from '@/config/lessons'
import { scoreDecisions } from '@/lib/coach'
import { drillSample } from '@/lib/drills/sample'
import { coachingSample } from '@/lib/membership/coachingSample'
import { cardToString } from '@/lib/poker/cards'
import { gradeDecision, isGraded } from '@/lib/review/grade'
import { betterLabel, buildHeroMoves, heroMoveLine } from '@/lib/review/heroMove'

/**
 * What the pictures on `/membership` show.
 *
 * Every one is the product's own output: the review grades the hand, the
 * report reads the counts, the drill deals the spot, and the lesson's words are
 * the lesson's. **Worked out by the page when it is built** and handed to
 * `MembershipScreen` as plain data, so the graders, the drill generator and the
 * course stay out of the page's script. Import this from a server page only.
 */
export function membershipSamples() {
  return { mistake: mistake(), bluff: bluff(), report: report(), drill: drill(), lesson: lesson() }
}

export type MembershipSamples = ReturnType<typeof membershipSamples>

/** The hero's picture: the home page's river call, as the review marks it. */
function mistake() {
  const { record, hole, board, villain, bet, pot } = READ_SAMPLE
  const scored = scoreDecisions(record)
  const graded = scored.filter(isGraded).map((s) => gradeDecision(s, record.bigBlind))
  const move = buildHeroMoves(record, scored, graded).find((m) => m.better)
  if (!move?.better) throw new Error('the example on /membership must be a mistake')
  return {
    hole: [...hole],
    board: [...board],
    said: `${villain} bets ${bet} into ${pot}. You call.`,
    verdict: move.verdict,
    better: betterLabel(move.better),
    line: heroMoveLine(move),
  }
}

/** The review's card: the bluff from the post `grading-a-bluff`, which it rates Brilliant. */
function bluff() {
  return {
    hole: [...BLUFF_AIR],
    board: [...BLUFF_FLOP],
    said: `You bet ${BLUFF_BET}. Doris folds.`,
    verdict: bluffGrades().airFolds.verdict,
  }
}

function report() {
  const read = coachingSample()
  return {
    hands: read.hands,
    streets: read.streets.map(({ street, bbPer100 }) => ({ street, bbPer100 })),
  }
}

function drill() {
  const spot = drillSample('pot-odds')
  const [you, them] = spot.hands ?? []
  if (!you || !them || !spot.stakes) throw new Error('the pot odds drill must deal two hands')
  return {
    board: spot.board.map(cardToString),
    you: you.cards.map(cardToString),
    them: them.cards.map(cardToString),
    ...spot.stakes,
    choices: spot.choices.map((c) => c.label),
  }
}

/** The lesson and the beat its card quotes: one of the paid ones, "any ace". */
function lesson() {
  const beat = LESSONS.flatMap((l) => l.beats).find((b) => b.id === 'any-ace')
  if (!beat?.scene || !beat.ask) throw new Error('the lesson /membership quotes has gone')
  return { say: beat.say, hole: [...beat.scene.hero], ask: beat.ask.prompt }
}
