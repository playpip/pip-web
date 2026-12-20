// "Does a flush beat a straight?" and the questions like it.
//
// /learn/hand-rankings was shown in search 2,791 times in the three months to
// December 2026, at an average of thirtieth, and what people typed was rarely
// "poker hand rankings": it was one hand against another, or which hand is the
// highest. The page answered all of them, in a table the reader had to work
// out the answer from. These are the answers, each a question as it is typed.
//
// **Nothing here is written by hand except which pairs to ask about.** Who
// wins is the order of `HAND_FREQUENCIES`, and the reason is the five-card
// counts in it, so an answer cannot disagree with the ranking table above it
// on the page. `tests/beats.test.ts` holds that.

import { FIVE_CARD_HANDS, HAND_FREQUENCIES, type HandFrequency } from './handFrequencies'

/** The pairs people ask about, by the hands' names in `HAND_FREQUENCIES`. */
export const ASKED_PAIRS: readonly (readonly [string, string])[] = [
  ['Flush', 'Straight'],
  ['Full house', 'Flush'],
  ['Three of a kind', 'Two pair'],
  ['Straight', 'Three of a kind'],
  ['Four of a kind', 'Full house'],
  ['Straight flush', 'Four of a kind'],
  ['Two pair', 'One pair'],
]

export interface Answer {
  q: string
  a: string
}

const byName = (name: string): HandFrequency => {
  const hand = HAND_FREQUENCIES.find((h) => h.hand === name)
  if (!hand) throw new Error(`No hand called ${name} in HAND_FREQUENCIES`)
  return hand
}

const a = (hand: string) => `a ${hand.toLowerCase()}`
const count = (n: number) => n.toLocaleString('en-GB')

/** One "does X beat Y" answer, from the ranking and the counts. */
export function beatsAnswer(first: string, second: string): Answer {
  const x = byName(first)
  const y = byName(second)
  const [winner, loser] = x.n < y.n ? [x, y] : [y, x]
  const yes = winner === x
  const total = count(FIVE_CARD_HANDS)
  const start = yes
    ? `Yes. ${a(x.hand).replace(/^a/, 'A')} beats ${a(y.hand)}.`
    : `No. ${a(y.hand).replace(/^a/, 'A')} beats ${a(x.hand)}.`
  return {
    q: `Does ${a(x.hand)} beat ${a(y.hand)}?`,
    a: `${start} It is the rarer hand: of the ${total} five-card hands, ${count(winner.five)} are ${a(winner.hand)} and ${count(loser.five)} are ${a(loser.hand)}.`,
  }
}

/** Every answer the page gives, in the order it gives them. */
export function beatsAnswers(): Answer[] {
  const top = HAND_FREQUENCIES[0]
  const second = HAND_FREQUENCIES[1]
  const bottom = HAND_FREQUENCIES[HAND_FREQUENCIES.length - 1]
  return [
    {
      q: 'What is the highest hand in Texas Hold’em?',
      a: `${a(top.hand).replace(/^a/, 'A')}: ace, king, queen, jack and ten of one suit. It is the top ${second.hand.toLowerCase()} with a name of its own, and nothing beats it. There are ${count(top.five)} of them in ${count(FIVE_CARD_HANDS)} five-card hands, one per suit, and no suit outranks another, so two of them would split the pot.`,
    },
    ...ASKED_PAIRS.map(([x, y]) => beatsAnswer(x, y)),
    {
      q: 'What is the lowest hand in poker?',
      a: `${bottom.hand}: five cards with no pair, no straight and no flush. Its strength is its highest card, then the next, so ace-high beats king-high.`,
    },
  ]
}
