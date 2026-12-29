import test from 'ava'
import { type ArchiveRow, sessionsFromRows } from '@/lib/handArchive'
import { exportSessions, handHistoryFileName, slimHand, toPokerStars } from '@/lib/handHistory'
import { cardFromString, mulberry32, type Rng } from '@/lib/poker/cards'
import {
  type Action,
  type HandState,
  applyAction,
  isHandComplete,
  legalActions,
  potSize,
  startHand,
} from '@/lib/poker/engine'
import type { ReviewSession } from '@/lib/review/session'
import type { HandEvent, HandRecord } from '@/store/game'

const cards = (...s: string[]) => s.map(cardFromString)
const avatar = { seed: 'x', backgroundColor: 'e5e7eb' }

// 2026-12-05 19:03:11 UTC, which is 14:03:11 in US Eastern.
const STARTED = Date.UTC(2026, 11, 5, 19, 3, 11)

const session = (hands: HandRecord[], over: Partial<ReviewSession> = {}): ReviewSession => ({
  venueId: 'the-garage',
  venueName: "Will's Garage",
  accent: 'x',
  cash: false,
  startedAt: STARTED,
  endedAt: null,
  outcome: null,
  hands: hands.map((record) => ({ record, decisions: [] })),
  dropped: 0,
  ...over,
})

/** A hand played on the real engine, recorded the way the game store records it. */
function play(
  seats: { id: string; name: string; stack: number }[],
  buttonIndex: number,
  choose: (state: HandState) => Action,
  rng: Rng,
  handNo = 1,
): HandRecord {
  let hand = startHand({ seats, buttonIndex, smallBlind: 10, bigBlind: 20, rng })
  const start = {
    stacks: Object.fromEntries(hand.players.map((p) => [p.id, p.stack])),
    committed: Object.fromEntries(hand.players.map((p) => [p.id, p.committedThisStreet])),
    pot: potSize(hand),
  }
  const events: HandEvent[] = []
  while (!isHandComplete(hand)) {
    const actor = hand.players[hand.toActIndex]
    const action = choose(hand)
    const legal = legalActions(hand)
    const next = applyAction(hand, action)
    events.push({
      kind: 'action',
      playerId: actor.id,
      playerName: actor.name,
      type: action.type,
      amount: action.type === 'call' ? legal?.callAmount : action.amount,
    })
    if (next.community.length > hand.community.length) {
      events.push({ kind: 'board', label: 'Board', cards: next.community.slice() })
    }
    hand = next
  }
  const final = hand
  return {
    handNo,
    smallBlind: 10,
    bigBlind: 20,
    events,
    community: final.community.slice(),
    reveals: final.players
      .filter(
        (p) =>
          p.id === 'hero' ||
          (final.result?.showdown === true && p.status !== 'folded' && p.status !== 'out'),
      )
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        cards: p.hole.slice(),
        handName: final.result?.evaluations?.[p.id]?.name,
      })),
    seats: seats.map((s) => ({ id: s.id, name: s.name, avatar })),
    hole: final.players.map((p) => ({ playerId: p.id, cards: p.hole.slice() })),
    buttonId: final.players[final.buttonIndex].id,
    start,
    summary: '',
    payouts: { ...final.result!.payouts },
    at: STARTED + handNo * 60_000,
  }
}

/** Any legal action, weighted towards the ones that keep a hand going. */
function anyLegal(rng: Rng) {
  return (state: HandState): Action => {
    const legal = legalActions(state)!
    const roll = rng()
    if ((legal.canBet || legal.canRaise) && roll < 0.3) {
      const span = legal.maxRaiseTo - legal.minRaiseTo
      const amount = rng() < 0.25 ? legal.maxRaiseTo : legal.minRaiseTo + Math.floor(rng() * span)
      return { type: legal.canBet ? 'bet' : 'raise', amount }
    }
    if (legal.canCheck) return { type: 'check' }
    if (legal.canCall && roll < 0.8) return { type: 'call' }
    return { type: 'fold' }
  }
}

const TABLE = [
  { id: 'hero', name: 'Mukti', stack: 1500 },
  { id: 'ai0', name: 'Vivienne', stack: 1500 },
  { id: 'ai1', name: 'Otto', stack: 1500 },
]

