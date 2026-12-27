import test from 'ava'
import { FACING_PACK_ID, canPlayDrill, drillKind } from '@/config/drills'
import {
  FACING_SPOTS,
  type FacingFrom,
  type RaisedFrom,
  facingAnswer,
  facingFrom,
  facingLists,
  raisedFrom,
  raisingHands,
  tooClose,
} from '@/config/facingRaise'
import { holeKey } from '@/config/handNames'
import { HAND_BANDS, comboCount } from '@/config/startingHands'
import { drillAt, gradeDrill } from '@/lib/drills'
import {
  facingActions,
  facingVerdict,
  generateFacingRaise,
  reraiseTo,
} from '@/lib/drills/facingRaise'
import { PACK_SIZE, dealPlanned, shuffled } from '@/lib/drills/pack'
import { EASIEST_FACING, HARDEST_FACING } from '@/lib/drills/rating'
import { kindDifficulty, spotLadder } from '@/lib/drills/standing'
import type { Drill } from '@/lib/drills/types'
import { playActions, sceneState } from '@/lib/lessons/scene'
import { type Card, RANKS, SUITS, mulberry32 } from '@/lib/poker/cards'
import { rankHoldem } from '@/lib/poker/rank7'

// Facing a raise. What this file holds: the chart is sound against the hands the
// opening chart says are being raised; the pack answers from it and says so; no
// one button wins; and what was too close to call is never asked.

const CUTS: [RaisedFrom, FacingFrom][] = [
  ['early', 'position'],
  ['early', 'bigBlind'],
  ['late', 'position'],
  ['late', 'bigBlind'],
]

const corpus: Drill[] = []
for (let seed = 1; corpus.length < 600; seed++) {
  const { drill } = generateFacingRaise(seed)
  if (drill) corpus.push(drill)
}
const handOf = (drill: Drill) => holeKey(drill.hands?.[0].cards ?? []) ?? ''

/** Every way to hold a hand. */
function combos(hand: string): [Card, Card][] {
  const out: [Card, Card][] = []
  const [a, b] = [hand[0], hand[1]] as [Card['rank'], Card['rank']]
  SUITS.forEach((s, i) => {
    SUITS.forEach((u, j) => {
      const fits = a === b ? i < j : hand.endsWith('s') ? i === j : i !== j
      if (fits)
        out.push([
          { rank: a, suit: s },
          { rank: b, suit: u },
        ])
    })
  })
  return out
}

const key = (c: Card) => RANKS.indexOf(c.rank) * 4 + SUITS.indexOf(c.suit)

/** How often `hand` beats the hands in `range`, by dealing them out. */
function against(hand: string, range: readonly string[], deals = 1_500): number {
  const rng = mulberry32(7)
  const mine = combos(hand)
  const theirs = range.flatMap(combos)
  let won = 0
  for (let n = 0; n < deals; ) {
    const hero = mine[Math.floor(rng() * mine.length)]
    const villain = theirs[Math.floor(rng() * theirs.length)]
    const used = new Set([...hero, ...villain].map(key))
    if (used.size < 4) continue
    const board: Card[] = []
    while (board.length < 5) {
      const card = { rank: RANKS[Math.floor(rng() * 13)], suit: SUITS[Math.floor(rng() * 4)] }
      if (used.has(key(card))) continue
      used.add(key(card))
      board.push(card)
    }
    const diff = rankHoldem(hero, board) - rankHoldem(villain, board)
    won += diff > 0 ? 1 : diff === 0 ? 0.5 : 0
    n++
  }
  return won / deals
}

test('combos are counted the way the opening chart counts them', (t) => {
  for (const hand of ['AA', 'AKs', 'AKo']) t.is(combos(hand).length, comboCount(hand))
})

test('every re-raise is ahead of the hands that were raised', (t) => {
  for (const [from, you] of CUTS) {
    const range = raisingHands(from === 'early' ? 'utg' : 'co')
    for (const hand of facingLists(from, you).raise) {
      const share = against(hand, range)
      t.true(share > 0.5, `${hand} against a ${from} raise: ${share.toFixed(2)}`)
    }
  }
})

test('every call wins more often than the pot asks for', (t) => {
  // In position 2.5 to win 4; from the big blind 1.5 to win 4.
  const price = { position: 2.5 / 6.5, bigBlind: 1.5 / 5.5 }
  for (const [from, you] of CUTS) {
    const range = raisingHands(from === 'early' ? 'mp' : 'co')
    for (const hand of facingLists(from, you).call) {
      const share = against(hand, range)
      // Three points of room for the deals.
      t.true(share > price[you] - 0.03, `${hand} from ${you}, ${from}: ${share.toFixed(2)}`)
    }
  }
})

