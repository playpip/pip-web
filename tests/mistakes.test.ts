import test from 'ava'
import { heroDecision, scoreDecisions } from '@/lib/coach'
import type { HandEvent, HandRecord } from '@/lib/handRecord'
import {
  DECK_MAX,
  type MistakeCard,
  WAITS,
  addMistake,
  answerCard,
  dayAfter,
  nextReady,
  readyCards,
} from '@/lib/mistakes/deck'
import {
  type MistakeSpot,
  answersFor,
  holeOf,
  isRight,
  mistakeIn,
  moveEvent,
  sessionMistakes,
  toCall,
  variantOf,
} from '@/lib/mistakes/spot'
import { cardToString, mulberry32 } from '@/lib/poker/cards'
import {
  type Action,
  applyAction,
  isHandComplete,
  legalActions,
  potSize,
  startHand,
} from '@/lib/poker/engine'
import { gradeDecision, isGraded } from '@/lib/review/grade'
import { HERO_ID, handStateAt } from '@/lib/review/handState'
import { buildHeroMoves, heroMoveLine } from '@/lib/review/heroMove'
import type { ReviewHand } from '@/lib/review/types'

// Your mistakes, played again (docs/review.md). What has to hold: the question
// carries nothing the player could not see, the answer is the review's own, a
// changed hand is still the same question, and the deck cannot become a debt.

const avatar = { seed: 'x', backgroundColor: 'b6e3f4' }

/**
 * A real hand, recorded and graded as the store does it. Everybody moves at
 * random, which makes plenty of mistakes.
 */
function play(seed: number, depth: number): ReviewHand {
  const rng = mulberry32(seed)
  const seats = Array.from({ length: 4 }, (_, i) => ({
    id: i === 1 ? HERO_ID : `ai${i}`,
    name: i === 1 ? 'You' : `P${i}`,
    stack: depth * 20,
  }))
  let state = startHand({ seats, buttonIndex: seed % 4, smallBlind: 10, bigBlind: 20, rng })
  const map = (of: 'stack' | 'committedThisStreet') =>
    Object.fromEntries(state.players.map((p) => [p.id, p[of]]))
  const start = { stacks: map('stack'), committed: map('committedThisStreet'), pot: potSize(state) }
  const buttonId = seats[state.buttonIndex].id
  const events: HandEvent[] = []
  while (!isHandComplete(state)) {
    const prev = state
    const actor = prev.players[prev.toActIndex]
    const legal = legalActions(prev)
    const call = legal?.callAmount ?? 0
    const roll = rng()
    const action: Action =
      call > 0
        ? { type: roll < 0.3 ? 'fold' : 'call' }
        : roll < 0.4 && legal?.canBet
          ? { type: 'bet', amount: legal.minRaiseTo }
          : { type: 'check' }
    state = applyAction(prev, action)
    events.push({
      kind: 'action',
      playerId: actor.id,
      playerName: actor.name,
      type: action.type,
      amount: action.type === 'call' ? call : action.amount,
      ...(actor.id === HERO_ID ? { decision: heroDecision(prev, HERO_ID, call) } : {}),
      pot: potSize(state),
      stacks: map('stack'),
      committed: map('committedThisStreet'),
    })
    if (state.community.length > prev.community.length) {
      events.push({ kind: 'board', label: 'Board', cards: state.community.slice() })
    }
  }
  const hole = state.players.map((p) => ({ playerId: p.id, cards: p.hole.slice() }))
  const record: HandRecord = {
    handNo: seed,
    smallBlind: 10,
    bigBlind: 20,
    events,
    community: state.community.slice(),
    reveals: hole.map((h) => ({ ...h, playerName: h.playerId, handName: 'x' })),
    seats: seats.map((s) => ({ id: s.id, name: s.name, avatar })),
    hole,
    buttonId,
    start,
    summary: 'P0 won',
    heroDelta: 5,
  }
  const scored = scoreDecisions(record, { fastShowdown: true, iterations: 400 })
  const decisions = scored.filter(isGraded).map((s) => gradeDecision(s, 20))
  return { record, decisions, moves: buildHeroMoves(record, scored, decisions, true) }
}

