// One hand against another: "aces against kings".
//
// The calculator quoted a hand against random opponents (`oddsQuote.ts`), and
// the thing people type is two named hands. This is the same runner shape for
// that question, so the screen draws either with one readout.
//
// **Exact wherever exact is affordable.** With a flop down there are 990
// run-outs, with a turn 44, with a river one, and every one is dealt. Before
// the flop there are 1,712,304 boards, so it samples `SAMPLE_TARGET` of them
// and says so through `exact` and the band, as the other runner does.
//
// Pure and deterministic given an rng, like the rest of `lib/poker`.

import { type Card, type Rng, cardToString, createDeck } from './cards'
import { determineWinners } from './handEval'
import {
  type OddsQuote,
  type OddsRunner,
  SAMPLE_TARGET,
  combinations,
  sampleBand,
} from './oddsQuote'

export interface MatchInput {
  /** Exactly two. */
  hole: readonly Card[]
  /** The other hand: exactly two. */
  villain: readonly Card[]
  /** 0, 3, 4 or 5 cards. */
  community?: readonly Card[]
}

/** The cards neither hand nor the board holds. */
function unseen(input: MatchInput): Card[] {
  const known = new Set(
    [...input.hole, ...input.villain, ...(input.community ?? [])].map(cardToString),
  )
  return createDeck().filter((card) => !known.has(cardToString(card)))
}

/** How many boards finish this spot. */
export function matchRunouts(input: MatchInput): number {
  const toCome = 5 - (input.community?.length ?? 0)
  return combinations(unseen(input).length, toCome)
}

/** Whether every run-out is dealt: anything with a flop down. */
export function matchIsExact(input: MatchInput): boolean {
  return (input.community?.length ?? 0) >= 3
}

/** The hero's share of one finished board: 1, a half, or nothing. */
function share(input: MatchInput, board: readonly Card[]): number {
  const { winners } = determineWinners(
    [
      { id: 'hero', hole: [...input.hole] },
      { id: 'them', hole: [...input.villain] },
    ],
    board,
  )
  if (!winners.includes('hero')) return 0
  return 1 / winners.length
}

function* everyRunout(input: MatchInput): Generator<number> {
  const board = [...(input.community ?? [])]
  const rest = unseen(input)
  const toCome = 5 - board.length
  if (toCome === 0) {
    yield share(input, board)
    return
  }
  if (toCome === 1) {
    for (const card of rest) yield share(input, [...board, card])
    return
  }
  for (let i = 0; i < rest.length; i++) {
    for (let j = i + 1; j < rest.length; j++) yield share(input, [...board, rest[i], rest[j]])
  }
}

export function createMatchRunner(
  input: MatchInput,
  opts: { rng?: Rng; target?: number } = {},
): OddsRunner {
  const exact = matchIsExact(input)
  const total = exact ? matchRunouts(input) : (opts.target ?? SAMPLE_TARGET)
  const rng = opts.rng ?? Math.random
  const runouts = exact ? everyRunout(input) : null
  const pool = exact ? [] : unseen(input)
  const board = [...(input.community ?? [])]
  const toCome = 5 - board.length

  let done = 0
  let wins = 0
  let ties = 0
  let potShare = 0

  const count = (s: number) => {
    if (s === 1) wins++
    else if (s > 0) ties++
    potShare += s
    done++
  }

  const quoteNow = (): OddsQuote | null => {
    if (done === 0) return null
    if (exact && done < total) return null
    const equity = potShare / done
    return {
      win: wins / done,
      tie: ties / done,
      equity,
      showdowns: done,
      exact,
      band: exact ? 0 : sampleBand(equity, done),
    }
  }

  return {
    exact,
    total,
    get done() {
      return done
    },
    get finished() {
      return done >= total
    },
    get quote() {
      return quoteNow()
    },
    step(budget: number): number {
      const want = Math.max(0, Math.min(Math.floor(budget), total - done))
      let ran = 0
      if (runouts) {
        while (ran < want) {
          const next = runouts.next()
          if (next.done) break
          count(next.value)
          ran++
        }
        return ran
      }
      for (; ran < want; ran++) {
        // A partial Fisher-Yates over the head of the pool: `toCome` swaps,
        // because the tail is never looked at.
        for (let i = 0; i < toCome; i++) {
          const j = i + Math.floor(rng() * (pool.length - i))
          ;[pool[i], pool[j]] = [pool[j], pool[i]]
        }
        count(share(input, [...board, ...pool.slice(0, toCome)]))
      }
      return ran
    },
  }
}
