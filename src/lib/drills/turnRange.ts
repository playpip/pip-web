import { type Card, RANKS, SUITS } from '@/lib/poker/cards'
import { holeStrength } from '@/lib/poker/range'
import { rankHoldem } from '@/lib/poker/rank7'
import {
  PLAYABLE,
  type StreetAction,
  cardKey,
  categoryOf,
  fastScore,
  hasSomething,
} from './riverRange'

// Bet the turn, or check it: what each is worth, with a card still to come.
//
// ./valueRange answers this on the river, where a hand that is ahead stays
// ahead. Here nothing is settled, so three things change, and they are the
// three things there are to learn about checking:
//
// - a hand that calls you can be behind and still win, and so can you;
// - a hand that folds had a chance, and folding it is worth that chance;
// - a check deals the next card for nothing.
//
// **The sum.** Bet B into a pot P, against each hand they could have, with e
// your share of the pot against it over every river (counted, not sampled):
//
//     EV(bet) − EV(check) =  B × Σ_calls (2e − 1)  +  P × Σ_folds (1 − e)
//                            −  Σ_raises (B + P × e)
//
// It is the river drill's line with e no longer 0 or 1, and a last term for
// being raised, where you are taken to fold: the bet is gone and so is your
// chance. **What it leaves out is the betting on the river**, which it treats as
// checked down. `pnpm turn-checks` plays the drill's spots out both ways at
// Pip's tables, river betting and all; what it found is in docs/poker-engine.md.
//
// **Who calls is measured** (`pnpm turn-calls`, 2026-12-28; 1,500 turns a room,
// the same bet made for the player in position whatever they held). How often
// each kind of hand puts chips in, raises included, and "share", the cut that,
// strongest first through this model's made hands, holds as many as did:
//
// | bet | room | made (share) | draws | nothing | raised |
// |---|---|---|---|---|---|
// | half the pot | Garage | 65% (0.91) | 36% | 24% | 1–10% |
// | | Casino | 57% (0.85) | 27% | 16% | 3–8% |
// | | Main Event | 65% (0.86) | 35% | 19% | 8–11% |
// | three-quarters | Garage | 60% (0.87) | 23% | 15% | 1–8% |
// | | Casino | 50% (0.82) | 19% | 11% | 5–10% |
// | | Main Event | 51% (0.77) | 20% | 16% | 6–12% |
// | the pot | Garage | 60% (0.88) | 18% | 10% | 1–8% |
// | | Casino | 45% (0.77) | 14% | 11% | 5–10% |
// | | Main Event | 43% (0.71) | 15% | 12% | 8–11% |
//
// So each size is a band, not a number, and the drill only asks a spot with the
// same answer everywhere in it.

/** One hand they could hold on the turn. */
export interface TurnCombo {
  hole: [Card, Card]
  score: number
  /** A pair or better with one of their own cards, a draw, or neither. */
  kind: 'made' | 'draw' | 'nothing'
}

/** Every starting hand they play, worked out once: it is the same for every spot. */
let played: { hole: [Card, Card]; keys: [string, string] }[] | null = null
function startingHands() {
  if (played) return played
  const deck = RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit })))
  played = deck.flatMap((a, i) =>
    deck.slice(i + 1).flatMap((b) => {
      const hole: [Card, Card] = [a, b]
      return holeStrength(hole, []) < PLAYABLE
        ? []
        : [{ hole, keys: [cardKey(a), cardKey(b)] as [string, string] }]
    }),
  )
  return played
}

/**
 * Every hand they could hold on this turn, given what they did on the flop: the
 * river model's own filters (`riverRange`), one card earlier.
 */
export function turnRange(
  hero: readonly Card[],
  board: readonly Card[],
  flop: StreetAction,
): TurnCombo[] {
  const dead = new Set([...hero, ...board].map(cardKey))
  const boardCategory = categoryOf(fastScore(board))
  const out: TurnCombo[] = []
  for (const { hole, keys } of startingHands()) {
    if (dead.has(keys[0]) || dead.has(keys[1])) continue
    if (flop === 'bet' && !hasSomething(hole, board.slice(0, 3))) continue
    const score = fastScore([...hole, ...board])
    const made = categoryOf(score) > boardCategory
    out.push({ hole, score, kind: made ? 'made' : hasSomething(hole, board) ? 'draw' : 'nothing' })
  }
  return out
}

/** One of their hands, with how often yours beats it once the river is out. */
export interface TurnMatch {
  score: number
  kind: TurnCombo['kind']
  /** Your share of the pot against it over every river, a tie a half. Exact. */
  e: number
}

