import test from 'ava'
import {
  barrelledEveryStreet,
  checkRaised,
  lineOf,
  preflopAggressor,
  streetIsUnbet,
} from '@/lib/poker/ai/line'
import { decideAction, HABITS, type AiProfile } from '@/lib/poker/ai/policy'
import { createTableMemory, foldiness, observeAction } from '@/lib/poker/ai/memory'
import { mulberry32 } from '@/lib/poker/cards'
import { applyAction, type HandState, startHand } from '@/lib/poker/engine'
import { CAST, profileFor } from '@/config/cast'
import { venueById } from '@/config/venues'

const seats = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `p${i}`, stack: 1000 }))

/** Heads-up: p0 is the button and small blind, p1 the big blind. */
function headsUp(seed = 1): HandState {
  return startHand({
    seats: seats(2),
    buttonIndex: 0,
    smallBlind: 5,
    bigBlind: 10,
    rng: mulberry32(seed),
  })
}

test('the engine logs every action, and no blinds', (t) => {
  let s = headsUp()
  t.deepEqual(lineOf(s), [])
  s = applyAction(s, { type: 'raise', amount: 30 })
  s = applyAction(s, { type: 'call' })
  t.deepEqual(
    lineOf(s).map((a) => [a.playerId, a.street, a.type, a.to]),
    [
      ['p0', 'preflop', 'raise', 30],
      ['p1', 'preflop', 'call', 30],
    ],
  )
})

test('a hand saved without a log reads as an empty one', (t) => {
  const s = { ...headsUp(), actions: undefined } as unknown as HandState
  t.deepEqual(lineOf(s), [])
  t.is(preflopAggressor(s), null)
})

test('the line reads the preflop raiser, a check-raise, and a story', (t) => {
  let s = headsUp()
  s = applyAction(s, { type: 'raise', amount: 30 })
  s = applyAction(s, { type: 'call' })
  t.is(preflopAggressor(s), 'p0')
  // Flop: the big blind checks, the raiser bets, the big blind raises.
  t.true(streetIsUnbet(s))
  s = applyAction(s, { type: 'check' })
  s = applyAction(s, { type: 'bet', amount: 40 })
  t.false(streetIsUnbet(s))
  s = applyAction(s, { type: 'raise', amount: 120 })
  t.true(checkRaised(s, 'p1'))
  t.false(checkRaised(s, 'p0'))
  s = applyAction(s, { type: 'call' })
  // Turn: both bet the flop, so both have led every street before this one.
  t.is(s.street, 'turn')
  t.true(barrelledEveryStreet(s, 'p1'))
  s = applyAction(s, { type: 'check' })
  s = applyAction(s, { type: 'check' })
  // River: nobody bet the turn, so nobody has a story to finish.
  t.is(s.street, 'river')
  t.false(barrelledEveryStreet(s, 'p0'))
  t.false(barrelledEveryStreet(s, 'p1'))
})

test('the table reads who folds to bets', (t) => {
  const memory = createTableMemory()
  for (let seed = 0; seed < 30; seed++) {
    let s = headsUp(seed)
    s = applyAction(s, { type: 'raise', amount: 30 })
    observeAction(memory, s, { type: 'fold' })
  }
  t.true(foldiness(memory, 'p1') > 1.2)
  t.is(foldiness(memory, 'nobody'), 1)
})

test('a full-skill seat first in raises or folds, never limps', (t) => {
  const ai: AiProfile = { ...venueById('mainevent')!.ai, iterations: 100 }
  const rng = mulberry32(3)
  let opens = 0
  // Under the gun opens about 8% at The Main Event, so 400 hands expect ~30.
  for (let seed = 0; seed < 400; seed++) {
    let s = startHand({
      seats: seats(6),
      buttonIndex: seed % 6,
      smallBlind: 5,
      bigBlind: 10,
      rng: mulberry32(seed),
    })
    const first = decideAction(s, ai, rng)
    t.not(first.type, 'call', 'a limp from the first seat in')
    if (first.type === 'raise') opens++
    s = applyAction(s, first)
  }
  t.true(opens > 15, `opened ${opens} of 400`)
})

test('the button opens more hands than under the gun', (t) => {
  const ai: AiProfile = { ...venueById('mainevent')!.ai, iterations: 100 }
  const openRate = (seatsFolded: number) => {
    const rng = mulberry32(8)
    let opens = 0
    for (let seed = 0; seed < 400; seed++) {
      let s = startHand({
        seats: seats(6),
        buttonIndex: 0,
        smallBlind: 5,
        bigBlind: 10,
        rng: mulberry32(seed),
      })
      for (let i = 0; i < seatsFolded; i++) s = applyAction(s, { type: 'fold' })
      if (decideAction(s, ai, rng).type === 'raise') opens++
    }
    return opens
  }
  // Under the gun is first to act; three folds puts the action on the button.
  t.true(openRate(3) > openRate(0))
})

test('every character habit is a real one, and characters carry it to the table', (t) => {
  const withHabit = CAST.filter((ch) => ch.habit)
  t.true(withHabit.length >= 4)
  for (const ch of withHabit) {
    t.true((HABITS as readonly string[]).includes(ch.habit!), ch.id)
    t.is(profileFor(venueById('cardroom')!, ch).habit, ch.habit)
  }
})

