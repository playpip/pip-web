import test from 'ava'
import { heroDecision } from '@/lib/coach'
import type { HandEvent, HandRecord } from '@/lib/handRecord'
import { type AiProfile, decideAction } from '@/lib/poker/ai/policy'
import { cardFromString, mulberry32 } from '@/lib/poker/cards'
import { applyAction, isHandComplete, legalActions, potSize, startHand } from '@/lib/poker/engine'
import { commentaryAt } from '@/lib/review/commentary'
import { handStateAt } from '@/lib/review/handState'
import { seenMoveAt, stateBefore } from '@/lib/review/seenMove'

// Everybody's moves are graded on what they could see (docs/review.md). What
// has to hold: the view rebuilt from the record is the view the player had, no
// card they could not see changes a rating, and nothing falls back to hindsight.

const AI: AiProfile = { tightness: 0.2, aggression: 0.5, bluff: 0.1, iterations: 40, skill: 0.6 }
const avatar = { seed: 'x', backgroundColor: 'b6e3f4' }

/**
 * A hand played out and recorded as the store does it, except that **every**
 * action keeps its live snapshot, to hold the rebuilt ones against.
 */
function play(seed: number, stacks: number[]): HandRecord {
  const rng = mulberry32(seed)
  const seats = stacks.map((stack, i) => ({ id: i ? `ai${i}` : 'hero', name: `P${i}`, stack }))
  let state = startHand({
    seats,
    buttonIndex: seed % seats.length,
    smallBlind: 10,
    bigBlind: 20,
    rng,
  })
  const map = (of: 'stack' | 'committedThisStreet') =>
    Object.fromEntries(state.players.map((p) => [p.id, p[of]]))
  const buttonId = seats[state.buttonIndex].id
  const start = {
    stacks: map('stack'),
    committed: map('committedThisStreet'),
    pot: potSize(state),
  }
  const events: HandEvent[] = []
  while (!isHandComplete(state)) {
    const prev = state
    const actor = prev.players[prev.toActIndex]
    const call = legalActions(prev)?.callAmount ?? 0
    const action = decideAction(prev, AI, rng)
    state = applyAction(prev, action)
    events.push({
      kind: 'action',
      playerId: actor.id,
      playerName: actor.name,
      type: action.type,
      amount:
        action.type === 'call'
          ? call
          : action.type === 'bet' || action.type === 'raise'
            ? action.amount
            : undefined,
      decision: heroDecision(prev, actor.id, call),
      pot: potSize(state),
      stacks: map('stack'),
      committed: map('committedThisStreet'),
    })
    if (state.community.length > prev.community.length) {
      events.push({ kind: 'board', label: 'Board', cards: state.community.slice() })
    }
  }
  return {
    handNo: seed,
    smallBlind: 10,
    bigBlind: 20,
    events,
    community: state.community.slice(),
    reveals: [],
    seats: seats.map((s) => ({ id: s.id, name: s.name, avatar })),
    hole: state.players.map((p) => ({ playerId: p.id, cards: p.hole.slice() })),
    buttonId,
    start,
    summary: '',
  }
}

const TABLES = [
  [1000, 1000, 1000, 1000, 1000, 1000],
  [90, 1500, 300, 45, 2000],
  [400, 15, 700],
  [500, 260],
]

test('the view rebuilt from the record is the one the player had, at every move', (t) => {
  let checked = 0
  for (let seed = 1; seed <= 120; seed++) {
    const record = play(seed, TABLES[seed % TABLES.length])
    for (const [i, ev] of record.events.entries()) {
      if (ev.kind !== 'action') continue
      const state = stateBefore(record, i)
      if (!state) {
        t.fail(`hand ${seed}, event ${i}: not rebuilt`)
        continue
      }
      const rebuilt = heroDecision(state, ev.playerId, legalActions(state)?.callAmount ?? 0)
      t.deepEqual(rebuilt, ev.decision)
      checked++
    }
  }
  t.true(checked > 400)
})

const cards = (...s: string[]) => s.map(cardFromString)

/**
 * Heads-up on the river: the hero bets, and Doris calls holding top pair with
 * a good kicker. What the hero holds is the only thing that changes.
 */
