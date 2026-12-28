import test from 'ava'
import { CHECK_PACK_ID, canPlayDrill, drillKind } from '@/config/drills'
import { lessonById } from '@/config/lessons'
import { drillAt, gradeDrill } from '@/lib/drills'
import { PACK_SIZE, dealPlanned, planPack } from '@/lib/drills/pack'
import { EASIEST_TURN, HARDEST_TURN } from '@/lib/drills/rating'
import { categoryOf, fastScore } from '@/lib/drills/riverRange'
import { kindDifficulty, spotLadder } from '@/lib/drills/standing'
import {
  TURN_CALLS,
  type TurnMatch,
  matchTurn,
  turnCount,
  turnRange,
  turnVerdict,
} from '@/lib/drills/turnRange'
import type { Drill } from '@/lib/drills/types'
import { BET_GAIN, BET_WINS, TURN_MARGIN, generateWhenToCheck } from '@/lib/drills/whenToCheck'
import { cardFromString, cardToString, mulberry32 } from '@/lib/poker/cards'
import { determineWinners } from '@/lib/poker/handEval'

// When to check. What has to hold: the share it quotes is the showdown's, dealt
// out by the solver a second way; the sum is the sum the file says it is; a bet
// is only right for the hands that earned it when played out; and neither
// button wins on its own.

const cards = (text: string) => text.split(' ').map(cardFromString)

const corpus: Drill[] = []
for (let seed = 1; corpus.length < 160; seed++) {
  const { drill } = generateWhenToCheck(seed * 7_919)
  if (drill) corpus.push(drill)
}

test('the share against a hand is every river, by the solver', (t) => {
  const hero = cards('9c 8c')
  const board = cards('Ks 9h 4d 2s')
  const range = turnRange(hero, board, 'bet')
  const wanted = [range[3], range[Math.floor(range.length / 2)], range[range.length - 2]]
  for (const combo of wanted) {
    const [match] = matchTurn(hero, board, [combo])
    const dead = new Set([...hero, ...board, ...combo.hole].map(cardToString))
    let won = 0
    let dealt = 0
    for (const rank of '23456789TJQKA') {
      for (const suit of 'cdhs') {
        if (dead.has(`${rank}${suit}`)) continue
        dealt++
        const { winners } = determineWinners(
          [
            { id: 'you', hole: hero },
            { id: 'them', hole: combo.hole },
          ],
          [...board, cardFromString(`${rank}${suit}`)],
        )
        if (winners.includes('you')) won += 1 / winners.length
      }
    }
    t.is(dealt, 44)
    t.true(Math.abs(match.e - won / dealt) < 1e-9, combo.hole.map(cardToString).join(''))
  }
})

test('the sum is the one written down', (t) => {
  const matches: TurnMatch[] = [
    { score: 9, kind: 'made', e: 0.2 },
    { score: 8, kind: 'made', e: 0.9 },
    { score: 1, kind: 'draw', e: 0.7 },
    { score: 0, kind: 'nothing', e: 0.8 },
  ]
  // The better made hand calls; everything else folds. Bet 50 into 100.
  const calls = { made: 0.5, draw: 0, nothing: 0, raise: 0 }
  const plain = turnCount(matches, calls, 50, 100)
  t.is(plain.folds, 0.75)
  t.is(plain.called, 0.2)
  const worth = 50 * (2 * 0.2 - 1) + 100 * (0.1 + 0.3 + 0.2)
  t.true(Math.abs(plain.gain - worth / 4 / 100) < 1e-9)
  // Raised every time: the bet is gone, and so is every chance you had.
  const raised = turnCount(matches, { ...calls, raise: 1 }, 50, 100)
  t.true(Math.abs(raised.gain - -(4 * 50 + 100 * 2.6) / 4 / 100) < 1e-9)
})

