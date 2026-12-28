import { mulberry32, shuffledDeck } from '@/lib/poker/cards'
import { holeStrength } from '@/lib/poker/range'
import { formatChips } from '@/lib/useMoney'
import { type TurnShape, turnDifficulty } from './rating'
import { TWO_PAIR, type StreetAction, categoryOf, describe, fastScore } from './riverRange'
import { type TurnCount, matchTurn, turnRange, turnVerdict } from './turnRange'
import { type DrillChoice, type DrillLineStep, type Generated, accept, reject } from './types'

// When to check: it is checked to you on the turn, with a card to come.
//
// Bet or check (./betOrCheck) asks this on the river, where the only question
// is whether worse hands pay. A street earlier a check does something of its
// own: it deals the last card free, and it keeps the pot small with a hand that
// does not want a big one. So this asks **any** hand you would have played, the
// ones with nothing in them included, and prices the bet and the check against
// every hand they could have (./turnRange, where the sum is).
//
// **Only asked when the answer holds everywhere in the measured band**: tight
// callers and loose ones, whether or not they ever raise. The
// rest are thrown away for depending on who is sitting there.

/** The least a bet has to be better or worse than a check by, as a share of the pot. */
export const TURN_MARGIN = 0.02

/**
 * How often your hand has to win when it is called before a bet is marked right.
 *
 * **Set by playing it out, not by the sum.** The sum says a hand that wins two
 * calls in three should bet, and so should some bluffs. Played on at Pip's
 * tables with real betting on the river (`pnpm turn-checks`), only the hands at
 * four in five and up made more by betting: a good hand that checks is often
 * paid on the river anyway, which the sum cannot see. So everything between is
 * not asked, whichever way it leans. Nor is a bet the sum has worth under
 * {@link BET_GAIN}: played out, those came to nothing.
 */
export const BET_WINS = 0.8

/** The least the sum has to say a bet is worth, as a share of the pot. See {@link BET_WINS}. */
export const BET_GAIN = 0.15

/** Over this, it is a look rather than a question. */
const MAX_GAIN = 0.3

/** Where the rungs are cut: about three spots in ten, three and four. */
const CLEAR_GAIN = 0.24
const CLOSE_GAIN = 0.19

/** The pot going to the flop. */
const STARTING_POTS = [40, 60, 80, 100, 120, 160] as const
const FLOP_FRACTIONS = [1 / 2, 2 / 3] as const
/** The bets on offer: the sizes that were measured. */
const TURN_FRACTIONS = [1 / 2, 3 / 4, 1] as const

/** Shuffles before giving up on a strong hand. One in twelve is, so it all but never does. */
const MAX_DEALS = 100

/** Your starting hand, as the river packs deal it: something you would have played. */
const HERO_PLAYABLE = 0.45

const roundBet = (chips: number) => Math.max(5, Math.round(chips / 5) * 5)

/**
 * Your hand and the turn. A coin says whether you have been dealt something:
 * two pair or better is one hand in twelve, and left to the shuffle nearly
 * every spot would be a check. So half the time the deck is shuffled again
 * until there is one, the way the pack beside this one tosses for its answer.
 */
function deal(seed: number) {
  const rng = mulberry32(seed)
  const strong = rng() < 0.5
  for (let i = 0; ; i++) {
    const deck = shuffledDeck(rng)
    const [hero, board] = [deck.slice(0, 2), deck.slice(2, 6)]
    const mine = categoryOf(fastScore([...hero, ...board]))
    const has = mine >= TWO_PAIR && mine > categoryOf(fastScore(board))
    if (has === strong || i >= MAX_DEALS) return { hero, board }
  }
}

/** Bet, check, or null where it depends on who is calling. Shared with the lesson. */
export function turnAnswer({ typical, low, high }: ReturnType<typeof turnVerdict>) {
  if (low >= TURN_MARGIN && typical.called >= BET_WINS && typical.gain >= BET_GAIN) {
    return 'bet' as const
  }
  return high <= -TURN_MARGIN ? ('check' as const) : null
}

/**
 * Deal the spot at `seed`, or say why it was thrown away.
 *
 * - `unexplainable`: the board is two pair or better on its own.
 * - `one-sided`: a hand you would not have played, or a look.
 * - `ambiguous`: the answer depends on who is calling, or on the river.
 */
export function generateWhenToCheck(seed: number): Generated {
  const { hero, board } = deal(seed)
  if (categoryOf(fastScore(board)) >= TWO_PAIR) return reject('unexplainable')
  if (holeStrength(hero, []) < HERO_PLAYABLE) return reject('one-sided')

  const rng = mulberry32((seed ^ 0x3c6e_f372) >>> 0)
  const flop: StreetAction = rng() < 0.5 ? 'bet' : 'check'
  let pot: number = STARTING_POTS[Math.floor(rng() * STARTING_POTS.length)]
  const line: DrillLineStep[] = []
  if (flop === 'bet') {
    const amount = roundBet(pot * FLOP_FRACTIONS[Math.floor(rng() * FLOP_FRACTIONS.length)])
    line.push({ street: 'flop', action: 'bet', amount, potBefore: pot })
    pot += 2 * amount
  } else {
    line.push({ street: 'flop', action: 'check', potBefore: pot })
  }
  line.push({ street: 'turn', action: 'check', potBefore: pot })

  const matches = matchTurn(hero, board, turnRange(hero, board, flop))
  if (matches.length === 0) return reject('one-sided')
  const bet = roundBet(pot * TURN_FRACTIONS[Math.floor(rng() * TURN_FRACTIONS.length)])
  const { typical, low, high } = turnVerdict(matches, bet, pot)
  const answer = turnAnswer({ typical, low, high })
  if (answer === null) return reject('ambiguous')
  const gap = Math.abs(typical.gain)
  if (answer === 'check' && gap > MAX_GAIN) return reject('one-sided')

  const shape: TurnShape =
    gap >= CLEAR_GAIN ? 'clear-turn' : gap >= CLOSE_GAIN ? 'close-turn' : 'thin-turn'
  const choices: DrillChoice[] = [
    { id: 'check', label: 'Check', cards: [], winning: answer === 'check' },
    { id: 'bet', label: `Bet ${formatChips(bet)}`, cards: [], winning: answer === 'bet' },
  ]
  const yours = describe(hero, board)
  return accept({
    kind: 'when-to-check',
    seed,
    board,
    choices,
    hands: [{ label: 'You', cards: hero, detail: `${yours[0].toUpperCase()}${yours.slice(1)}` }],
    line,
    turnBet: {
      pot,
      bet,
      folds: typical.folds,
      called: typical.called,
      gain: typical.gain * pot,
    },
    answer,
    settledBy: shape,
    difficulty: turnDifficulty(shape),
    explanation: turnReason(answer, typical),
  })
}

const percent = (share: number) => `${Math.round(share * 100)}%`

/** Why, out of the numbers that set the answer. Shared with the lesson. */
export function turnReason(answer: 'bet' | 'check', count: TurnCount): string {
  const called = percent(count.called)
  const folds = percent(count.folds)
  if (answer === 'check') {
    return `If they call you win only ${called} of the time, and they fold ${folds}. That is not enough, so check and see the last card free.`
  }
  return `You win ${called} of the time when they call, so worse hands are paying you. Bet.`
}
