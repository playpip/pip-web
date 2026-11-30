/**
 * The four hands in the post `a-bluff-that-works`, built as real hand records
 * so the post prints what the review would print. One flop, one opponent, one
 * bet of the same size: only the hero's cards and the opponent's answer change.
 *
 * Every number on the page comes from `gradeMove` at build time, and
 * `tests/bluffHands.test.ts` pins the verdicts the prose depends on.
 */

import { cardFromString } from '@/lib/poker/cards'
import { gradeMove, type MoveGrade } from '@/lib/review/moveGrade'
import type { HandEvent, HandRecord } from '@/store/game'

const cards = (...s: string[]) => s.map(cardFromString)

export const BLUFF_BLINDS = { small: 10, big: 20 }
/** The pot when the flop lands. */
export const BLUFF_POT = 100
/** What the hero bets into it. */
export const BLUFF_BET = 60
export const BLUFF_FLOP = ['Kh', '9c', '4d'] as const
/** Doris's hand, every time. */
export const BLUFF_VILLAIN = ['Qs', 'Qd'] as const
/** Nothing but a gutshot to a straight. */
export const BLUFF_AIR = ['6h', '5h'] as const
/** Top pair, ahead of the queens. */
export const BLUFF_VALUE = ['Ks', 'Js'] as const

type Answer = 'fold' | 'call'

function handRecord(hero: readonly string[], answer: Answer): HandRecord {
  const flop = cards(...BLUFF_FLOP)
  const events: HandEvent[] = [
    { kind: 'board', label: 'Flop', cards: flop },
    {
      kind: 'action',
      playerId: 'hero',
      playerName: 'You',
      type: 'bet',
      amount: BLUFF_BET,
      pot: BLUFF_POT + BLUFF_BET,
      committed: { hero: BLUFF_BET, ai1: 0 },
    },
    answer === 'fold'
      ? {
          kind: 'action',
          playerId: 'ai1',
          playerName: 'Doris',
          type: 'fold',
          pot: BLUFF_POT + BLUFF_BET,
          committed: { hero: BLUFF_BET, ai1: 0 },
        }
      : {
          kind: 'action',
          playerId: 'ai1',
          playerName: 'Doris',
          type: 'call',
          amount: BLUFF_BET,
          pot: BLUFF_POT + 2 * BLUFF_BET,
          committed: { hero: BLUFF_BET, ai1: BLUFF_BET },
        },
  ]
  return {
    handNo: 1,
    smallBlind: BLUFF_BLINDS.small,
    bigBlind: BLUFF_BLINDS.big,
    events,
    community: flop,
    reveals: [],
    seats: [
      { id: 'hero', name: 'You', avatar: { seed: 'y', backgroundColor: 'b6e3f4' } },
      { id: 'ai1', name: 'Doris', avatar: { seed: 'd', backgroundColor: 'c0aede' } },
    ],
    hole: [
      { playerId: 'hero', cards: cards(...hero) },
      { playerId: 'ai1', cards: cards(...BLUFF_VILLAIN) },
    ],
    buttonId: 'hero',
    start: { stacks: { hero: 1000, ai1: 1000 }, committed: {}, pot: BLUFF_POT },
    summary: '',
  }
}

/** The review's grade for the hero's bet, in each of the four hands. */
export function bluffGrades(): Record<
  'airFolds' | 'airCalled' | 'valueFolds' | 'valueCalled',
  MoveGrade
> {
  const grade = (hero: readonly string[], answer: Answer) => {
    const move = gradeMove(handRecord(hero, answer), 1)
    if (!move) throw new Error('the example bet must be gradeable')
    return move
  }
  return {
    airFolds: grade(BLUFF_AIR, 'fold'),
    airCalled: grade(BLUFF_AIR, 'call'),
    valueFolds: grade(BLUFF_VALUE, 'fold'),
    valueCalled: grade(BLUFF_VALUE, 'call'),
  }
}