test('a bigger bet is called by no more, and every band is the right way round', (t) => {
  for (const [i, band] of TURN_CALLS.entries()) {
    for (const key of ['made', 'draw', 'nothing', 'raise'] as const) {
      t.true(band.tight[key] < band.loose[key], `${band.upTo} ${key}`)
      if (i > 0) t.true(band.tight[key] <= TURN_CALLS[i - 1].tight[key], `${band.upTo} ${key}`)
    }
  }
})

test('every answer holds across the band, and a bet wins four calls in five', (t) => {
  for (const drill of corpus) {
    const hero = drill.hands?.[0].cards ?? []
    const { bet, pot, called } = drill.turnBet as NonNullable<Drill['turnBet']>
    const flop = drill.line?.[0].action as 'bet' | 'check'
    const verdict = turnVerdict(
      matchTurn(hero, drill.board, turnRange(hero, drill.board, flop)),
      bet,
      pot,
    )
    if (drill.answer === 'bet') {
      t.true(verdict.typical.gain >= BET_GAIN, `seed ${drill.seed}`)
      t.true(verdict.low >= TURN_MARGIN && called >= BET_WINS, `seed ${drill.seed}`)
    } else {
      t.true(verdict.high <= -TURN_MARGIN, `seed ${drill.seed}`)
      t.true(called < 0.5, `seed ${drill.seed}: a check that wins when called`)
    }
    t.true(gradeDrill(drill, drill.answer).correct)
    t.regex(drill.explanation, drill.answer === 'bet' ? /Bet\.$/ : /last card free\.$/)
    t.true(drill.explanation.includes(`${Math.round(called * 100)}%`))
  }
})

test('every rung is dealt both ways, so no rung gives its answer away', (t) => {
  for (const { settledBy } of spotLadder(CHECK_PACK_ID) ?? []) {
    const answers = new Set(corpus.filter((d) => d.settledBy === settledBy).map((d) => d.answer))
    t.is(answers.size, 2, settledBy)
  }
})

test('checks are asked with a pair as well as with nothing', (t) => {
  const made = corpus.filter((d) => {
    const hero = d.hands?.[0].cards ?? []
    return (
      d.answer === 'check' &&
      categoryOf(fastScore([...hero, ...d.board])) > categoryOf(fastScore(d.board))
    )
  }).length
  const checks = corpus.filter((d) => d.answer === 'check').length
  t.true(made > checks * 0.2 && made < checks * 0.9, `${made} of ${checks}`)
})

test('neither button wins on its own', (t) => {
  const bets = corpus.filter((d) => d.answer === 'bet').length / corpus.length
  t.true(bets > 0.25 && bets < 0.6, `bet share ${bets.toFixed(2)}`)
  const rng = mulberry32(3)
  let seed = 1
  for (const aim of [EASIEST_TURN, HARDEST_TURN]) {
    let off = 0
    for (const want of planPack<'bet' | 'check'>('bet', 'check', rng)) {
      if (dealPlanned(CHECK_PACK_ID, want, aim, () => seed++ * 7_919).answer !== want) off++
    }
    t.true(off <= PACK_SIZE * 0.2, `aim ${aim}: ${off} off the plan`)
  }
})

test('the ladder climbs, the seed is the spot, and the lesson hands into it', (t) => {
  const ratings = (spotLadder(CHECK_PACK_ID) ?? []).map((s) => s.rating)
  t.deepEqual(
    ratings,
    [...ratings].sort((a, b) => a - b),
  )
  t.true(kindDifficulty(CHECK_PACK_ID) >= kindDifficulty('bet-or-check'))
  t.deepEqual(drillAt(CHECK_PACK_ID, corpus[0].seed), generateWhenToCheck(corpus[0].seed))
  t.is(lessonById('when-to-check').practice, CHECK_PACK_ID)
  const kind = drillKind(CHECK_PACK_ID)
  t.true(kind.membersOnly)
  t.false(canPlayDrill(kind, false))
  t.is(kind.boardCards, 4)
})