test('a hand is written the way PokerStars writes one', (t) => {
  const record: HandRecord = {
    handNo: 1,
    smallBlind: 10,
    bigBlind: 20,
    events: [
      { kind: 'action', playerId: 'hero', playerName: 'Mukti', type: 'raise', amount: 60 },
      { kind: 'action', playerId: 'ai0', playerName: 'Vivienne', type: 'fold' },
      { kind: 'action', playerId: 'ai1', playerName: 'Otto', type: 'call', amount: 40 },
      { kind: 'board', label: 'Flop', cards: cards('Ks', '7h', '2c') },
      { kind: 'action', playerId: 'ai1', playerName: 'Otto', type: 'check' },
      { kind: 'action', playerId: 'hero', playerName: 'Mukti', type: 'bet', amount: 80 },
      { kind: 'action', playerId: 'ai1', playerName: 'Otto', type: 'call', amount: 80 },
      { kind: 'board', label: 'Turn', cards: cards('Ks', '7h', '2c', '9d') },
      { kind: 'action', playerId: 'ai1', playerName: 'Otto', type: 'check' },
      { kind: 'action', playerId: 'hero', playerName: 'Mukti', type: 'check' },
      { kind: 'board', label: 'River', cards: cards('Ks', '7h', '2c', '9d', '3s') },
      { kind: 'action', playerId: 'ai1', playerName: 'Otto', type: 'check' },
      { kind: 'action', playerId: 'hero', playerName: 'Mukti', type: 'check' },
    ],
    community: cards('Ks', '7h', '2c', '9d', '3s'),
    reveals: [
      { playerId: 'hero', playerName: 'Mukti', cards: cards('Ah', 'Kd'), handName: 'Pair' },
      { playerId: 'ai1', playerName: 'Otto', cards: cards('7s', '6s'), handName: 'Pair' },
    ],
    seats: TABLE.map((s) => ({ id: s.id, name: s.name, avatar })),
    buttonId: 'hero',
    start: {
      stacks: { hero: 1500, ai0: 1490, ai1: 1480 },
      committed: { hero: 0, ai0: 10, ai1: 20 },
      pot: 30,
    },
    summary: '',
    payouts: { hero: 290 },
    at: STARTED,
  }
  const out = toPokerStars(session([record]))
  t.is(out.exported, 1)
  t.is(out.skipped, 0)
  t.is(
    out.text,
    `PokerStars Hand #179649739100001: Tournament #1796497391, Freeroll  Hold'em No Limit - Level I (10/20) - 2026/12/05 14:03:11 ET
Table '1796497391 1' 6-max Seat #1 is the button
Seat 1: Mukti (1500 in chips)
Seat 2: Vivienne (1500 in chips)
Seat 3: Otto (1500 in chips)
Vivienne: posts small blind 10
Otto: posts big blind 20
*** HOLE CARDS ***
Dealt to Mukti [Ah Kd]
Mukti: raises 40 to 60
Vivienne: folds
Otto: calls 40
*** FLOP *** [Ks 7h 2c]
Otto: checks
Mukti: bets 80
Otto: calls 80
*** TURN *** [Ks 7h 2c] [9d]
Otto: checks
Mukti: checks
*** RIVER *** [Ks 7h 2c 9d] [3s]
Otto: checks
Mukti: checks
*** SHOW DOWN ***
Mukti: shows [Ah Kd] (Pair)
Otto: shows [7s 6s] (Pair)
Mukti collected 290 from pot
*** SUMMARY ***
Total pot 290 | Rake 0
Board [Ks 7h 2c 9d 3s]
Seat 1: Mukti (button) showed [Ah Kd] and won (290) with Pair
Seat 2: Vivienne (small blind) folded before Flop
Seat 3: Otto (big blind) showed [7s 6s] and lost with Pair
`,
  )
})

test('a bet nobody calls comes back, and the pot is what was contested', (t) => {
  // Everybody folds to the big blind: the half of it nobody matched is returned.
  const record = play(TABLE, 0, () => ({ type: 'fold' }), mulberry32(1))
  const { text, skipped } = toPokerStars(session([record]))
  t.is(skipped, 0)
  t.true(text.includes('Uncalled bet (10) returned to Otto'))
  t.true(text.includes('Otto collected 20 from pot'))
  t.true(text.includes("Otto: doesn't show hand"))
  t.true(text.includes('Total pot 20 | Rake 0'))
  t.true(text.includes("Seat 1: Mukti (button) folded before Flop (didn't bet)"))
  t.false(text.includes('SHOW DOWN'))
})

