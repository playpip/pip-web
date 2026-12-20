// A calculator spot as a link: `?h=AsAh&v=KdKc&b=Qs7d2c&o=3`.
//
// So an answer can be sent to somebody: the link reopens the calculator on
// the same cards and it works the same number out again. Nothing is stored
// and nothing identifies anybody; it is only the cards.
//
// Everything read from a link is checked, because a link is something a
// stranger typed. A card that is not a card, a card named twice, too many
// cards or a half-dealt board is dropped rather than shown.

import { type Card, RANKS, SUITS, cardToString } from './cards'
import { MAX_OPPONENTS } from './oddsQuote'

export interface OddsSpot {
  hole: Card[]
  /** The other hand, when the question is one hand against another. */
  villain: Card[]
  board: Card[]
  opponents: number
  /** True when asking about one named hand, even before it is filled in. */
  versus: boolean
}

export const EMPTY_SPOT: OddsSpot = {
  hole: [],
  villain: [],
  board: [],
  opponents: 1,
  versus: false,
}

const ranks: ReadonlySet<string> = new Set(RANKS)
const suits: ReadonlySet<string> = new Set(SUITS)

/** Cards from a run like `AsKd`, at most `max`, or none if any of it is wrong. */
function cardsFrom(run: string | null, max: number): Card[] {
  if (!run || run.length % 2 !== 0 || run.length > max * 2) return []
  const out: Card[] = []
  for (let i = 0; i < run.length; i += 2) {
    const rank = run[i].toUpperCase()
    const suit = run[i + 1].toLowerCase()
    if (!ranks.has(rank) || !suits.has(suit)) return []
    out.push({ rank, suit } as Card)
  }
  return out
}

/** The spot a query string describes. Never throws; a bad link is an empty calculator. */
export function parseSpot(search: string): OddsSpot {
  const params = new URLSearchParams(search)
  const hole = cardsFrom(params.get('h'), 2)
  const villain = cardsFrom(params.get('v'), 2)
  let board = cardsFrom(params.get('b'), 5)
  // A board is nothing, a flop, a turn or a river.
  if (board.length === 1 || board.length === 2) board = []
  const all = [...hole, ...villain, ...board].map(cardToString)
  if (new Set(all).size !== all.length) return EMPTY_SPOT
  const asked = Number(params.get('o'))
  const opponents =
    Number.isInteger(asked) && asked >= 1 && asked <= MAX_OPPONENTS ? asked : EMPTY_SPOT.opponents
  return { hole, villain, board, opponents, versus: params.has('v') }
}

/** The query string for a spot, without the `?`. Empty for an empty calculator. */
export function encodeSpot(spot: OddsSpot): string {
  const run = (cards: readonly Card[]) => cards.map(cardToString).join('')
  const params = new URLSearchParams()
  if (spot.hole.length) params.set('h', run(spot.hole))
  if (spot.versus) params.set('v', run(spot.villain))
  if (spot.board.length) params.set('b', run(spot.board))
  if (!spot.versus && spot.opponents !== EMPTY_SPOT.opponents)
    params.set('o', String(spot.opponents))
  return params.toString()
}