function riverCall(heroHole: string[], over: Partial<HandRecord> = {}): HandRecord {
  const board = cards('Ah', '9d', '7c', '4s', '2d')
  const act = (
    playerId: 'hero' | 'ai1',
    type: 'call' | 'check' | 'bet',
    chips: [stack: number, stack2: number, front: number, front2: number],
    amount?: number,
  ): HandEvent => ({
    kind: 'action',
    playerId,
    playerName: playerId === 'hero' ? 'Will' : 'Doris',
    type,
    amount,
    pot: 2000 - chips[0] - chips[1],
    stacks: { hero: chips[0], ai1: chips[1] },
    committed: { hero: chips[2], ai1: chips[3] },
  })
  const land = (n: number): HandEvent => ({
    kind: 'board',
    label: 'Board',
    cards: board.slice(0, n),
  })
  return {
    handNo: 1,
    smallBlind: 10,
    bigBlind: 20,
    events: [
      act('hero', 'call', [980, 980, 20, 20], 10),
      act('ai1', 'check', [980, 980, 0, 0]),
      land(3),
      act('ai1', 'check', [980, 980, 0, 0]),
      act('hero', 'check', [980, 980, 0, 0]),
      land(4),
      act('ai1', 'check', [980, 980, 0, 0]),
      act('hero', 'check', [980, 980, 0, 0]),
      land(5),
      act('ai1', 'check', [980, 980, 0, 0]),
      act('hero', 'bet', [960, 980, 20, 0], 20),
      act('ai1', 'call', [960, 960, 20, 20], 20),
    ],
    community: board,
    reveals: [],
    seats: [
      { id: 'hero', name: 'Will', avatar },
      { id: 'ai1', name: 'Doris', avatar },
    ],
    hole: [
      { playerId: 'hero', cards: cards(...heroHole) },
      { playerId: 'ai1', cards: cards('As', 'Kc') },
    ],
    buttonId: 'hero',
    start: { stacks: { hero: 990, ai1: 980 }, committed: { hero: 10, ai1: 20 }, pot: 30 },
    summary: '',
    ...over,
  }
}

const CALL = 11
const say = (record: HandRecord, watching = false) =>
  commentaryAt(
    { record, decisions: [] },
    handStateAt(record, CALL + 1),
    String,
    undefined,
    watching,
  )

test('an opponent’s sensible call is rated the same whatever you were holding', (t) => {
  const beaten = riverCall(['7s', '7h'])
  const ahead = riverCall(['Qs', 'Jh'])
  t.deepEqual(seenMoveAt(beaten, CALL), seenMoveAt(ahead, CALL))
  const line = say(beaten)
  t.is(line.move?.verdict, 'mistake', 'with every card showing it lost chips')
  t.is(line.chip, 'good', 'and on what Doris could see it was right')
  t.is(line.better, null)
  t.regex(line.verdict ?? '', /^Doris could see about/)
  t.regex(line.verdict ?? '', /It lost this time, and it was still right\.$/)
  t.notRegex(say(ahead).verdict ?? '', /It lost/)
})

test('a move that cannot be graded from its own seat gets no chip, not hindsight', (t) => {
  const { hole: _, ...unseen } = riverCall(['7s', '7h'])
  t.is(say(unseen).chip, null, 'nobody saw the cards')
  const off = riverCall(['7s', '7h'], {
    start: { stacks: { hero: 900, ai1: 980 }, committed: { hero: 10, ai1: 20 }, pot: 30 },
  })
  t.is(stateBefore(off, CALL), null, 'the chips do not come out as recorded')
  t.is(say(off).chip, null)
})

test('your own ungraded move is graded from your seat too', (t) => {
  // No stored moves on this hand, as on one that arrived by link.
  const record = riverCall(['7s', '7h'])
  const at = (watching: boolean) =>
    commentaryAt({ record, decisions: [] }, handStateAt(record, CALL), String, undefined, watching)
  t.is(at(false).chip, 'good')
  t.regex(at(false).verdict ?? '', /^You were a big favourite/)
  t.regex(at(true).verdict ?? '', /^Will could see about/)
})