test('heads-up, the button posts the small blind', (t) => {
  const record = play(TABLE.slice(0, 2), 0, () => ({ type: 'fold' }), mulberry32(2))
  const { text } = toPokerStars(session([record]))
  t.true(text.includes('Mukti: posts small blind 10'))
  t.true(text.includes('Vivienne: posts big blind 20'))
  t.true(text.includes('Seat 1: Mukti (button) (small blind) folded before Flop'))
})

test('an all-in runout writes every street it dealt', (t) => {
  const shove = (state: HandState): Action => {
    const legal = legalActions(state)!
    if (legal.canRaise || legal.canBet) {
      return { type: legal.canBet ? 'bet' : 'raise', amount: legal.maxRaiseTo }
    }
    return legal.canCall ? { type: 'call' } : { type: 'check' }
  }
  const uneven = [TABLE[0], { ...TABLE[1], stack: 400 }, { ...TABLE[2], stack: 900 }]
  const { text, skipped } = toPokerStars(session([play(uneven, 0, shove, mulberry32(3))]))
  t.is(skipped, 0)
  t.true(text.includes('and is all-in'))
  for (const street of ['*** FLOP ***', '*** TURN ***', '*** RIVER ***', '*** SHOW DOWN ***']) {
    t.true(text.includes(street), street)
  }
  // The deepest stack shoved over two shorter ones: the excess is not in the pot.
  t.true(text.includes('Uncalled bet (600) returned to Mukti'))
})

test('whatever the engine deals, every chip in the file is accounted for', (t) => {
  const rng = mulberry32(20261205)
  const records: HandRecord[] = []
  for (let n = 1; n <= 300; n++) {
    const seats = TABLE.concat([
      { id: 'ai2', name: 'Bea', stack: 1500 },
      { id: 'ai3', name: 'Sol', stack: 1500 },
      { id: 'ai4', name: 'Ines', stack: 1500 },
    ])
      .slice(0, 2 + (n % 5))
      .map((s) => ({ ...s, stack: 200 + Math.floor(rng() * 3000) }))
    records.push(play(seats, n % seats.length, anyLegal(rng), rng, n))
  }
  const out = toPokerStars(session(records))
  t.is(out.skipped, 0, 'no hand the engine can deal fails the chip check')
  t.is(out.exported, 300)

  // Read the file back the way a tracker does and balance each hand.
  const hands = out.text.trim().split('\n\n\n\n')
  t.is(hands.length, 300)
  for (const hand of hands) {
    let staked = 0
    let returned = 0
    let collected = 0
    const inFront = new Map<string, number>()
    for (const line of hand.split('\n')) {
      // A new street clears what is in front of everybody; the deal does not,
      // because the blinds are still sitting there.
      if (line.startsWith('*** ') && line !== '*** HOLE CARDS ***') inFront.clear()
      const posts = line.match(/^(.+): posts (?:small|big) blind (\d+)/)
      const calls = line.match(/^(.+): (?:calls|bets) (\d+)/)
      const raises = line.match(/^(.+): raises \d+ to (\d+)/)
      const put = posts ?? calls
      if (put) {
        staked += Number(put[2])
        inFront.set(put[1], (inFront.get(put[1]) ?? 0) + Number(put[2]))
      } else if (raises) {
        staked += Number(raises[2]) - (inFront.get(raises[1]) ?? 0)
        inFront.set(raises[1], Number(raises[2]))
      }
      const back = line.match(/^Uncalled bet \((\d+)\)/)
      if (back) returned += Number(back[1])
      const won = line.match(/ collected (\d+) from pot$/)
      if (won) collected += Number(won[1])
      const pot = line.match(/^Total pot (\d+) \| Rake 0$/)
      if (pot) t.is(Number(pot[1]), collected)
    }
    t.is(staked - returned, collected)
  }
})

