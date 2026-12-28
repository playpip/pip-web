import {
  FACING_SPOTS,
  type FacingFrom,
  type FacingSeat,
  type RaiseAnswer,
  type RaisingSeat,
  facingAnswer,
  facingFrom,
  raisedFrom,
  tooClose,
} from '@/config/facingRaise'
import { holeKey } from '@/config/handNames'
import { type SeatId, opensHand, seatById } from '@/config/positions'
import { HAND_BANDS } from '@/config/startingHands'
import { OPEN_TO, type SceneAction } from '@/lib/lessons/scene'
import { type Card, mulberry32, shuffledDeck } from '@/lib/poker/cards'
import { looksWeak } from './openOrFold'
import { type FacingShape, facingDifficulty } from './rating'
import { type DrillChoice, type Generated, accept, reject } from './types'

// Facing a raise: somebody has raised in front of you, and there are three
// answers. The step after open-or-fold, which stops the moment anybody else
// puts chips in.
//
// **Graded by the chart in config/facingRaise and nothing else**, the way
// open-or-fold is graded by the starting-hand chart. The review and the Pip
// Rating price a preflop call by the pot's odds, which is a different and
// narrower question (docs/rating.md says what it misses); this pack changes
// neither of them.

/** What a re-raise is made to: three times the raise in position, four from the blind. */
export const FACING_RERAISE_TO: Record<FacingFrom, number> = {
  position: OPEN_TO * 3,
  bigBlind: OPEN_TO * 4,
}

/** Folds to the raiser, the raise, and folds to you. */
export function facingActions(raiser: RaisingSeat, seat: FacingSeat): SceneAction[] {
  const order: SeatId[] = ['utg', 'mp', 'co', 'btn', 'sb', 'bb']
  return order
    .slice(0, order.indexOf(seat))
    .map((s) =>
      s === raiser ? { seat: s, type: 'raise', to: OPEN_TO } : { seat: s, type: 'fold' },
    )
}

/** Where they are, as the middle of a sentence. */
export const RAISER_WHERE: Record<RaisingSeat, string> = {
  utg: 'under the gun',
  mp: 'in the middle seat',
  co: 'in the cutoff',
  btn: 'on the button',
}

const YOU_WHERE: Record<FacingSeat, string> = {
  mp: 'in the middle seat',
  co: 'in the cutoff',
  btn: 'on the button',
  bb: 'in the big blind',
}

/** The spot, said before it is answered. */
export const facingWhere = (raiser: RaisingSeat, seat: FacingSeat): string =>
  `Somebody raises ${RAISER_WHERE[raiser]}, and you are ${YOU_WHERE[seat]}.`

/** The chart's answer in one or two sentences, ending in the answer. */
export function facingVerdict(raiser: RaisingSeat, seat: FacingSeat, hand: string): string {
  const answer = facingAnswer(raiser, seat, hand)
  const early = raisedFrom(raiser) === 'early'
  const raise = early ? 'An early raise is a strong hand' : 'A late raise can be a lot of hands'
  if (answer === 'raise') {
    return early
      ? `${raise}, and ${hand} is still ahead of most of them, so re-raise.`
      : `${raise}, and ${hand} is ahead of most of them, so re-raise.`
  }
  if (answer === 'call') {
    const pair = hand.length === 2
    const why = pair
      ? 'can hit three of a kind and win a big pot'
      : seat === 'bb'
        ? 'is good enough for the price, with a big blind already in'
        : 'plays well when you act last'
    return `${raise}. ${hand} is not strong enough to re-raise, but it ${why}, so call.`
  }
  // The trap: a hand you would raise yourself if nobody had.
  if (seat !== 'bb' && opensHand(seatById(seat), hand)) {
    return `You would raise ${hand} here if it folded to you. Against a raise you need better, so fold.`
  }
  return early
    ? `${raise}, and ${hand} is behind most of them, so fold.`
    : `${raise}, but ${hand} is not good enough to play against one, so fold.`
}

/**
 * How a spot is shaped (see {@link FacingShape}). Whether the raiser's seat is
 * what decides it is read off the chart, by asking the same hand the other way.
 */
function shapeOf(
  raiser: RaisingSeat,
  seat: FacingSeat,
  hand: string,
  hero: readonly Card[],
): FacingShape {
  const answer = facingAnswer(raiser, seat, hand)
  // The big blind never opens, so its habit is the button's: raise it when it folds round.
  const opens = opensHand(seatById(seat === 'bb' ? 'btn' : seat), hand)
  if (answer === 'fold' ? opens : looksWeak(hero)) return 'habit-is-wrong'
  const asked = FACING_SPOTS.map((s) => facingAnswer(s.raiser, s.seat, hand))
  return asked.every((a) => a === answer) ? 'any-raise' : 'raiser-decides'
}

/**
 * Deal the spot at `seed`, or say why it was thrown away.
 *
 * One rejection, `one-sided`, for a hand on no chart from any seat. A hand
 * nobody raises first in with is no question against somebody who did. And one
 * seating is skipped: where the chart's fold is too close to call (`tooClose`).
 */
export function generateFacingRaise(seed: number): Generated {
  const hero = shuffledDeck(mulberry32(seed)).slice(0, 2)
  const hand = holeKey(hero)
  if (!hand) return reject('unexplainable')
  if (HAND_BANDS[hand] === undefined) return reject('one-sided')

  // The second stream, as the other kinds do it.
  const rng = mulberry32((seed ^ 0x51f1_5ea7) >>> 0)
  // The answer is tossed for first, among the ones this hand can have, so a
  // hand the seats decide is asked each way as often as the other.
  const spots = FACING_SPOTS.filter((s) => !tooClose(s.raiser, s.seat, hand))
  const answers = [...new Set(spots.map((s) => facingAnswer(s.raiser, s.seat, hand)))]
  const answer = answers[Math.floor(rng() * answers.length)] as RaiseAnswer
  const pool = spots.filter((s) => facingAnswer(s.raiser, s.seat, hand) === answer)
  const { raiser, seat } = pool[Math.floor(rng() * pool.length)]
  const shape = shapeOf(raiser, seat, hand, hero)
  const choice = (id: RaiseAnswer, label: string): DrillChoice => ({
    id,
    label,
    cards: [],
    winning: answer === id,
  })

  return accept({
    kind: 'facing-a-raise',
    seed,
    board: [],
    choices: [choice('fold', 'Fold'), choice('call', 'Call'), choice('raise', 'Re-raise')],
    hands: [{ label: 'You', cards: hero, detail: hand }],
    seat,
    raiser,
    answer,
    settledBy: shape,
    difficulty: facingDifficulty(shape),
    explanation: facingVerdict(raiser, seat, hand),
  })
}

/** The re-raise from this seat, in chips. */
export const reraiseTo = (seat: FacingSeat): number => FACING_RERAISE_TO[facingFrom(seat)]