/** Your hand against each of theirs, every river dealt. Made hands first, strongest first. */
export function matchTurn(
  hero: readonly Card[],
  board: readonly Card[],
  range: readonly TurnCombo[],
): TurnMatch[] {
  const dead = new Set([...hero, ...board].map(cardKey))
  const rivers = RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit })))
    .filter((card) => !dead.has(cardKey(card)))
    .map((card) => {
      const full = [...board, card]
      return { key: cardKey(card), full, mine: rankHoldem(hero, full) }
    })
  const out = range.map(({ hole, score, kind }) => {
    const [a, b] = [cardKey(hole[0]), cardKey(hole[1])]
    let won = 0
    let dealt = 0
    for (const { key, full, mine } of rivers) {
      if (key === a || key === b) continue
      dealt++
      const theirs = rankHoldem(hole, full)
      won += mine > theirs ? 1 : mine === theirs ? 0.5 : 0
    }
    return { score, kind, e: won / dealt }
  })
  const order = { made: 0, draw: 1, nothing: 2 }
  return out.sort((x, y) => order[x.kind] - order[y.kind] || y.score - x.score)
}

/** Who puts chips in against a turn bet: a cut of the made hands, a share of the rest. */
export interface TurnCalls {
  made: number
  draw: number
  nothing: number
  /** How often they raise instead, with anything. You are taken to fold. */
  raise: number
}

interface Band {
  /** Bets at or under this fraction of the pot take this band. */
  upTo: number
  tight: TurnCalls
  loose: TurnCalls
}

/** The measured band, by size. See the table at the top of the file. */
export const TURN_CALLS: readonly Band[] = [
  {
    upTo: 0.6,
    tight: { made: 0.8, draw: 0.2, nothing: 0.1, raise: 0 },
    loose: { made: 0.93, draw: 0.4, nothing: 0.25, raise: 0.1 },
  },
  {
    upTo: 0.85,
    tight: { made: 0.73, draw: 0.12, nothing: 0.05, raise: 0 },
    loose: { made: 0.9, draw: 0.28, nothing: 0.18, raise: 0.1 },
  },
  {
    upTo: Number.POSITIVE_INFINITY,
    tight: { made: 0.68, draw: 0.08, nothing: 0.03, raise: 0 },
    loose: { made: 0.9, draw: 0.22, nothing: 0.13, raise: 0.1 },
  },
]

export const turnBand = (fraction: number): Band =>
  TURN_CALLS.find((band) => fraction <= band.upTo) as Band

export interface TurnCount {
  /** How often they fold to the bet. */
  folds: number
  /** Your share of the pot against the hands that call. */
  called: number
  /** What betting is worth over checking, as a share of the pot. */
  gain: number
}

/** The bet against the check, at one set of calls. The line at the top of the file, term for term. */
export function turnCount(
  matches: readonly TurnMatch[],
  calls: TurnCalls,
  bet: number,
  pot: number,
): TurnCount {
  const made = matches.filter((m) => m.kind === 'made')
  const keep = Math.ceil(made.length * calls.made)
  let callers = 0
  let calledWon = 0
  let folded = 0
  let gain = 0
  matches.forEach((m, i) => {
    const p = m.kind === 'made' ? (i < keep ? 1 : 0) : calls[m.kind]
    callers += p
    calledWon += p * m.e
    folded += 1 - p
    const answered = p * bet * (2 * m.e - 1) + (1 - p) * pot * (1 - m.e)
    gain += (1 - calls.raise) * answered - calls.raise * (bet + pot * m.e)
  })
  return {
    folds: folded / matches.length,
    called: callers === 0 ? 0 : calledWon / callers,
    gain: gain / matches.length / pot,
  }
}

/** The typical count, and the least and most a bet is worth anywhere in the band. */
export function turnVerdict(
  matches: readonly TurnMatch[],
  bet: number,
  pot: number,
): { typical: TurnCount; low: number; high: number } {
  const { tight, loose } = turnBand(bet / pot)
  const between = (key: keyof TurnCalls, t: number) => tight[key] + (loose[key] - tight[key]) * t
  let low = Number.POSITIVE_INFINITY
  let high = Number.NEGATIVE_INFINITY
  for (const made of [0, 0.25, 0.5, 0.75, 1]) {
    for (const draw of [0, 1]) {
      for (const nothing of [0, 1]) {
        for (const raise of [0, 1]) {
          const { gain } = turnCount(
            matches,
            {
              made: between('made', made),
              draw: between('draw', draw),
              nothing: between('nothing', nothing),
              raise: between('raise', raise),
            },
            bet,
            pot,
          )
          low = Math.min(low, gain)
          high = Math.max(high, gain)
        }
      }
    }
  }
  const middle = {
    made: between('made', 0.5),
    draw: between('draw', 0.5),
    nothing: between('nothing', 0.5),
    raise: between('raise', 0.5),
  }
  return { typical: turnCount(matches, middle, bet, pot), low, high }
}