test('the chart is one chart: no hand twice, nothing nobody would raise, and wider where it should be', (t) => {
  for (const [from, you] of CUTS) {
    const { raise, call } = facingLists(from, you)
    const all = [...raise, ...call]
    t.is(new Set(all).size, all.length, `${from}/${you} lists a hand twice`)
    for (const hand of all) t.truthy(HAND_BANDS[hand], `${hand} is on no opening chart`)
  }
  const played = (from: RaisedFrom, you: FacingFrom) => {
    const { raise, call } = facingLists(from, you)
    return [...raise, ...call]
  }
  // Against a late raise you play everything you play against an early one.
  for (const you of ['position', 'bigBlind'] as const) {
    for (const hand of played('early', you)) t.true(played('late', you).includes(hand), hand)
  }
  // And from the big blind, everything you play in position.
  for (const from of ['early', 'late'] as const) {
    for (const hand of played(from, 'position'))
      t.true(played(from, 'bigBlind').includes(hand), hand)
  }
})

test('every answer is the chart’s, and the sentence ends in it', (t) => {
  const ends = { raise: /re-raise\.$/, call: /so call\.$/, fold: /so fold\.$/ }
  for (const drill of corpus) {
    const { raiser, seat } = drill as Drill & (typeof FACING_SPOTS)[number]
    const answer = facingAnswer(raiser, seat, handOf(drill))
    t.is(drill.answer, answer)
    t.true(gradeDrill(drill, answer).correct)
    t.is(drill.choices.filter((c) => c.winning).length, 1)
    t.is(drill.explanation, facingVerdict(raiser, seat, handOf(drill)))
    t.regex(drill.explanation, ends[answer])
  }
})

test('what was too close to call is never asked, and nor is the small blind', (t) => {
  t.true(tooClose('co', 'btn', 'K6s'))
  t.false(tooClose('co', 'btn', 'A5o'))
  for (const drill of corpus) {
    const { raiser, seat } = drill as Drill & (typeof FACING_SPOTS)[number]
    t.false(tooClose(raiser, seat, handOf(drill)), `${handOf(drill)} ${raiser} ${seat}`)
    t.not(drill.seat, 'sb')
  }
})

test('every spot is a legal hand: the raise reaches you, and each answer can be played', (t) => {
  for (const { raiser, seat } of FACING_SPOTS) {
    const hero = ['As', 'Kd'] as const
    const state = sceneState({ heroSeat: seat, hero, actions: facingActions(raiser, seat) }, 3)
    t.is(state.players[state.toActIndex].id, seat)
    t.notThrows(() => playActions(state, [{ seat, type: 'fold' }]))
    t.notThrows(() => playActions(state, [{ seat, type: 'call' }]))
    t.notThrows(() => playActions(state, [{ seat, type: 'raise', to: reraiseTo(seat) }]))
    t.truthy(raisedFrom(raiser) && facingFrom(seat))
  }
})

test('no button wins on its own: a pack is four, three and three', (t) => {
  const rng = mulberry32(4)
  const plan = ['fold', 'fold', 'fold', 'fold', 'call', 'call', 'call', 'raise', 'raise', 'raise']
  let seed = 1
  let off = 0
  for (const aim of [EASIEST_FACING, 1040, HARDEST_FACING]) {
    for (let p = 0; p < 20; p++) {
      const wanted = shuffled(plan, rng)
      t.is(wanted.length, PACK_SIZE)
      const dealt = wanted.map((want) =>
        dealPlanned(FACING_PACK_ID, want, aim, () => seed++ * 7_919),
      )
      off += dealt.filter((d, i) => d.answer !== wanted[i]).length
    }
  }
  t.true(off <= 12, `${off} of 600 spots did not have the answer the pack asked for`)
})

test('the ladder climbs, and every rung is dealt with more than one answer', (t) => {
  const ladder = spotLadder(FACING_PACK_ID) ?? []
  t.is(ladder.length, 3)
  t.deepEqual(
    ladder.map((s) => s.rating),
    ladder.map((s) => s.rating).sort((a, b) => a - b),
  )
  t.true(kindDifficulty(FACING_PACK_ID) > kindDifficulty('open-or-fold'))
  for (const { settledBy } of ladder) {
    const answers = new Set(corpus.filter((d) => d.settledBy === settledBy).map((d) => d.answer))
    t.true(answers.size > 1, `${settledBy} is always ${[...answers].join()}`)
  }
})

test('the same seed is the same spot, and it is the membership’s', (t) => {
  t.deepEqual(drillAt(FACING_PACK_ID, 42), generateFacingRaise(42))
  const kind = drillKind(FACING_PACK_ID)
  t.true(kind.membersOnly)
  t.false(canPlayDrill(kind, false))
  t.is(kind.boardCards, 0)
})