test('the caller calls a flop bet more often than the same profile without the habit', (t) => {
  const base: AiProfile = { ...venueById('cardroom')!.ai, iterations: 150 }
  const calls = (profile: AiProfile) => {
    const rng = mulberry32(5)
    let n = 0
    for (let seed = 0; seed < 200; seed++) {
      let s = headsUp(seed)
      s = applyAction(s, { type: 'raise', amount: 30 })
      s = applyAction(s, { type: 'call' })
      s = applyAction(s, { type: 'check' })
      s = applyAction(s, { type: 'bet', amount: 40 })
      if (decideAction(s, profile, rng).type !== 'fold') n++
    }
    return n
  }
  t.true(calls({ ...base, habit: 'caller' }) > calls(base))
})

// --- styles ------------------------------------------------------------------
// Each is compared with the same profile without it, over the same deals.

const PRO: AiProfile = { ...venueById('mainevent')!.ai, iterations: 150 }

/** What the big blind does over `n` deals once `line` has been played from a fresh hand. */
function decisions(
  profile: AiProfile,
  line: (s: HandState) => HandState | null,
  n = 300,
  memory = createTableMemory(),
) {
  const rng = mulberry32(9)
  const out: ReturnType<typeof decideAction>[] = []
  for (let seed = 0; seed < n; seed++) {
    const s = line(headsUp(seed))
    if (s) out.push(decideAction(s, profile, rng, memory))
  }
  return out
}
const count = (actions: { type: string }[], type: string) =>
  actions.filter((a) => a.type === type).length
const meanBet = (actions: { type: string; amount?: number }[]) => {
  const bets = actions.filter((a) => a.type === 'bet' || a.type === 'raise')
  return bets.reduce((sum, a) => sum + (a.amount ?? 0), 0) / Math.max(1, bets.length)
}

/** The button opens and the big blind is to answer. */
const facingOpen = (s: HandState) => applyAction(s, { type: 'raise', amount: 25 })
/** A raised pot checked to the big blind's turn on the given street. */
const checkedTo = (street: 'flop' | 'turn') => (s: HandState) => {
  s = applyAction(s, { type: 'raise', amount: 25 })
  s = applyAction(s, { type: 'call' })
  if (street === 'turn') {
    s = applyAction(s, { type: 'check' })
    s = applyAction(s, { type: 'check' })
  }
  return s.street === street ? s : null
}
/** The big blind checks the flop and the button bets. */
const checkedAndBet = (s: HandState) => {
  s = applyAction(s, { type: 'raise', amount: 25 })
  s = applyAction(s, { type: 'call' })
  s = applyAction(s, { type: 'check' })
  return applyAction(s, { type: 'bet', amount: 30 })
}

test('a seat without a style decides exactly what it always did', (t) => {
  // The styles are multipliers of exactly 1 without one, and draw nothing.
  const plain = decisions(PRO, checkedTo('flop'), 120)
  t.deepEqual(decisions({ ...PRO, habit: undefined }, checkedTo('flop'), 120), plain)
})

test('the three-bettor re-raises an open more often, on both AIs', (t) => {
  const ranged = { fastShowdown: true, preflopRanges: true }
  for (const base of [PRO, { ...PRO, experiment: ranged }]) {
    const plain = count(decisions(base, facingOpen), 'raise')
    const styled = count(decisions({ ...base, habit: 'threeBettor' }, facingOpen), 'raise')
    t.true(styled > plain * 1.2, `${styled} against ${plain}`)
  }
})

test('the small-ball player bets smaller, and the overbettor bigger on the turn only', (t) => {
  const flop = meanBet(decisions(PRO, checkedTo('flop')))
  t.true(meanBet(decisions({ ...PRO, habit: 'smallBall' }, checkedTo('flop'))) < flop * 0.8)
  t.is(meanBet(decisions({ ...PRO, habit: 'overbettor' }, checkedTo('flop'))), flop)
  const turn = meanBet(decisions(PRO, checkedTo('turn')))
  t.true(meanBet(decisions({ ...PRO, habit: 'overbettor' }, checkedTo('turn'))) > turn * 1.3)
})

test('the check-raiser raises a bet it checked to more often', (t) => {
  const plain = count(decisions(PRO, checkedAndBet), 'raise')
  const styled = count(decisions({ ...PRO, habit: 'checkRaiser' }, checkedAndBet), 'raise')
  t.true(styled > plain * 1.3, `${styled} against ${plain}`)
})

test('the shifter bluffs against its own image, and only it does', (t) => {
  // The table's memory of p1 itself: seen betting everything, or almost never.
  const seen = (hits: number) => {
    const memory = createTableMemory()
    memory.players.p1 = {
      preflopRaise: { hits: 0, chances: 0 },
      postflopAggression: { hits, chances: 60 },
      foldToBet: { hits: 0, chances: 0 },
    }
    return memory
  }
  const bets = (profile: AiProfile, hits: number) =>
    count(decisions(profile, checkedTo('turn'), 400, seen(hits)), 'bet')
  const shifter: AiProfile = { ...PRO, bluff: 0.3, habit: 'shifter' }
  const wild = bets(shifter, 50)
  const honest = bets(shifter, 4)
  t.true(honest > wild * 1.15, `${honest} bets when seen honest, ${wild} when seen wild`)
  // Anybody else plays the same hand the same way whatever they have shown.
  const plain: AiProfile = { ...PRO, bluff: 0.3 }
  t.is(bets(plain, 50), bets(plain, 4))
})