const hands = Array.from({ length: 160 }, (_, i) => play(i + 1, i % 3 === 0 ? 10 : 100))
const found = hands.flatMap((hand) => {
  const spot = mistakeIn(hand)
  return spot ? [{ hand, spot }] : []
})
const spots = found.map((f) => f.spot)

test('random play finds every kind of mistake there is', (t) => {
  t.true(spots.length > 40, `only ${spots.length} mistakes`)
  t.deepEqual([...new Set(spots.map((s) => s.move.kind))].sort(), [
    'open',
    'price',
    'shove',
    'value',
  ])
})

test('nothing the player could not see is in the spot', (t) => {
  for (const { hand, spot } of found) {
    const { record, move } = spot
    t.is(record.events.length, move.eventIndex + 1, 'it runs on past the move')
    t.is(record.hole, undefined)
    t.deepEqual(
      record.reveals.map((r) => r.playerId),
      [HERO_ID],
    )
    t.is(record.summary, '')
    t.is(record.heroDelta, undefined)
    const seen = moveEvent(spot).decision?.board ?? []
    t.deepEqual(record.community, seen)
    // Said the blunt way: no other hole card is anywhere in it.
    const mine = holeOf(spot).map(cardToString)
    const known = new Set([...mine, ...seen.map(cardToString)])
    const text = JSON.stringify(record)
    for (const { cards } of hand.record.hole ?? []) {
      for (const card of cards) {
        if (known.has(cardToString(card))) continue
        t.false(text.includes(JSON.stringify(card)), `${cardToString(card)} leaked`)
      }
    }
  }
})

test('the table drawn is the table as it stood', (t) => {
  for (const { hand, spot } of found) {
    const cutFrame = handStateAt(spot.record, spot.move.eventIndex)
    const full = handStateAt(hand.record, spot.move.eventIndex)
    t.is(cutFrame.pot, full.pot)
    t.is(cutFrame.hand.buttonIndex, full.hand.buttonIndex)
    const bare = (f: typeof full) =>
      f.hand.players.map((p) => [p.id, p.stack, p.committedThisStreet, p.status])
    t.deepEqual(bare(cutFrame), bare(full))
  }
})

test('the better move is always on offer, the one made is not the answer', (t) => {
  for (const spot of spots) {
    const answers = answersFor(spot)
    t.is(answers.filter((a) => isRight(spot, a)).length, 1)
    t.false(isRight(spot, moveEvent(spot).type as 'call'))
    if (answers.includes('call') && spot.move.kind === 'price') t.true(toCall(spot) > 0)
  }
})

test('a preflop fold the price disputes is not drilled', (t) => {
  for (const spot of spots) {
    if (spot.move.kind !== 'price' || moveEvent(spot).decision?.board.length) continue
    t.is(spot.move.better, 'fold')
  }
  // And there were some, or this proved nothing.
  const disputed = hands.flatMap((h) =>
    (h.moves ?? []).filter((m) => {
      const ev = h.record.events[m.eventIndex]
      return (
        m.kind === 'price' &&
        m.better === 'call' &&
        m.verdict !== 'standard' &&
        ev.kind === 'action' &&
        ev.decision?.board.length === 0
      )
    }),
  )
  t.true(disputed.length > 0)
})

