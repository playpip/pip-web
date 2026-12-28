// Somebody has raised before you: re-raise, call, or fold.
//
// The starting-hand chart (config/startingHands) answers "it folds to you" and
// has nothing to say once somebody else has put a raise in. This is the chart
// for that, and it is the only place in the app it is written down: the
// facing-a-raise pack grades from it, the lesson in front of the pack quotes
// it, and nothing keeps a second copy.
//
// **A taught chart, not solver output**, like the one it follows. It is for a
// six-handed table a hundred big blinds deep and a raise to two and a half,
// and it cuts the spot four ways: did the raise come from an early seat or a
// late one, and are you in position or in the big blind.
//
// **Two checks keep it honest.** tests/facingRaise.test.ts works out what every
// hand is worth against the hands that seat actually raises, off the same
// opening chart. And `pnpm raise-cost` plays each group out three ways at Pip's
// own tables; what it found is in docs/poker-engine.md.
//
// **The small blind is left out.** It is the one seat where calling is usually
// the wrong half of the question, and a chart whose middle answer is "almost
// never" would be teaching a different lesson. It is not asked.

import { type SeatId, preflopPlace, seatById } from '@/config/positions'
import { BAND_LISTS } from '@/config/startingHands'

export type RaiseAnswer = 'raise' | 'call' | 'fold'

/** Where the raise came from. An early raise is a strong hand; a late one is wider. */
export type RaisedFrom = 'early' | 'late'

/** Where you are: with a seat behind the raiser, or in the big blind. */
export type FacingFrom = 'position' | 'bigBlind'

/** The seats that raise first in this pack. */
export const RAISING_SEATS = ['utg', 'mp', 'co', 'btn'] as const satisfies readonly SeatId[]
export type RaisingSeat = (typeof RAISING_SEATS)[number]

/** The seats that are asked. The small blind is not (see the top of the file). */
export const FACING_SEATS = ['mp', 'co', 'btn', 'bb'] as const satisfies readonly SeatId[]
export type FacingSeat = (typeof FACING_SEATS)[number]

export const raisedFrom = (raiser: RaisingSeat): RaisedFrom =>
  raiser === 'utg' || raiser === 'mp' ? 'early' : 'late'

export const facingFrom = (seat: FacingSeat): FacingFrom =>
  seat === 'bb' ? 'bigBlind' : 'position'

/** Every raiser and seat behind them that can be asked about. */
export const FACING_SPOTS: readonly { raiser: RaisingSeat; seat: FacingSeat }[] =
  RAISING_SEATS.flatMap((raiser) =>
    FACING_SEATS.filter(
      (seat) => preflopPlace(seatById(seat)) > preflopPlace(seatById(raiser)),
    ).map((seat) => ({ raiser, seat })),
  )

interface Lists {
  raise: readonly string[]
  call: readonly string[]
}

/** Better than nearly everything an early seat raises. */
const RERAISE_EARLY = ['AA', 'KK', 'QQ', 'AKs', 'AKo'] as const

/** A late raise is wider, so more hands are ahead of it. */
const RERAISE_LATE = [...RERAISE_EARLY, 'JJ', 'TT', 'AQs', 'AQo', 'AJs', 'KQs'] as const

const SMALL_PAIRS = ['99', '88', '77', '66', '55', '44', '33', '22'] as const

/** Every suited hand on the opening chart. */
const SUITED = Object.values(BAND_LISTS)
  .flat()
  .filter((hand) => hand.endsWith('s'))

/**
 * The big blind's calls: every pair and every suited hand on the opening
 * chart, less the ones it re-raises. The first draft folded the weaker suited
 * hands to an early raise, and `pnpm raise-cost` had them making money.
 */
const blindCalls = (raise: readonly string[], offsuit: readonly string[]): string[] =>
  ['JJ', 'TT', ...SMALL_PAIRS, ...SUITED, ...offsuit].filter((hand) => !raise.includes(hand))

const CHART: Record<RaisedFrom, Record<FacingFrom, Lists>> = {
  early: {
    position: {
      raise: RERAISE_EARLY,
      call: ['JJ', 'TT', ...SMALL_PAIRS, 'AQs', 'AJs', 'ATs', 'KQs', 'KJs', 'QJs', 'JTs', 'AQo'],
    },
    bigBlind: {
      raise: RERAISE_EARLY,
      call: blindCalls(RERAISE_EARLY, ['AQo', 'AJo', 'KQo']),
    },
  },
  late: {
    position: {
      raise: RERAISE_LATE,
      call: [
        ...SMALL_PAIRS,
        ...['ATs', 'A9s', 'KJs', 'KTs', 'QJs', 'QTs', 'JTs', 'T9s', '98s'],
        ...['AJo', 'KQo'],
      ],
    },
    bigBlind: {
      raise: RERAISE_LATE,
      call: blindCalls(RERAISE_LATE, ['AJo', 'ATo', 'KQo', 'KJo', 'KTo', 'QJo', 'QTo', 'JTo']),
    },
  },
}

/**
 * Is this fold too close to mark anybody on?
 *
 * A suited hand off the chart, in position, against a late raise: played out,
 * calling and folding came to the same thing. The chart folds it, and the pack
 * does not ask it.
 */
export function tooClose(raiser: RaisingSeat, seat: FacingSeat, hand: string): boolean {
  return (
    hand.endsWith('s') &&
    raisedFrom(raiser) === 'late' &&
    facingFrom(seat) === 'position' &&
    facingAnswer(raiser, seat, hand) === 'fold'
  )
}

/** The hands the chart re-raises and calls with, for one of its four cuts. */
export const facingLists = (from: RaisedFrom, you: FacingFrom): Lists => CHART[from][you]

/** The chart's answer. The only one. */
export function facingAnswer(raiser: RaisingSeat, seat: FacingSeat, hand: string): RaiseAnswer {
  const lists = CHART[raisedFrom(raiser)][facingFrom(seat)]
  if (lists.raise.includes(hand)) return 'raise'
  return lists.call.includes(hand) ? 'call' : 'fold'
}

/** Every hand this seat raises first in with, off the opening chart. */
export function raisingHands(raiser: RaisingSeat): readonly string[] {
  const opens = seatById(raiser).opens
  if (opens === 'any') return BAND_LISTS.any
  if (opens === 'middle') return [...BAND_LISTS.any, ...BAND_LISTS.middle]
  return [...BAND_LISTS.any, ...BAND_LISTS.middle, ...BAND_LISTS.late]
}