test('a hand that cannot be written exactly is left out and counted', (t) => {
  const good = play(TABLE, 0, () => ({ type: 'fold' }), mulberry32(4))
  const { payouts: _payouts, ...old } = good
  const wrong = { ...good, payouts: { ai1: 31 } }
  const mystery = { ...good, mystery: true }
  const out = toPokerStars(session([old, wrong, mystery, good]))
  t.is(out.exported, 1)
  t.is(out.skipped, 3)
  t.is(toPokerStars(session([old])).text, '')
})

test('a cash table is a play-money ring game, and nothing is priced in currency', (t) => {
  const record = play(TABLE, 0, anyLegal(mulberry32(5)), mulberry32(5))
  const { text } = toPokerStars(session([record], { cash: true }))
  t.regex(text, /^PokerStars Hand #\d+: {2}Hold'em No Limit \(10\/20\) - /)
  t.true(text.includes("Table 'Wills Garage' 6-max (Play Money) Seat #1 is the button"))
  t.false(text.includes('$'))
  t.false(toPokerStars(session([record])).text.includes('$'))
})

test('the level climbs with the blinds, and the file is named for the session', (t) => {
  const first = play(TABLE, 0, () => ({ type: 'fold' }), mulberry32(6), 1)
  const second = { ...play(TABLE, 1, () => ({ type: 'fold' }), mulberry32(7), 2) }
  const { text } = toPokerStars(
    session([first, first, second].map((r, i) => ({ ...r, handNo: i }))),
  )
  t.is(text.match(/Level I /g)?.length, 3)
  const raised: HandRecord = {
    ...second,
    smallBlind: 20,
    bigBlind: 40,
    start: {
      stacks: { hero: 1460, ai0: 1500, ai1: 1480 },
      committed: { hero: 40, ai1: 20 },
      pot: 60,
    },
    payouts: { hero: 60 },
  }
  t.true(toPokerStars(session([first, raised])).text.includes('Level II (20/40)'))
  t.is(handHistoryFileName(session([])), 'pip-the-garage-20261205-1403.txt')
})

test('the copy kept in bulk writes the same file, at a fraction of the size', (t) => {
  const rng = mulberry32(77)
  const records: HandRecord[] = []
  for (let n = 1; n <= 100; n++) records.push(play(TABLE, n % 3, anyLegal(rng), rng, n))
  const whole = session(records)
  const rows: ArchiveRow[] = records.map((record, i) => ({
    s: whole.startedAt,
    v: whole.venueId,
    n: whole.venueName,
    c: false,
    o: i + 1,
    // Through JSON, as the database would hand it back.
    h: JSON.parse(JSON.stringify(slimHand(record))),
  }))
  t.is(exportSessions(sessionsFromRows(rows)).text, toPokerStars(whole).text)

  const kept = JSON.stringify(rows).length / rows.length
  t.log(`${Math.round(kept)} bytes a hand kept`)
  t.true(kept < 2000)
  // Nobody else's folded cards are kept: the file never shows them.
  t.true(rows.every((r) => (r.h.hole ?? []).every((h) => h.playerId === 'hero')))
})

test('kept hands come back as the sessions they were played in, numbered apart', (t) => {
  const hand = slimHand(play(TABLE, 0, () => ({ type: 'fold' }), mulberry32(8)))
  const row = (s: number, v: string, o: number): ArchiveRow => ({
    s,
    v,
    n: v,
    c: false,
    o,
    h: hand,
  })
  const later = STARTED + 3_600_000
  // Hand 2 of the first sit-down is missing, as after a cleared archive or a full disk.
  const sessions = sessionsFromRows([
    row(STARTED, 'a', 1),
    row(STARTED, 'a', 3),
    row(later, 'a', 1),
    row(later, 'b', 1),
  ])
  t.deepEqual(
    sessions.map((s) => [s.venueId, s.hands.map((h) => h.order)]),
    [
      ['a', [1, 3]],
      ['a', [1]],
      ['b', [1]],
    ],
  )
  const ids = [...exportSessions(sessions).text.matchAll(/^PokerStars Hand #(\d+)/gm)].map(
    (m) => m[1],
  )
  t.is(ids.length, 4)
  t.is(new Set(ids).size, 3, 'two tables opened in the same second would share numbers')
  t.is(ids[1], `${Math.floor(STARTED / 1000)}00003`)
})