test('other cards, the same question', (t) => {
  let shifted = 0
  for (const spot of spots) {
    const again = variantOf(spot, 11)
    t.is(again.move.better, spot.move.better)
    t.is(again.move.kind, spot.move.kind)
    t.is(again.move.eventIndex, spot.move.eventIndex)
    t.is(toCall(again), toCall(spot))
    // Still a deck: nothing dealt twice, and the same cards everywhere it says them.
    const cards = [...holeOf(again), ...again.record.community].map(cardToString)
    t.is(new Set(cards).size, cards.length)
    t.deepEqual(moveEvent(again).decision?.board, again.record.community)
    t.regex(heroMoveLine(again.move), /better/)
    if (holeOf(again)[0].rank !== holeOf(spot)[0].rank) shifted++
    t.deepEqual(variantOf(spot, 11), again, 'the same seed is the same hand')
  }
  t.true(shifted > spots.length / 2, `only ${shifted} of ${spots.length} changed rank`)
})

test('somebody else’s game holds none of yours', (t) => {
  t.is(sessionMistakes({ hands }).length, spots.length)
  t.deepEqual(sessionMistakes({ hands, owner: { handle: 'x', name: 'X' } }), [])
})

// --- the deck -----------------------------------------------------------------

const DAY = '2026-12-27'
const from = { startedAt: 1, venueName: 'The Pub' }
const card = (over: Partial<MistakeCard> = {}): MistakeCard => ({
  ...spots[0],
  id: 'a',
  venueName: 'The Pub',
  step: 0,
  due: DAY,
  seen: 0,
  ...over,
})
const right = { right: true, unsure: false }

test('a mistake goes in once and is ready the same day', (t) => {
  const deck = addMistake([], spots[0], from, DAY)
  t.is(addMistake(deck, spots[0], from, DAY).length, 1)
  t.is(readyCards(deck, DAY).length, 1)
  t.is(nextReady(deck, DAY), null)
})

test('right, and it waits longer each time until it is gone', (t) => {
  let deck = [card()]
  let day = DAY
  for (const wait of WAITS) {
    deck = answerCard(deck, 'a', right, day)
    t.is(deck[0].due, dayAfter(day, wait))
    t.is(readyCards(deck, day).length, 0)
    t.is(nextReady(deck, day), deck[0].due)
    day = deck[0].due
  }
  t.deepEqual(answerCard(deck, 'a', right, day), [])
})

test('wrong starts it again, and a right guess leaves it where it was', (t) => {
  const deep = card({ step: 3 })
  const [missed] = answerCard([deep], 'a', { right: false, unsure: false }, DAY)
  t.is(missed.step, 0)
  t.is(missed.due, dayAfter(DAY, 1))
  const [guessed] = answerCard([deep], 'a', { right: true, unsure: true }, DAY)
  t.is(guessed.step, 3)
  t.is(guessed.due, dayAfter(DAY, WAITS[2]))
  // At the last wait a guess does not graduate either.
  t.is(
    answerCard([card({ step: WAITS.length })], 'a', { right: true, unsure: true }, DAY).length,
    1,
  )
})

test('it never becomes a pile: the deck is capped and keeps the dearest', (t) => {
  let deck: MistakeCard[] = []
  for (let i = 1; i <= DECK_MAX + 10; i++) {
    const spot: MistakeSpot = { ...spots[0], move: { ...spots[0].move, cost: i } }
    deck = addMistake(deck, spot, { ...from, startedAt: i }, DAY)
  }
  t.is(deck.length, DECK_MAX)
  t.is(Math.min(...deck.map((c) => c.move.cost)), 11)
  // Two months away is the same thirty, dearest first.
  const ready = readyCards(deck, dayAfter(DAY, 60))
  t.is(ready.length, DECK_MAX)
  t.is(ready[0].move.cost, DECK_MAX + 10)
})

test('days are counted across a month and a year', (t) => {
  t.is(dayAfter('2026-12-31', 1), '2027-01-01')
  t.is(dayAfter('2028-02-28', 1), '2028-02-29')
})

test('a spot is small enough to keep thirty of', (t) => {
  const biggest = Math.max(...spots.map((s) => JSON.stringify(s).length))
  t.true(biggest < 6_000, `${biggest} characters`)
})
