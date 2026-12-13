import test from 'ava'
import { mulberry32 } from '@/lib/poker/cards'
import {
  applyAction,
  type HandState,
  isHandComplete,
  legalActions,
  startHand,
} from '@/lib/poker/engine'
import {
  addSeatStats,
  deriveReads,
  emptySeatStats,
  fillSeatStats,
  maxSeatStats,
  READS_MIN_HANDS,
  recordAction,
  recordShowdown,
  type SeatStats,
  shownBluff,
  subtractSeatStats,
} from '@/lib/reads'

const stats = (over: Partial<SeatStats>): SeatStats => ({ ...emptySeatStats(), ...over })
const labels = (over: Partial<SeatStats>) => deriveReads(stats(over))!.map((r) => r.label)

test('no reads until enough hands are observed', (t) => {
  t.is(deriveReads(undefined), null)
  t.is(deriveReads(stats({ handsDealt: READS_MIN_HANDS - 1, vpipHands: 5 })), null)
  t.truthy(deriveReads(stats({ handsDealt: READS_MIN_HANDS })))
})

test('hands played: the bands split how six-handed players actually enter pots', (t) => {
  t.is(labels({ handsDealt: 200, vpipHands: 90 })[0], 'Plays a lot of hands')
  t.is(labels({ handsDealt: 200, vpipHands: 50 })[0], 'Picks their spots')
  // 26% used to read "Waits for real hands", with everybody else above the pub.
  t.is(labels({ handsDealt: 200, vpipHands: 52 })[0], 'Picks their spots')
  t.is(labels({ handsDealt: 200, vpipHands: 28 })[0], 'Waits for real hands')
})

test('a label needs a sample to leave the middle', (t) => {
  // Eight hands and none played is one orbit of bad cards, not a nit.
  t.is(labels({ handsDealt: 8, vpipHands: 0 })[0], 'Picks their spots')
  t.is(labels({ handsDealt: 60, vpipHands: 3 })[0], 'Waits for real hands')
  // Five folds to eight bets is a hint; twenty-five to thirty is a read.
  t.is(labels({ handsDealt: 20, postBetsFaced: 8, postFolds: 5 }).at(-1), 'Gives up a fair share')
  t.is(labels({ handsDealt: 80, postBetsFaced: 30, postFolds: 25 }).at(-1), 'Folds under pressure')
})

test('every read says what it counted', (t) => {
  const reads = deriveReads(
    stats({
      handsDealt: 212,
      vpipHands: 30,
      postActions: 120,
      postBets: 46,
      postBetsFaced: 34,
      postFolds: 14,
      shownBets: 11,
      shownBluffs: 4,
    }),
  )!
  t.deepEqual(
    reads.map((r) => [r.label, r.detail]),
    [
      ['Waits for real hands', 'Plays 14% of 212 hands'],
      ['Keeps betting after the flop', 'Bets or raises 38% of 120 moves after the flop'],
      ['Gives up a fair share', 'Folds to 41% of 34 bets after the flop'],
      ['Often caught bluffing', '4 of 11 hands shown after a late bet were bluffs'],
    ],
  )
  for (const r of reads) t.true(r.strength >= 0 && r.strength <= 1)
})

test('folding the blinds before the flop is not folding under pressure', (t) => {
  // A tight player: folds 85 of 100 hands preflop, and never folds to a bet after it.
  const s = emptySeatStats()
  for (let i = 0; i < 85; i++) recordAction(s, 'fold', { postflop: false, facingBet: true })
  for (let i = 0; i < 15; i++) {
    recordAction(s, 'raise', { postflop: false, facingBet: true })
    recordAction(s, 'call', { postflop: true, facingBet: true })
  }
  s.handsDealt = 100
  s.vpipHands = 15
  t.is(s.foldsToBet, 85)
  t.is(s.postFolds, 0)
  t.deepEqual(
    deriveReads(s)!.map((r) => r.label),
    ['Waits for real hands', 'Mostly checks and calls', 'Hard to push off a hand'],
  )
})

test('tight before the flop and a bluffer after it are two reads, not one', (t) => {
  const reads = labels({
    handsDealt: 300,
    vpipHands: 36,
    postActions: 90,
    postBets: 40,
    shownBets: 10,
    shownBluffs: 5,
  })
  t.deepEqual(reads, [
    'Waits for real hands',
    'Keeps betting after the flop',
    'Often caught bluffing',
  ])
})

test('the bluff read only appears once hands have been shown, and can clear somebody', (t) => {
  t.false(
    labels({ handsDealt: 450, shownBets: 9, shownBluffs: 9 }).some((l) => l.includes('bluff')),
  )
  t.is(labels({ handsDealt: 400, shownBets: 12, shownBluffs: 0 }).at(-1), 'Has it when they bet')
  t.is(
    labels({ handsDealt: 400, shownBets: 12, shownBluffs: 2 }).at(-1),
    'Caught bluffing now and then',
  )
})

test('recordAction: checks count after the flop, a draw never does', (t) => {
  const s = emptySeatStats()
  recordAction(s, 'check', { postflop: true, facingBet: false })
  recordAction(s, 'bet', { postflop: true, facingBet: false })
  recordAction(s, 'draw', { postflop: true, facingBet: false })
  recordAction(s, 'check', { postflop: false, facingBet: false })
  t.like(s, { postActions: 2, postBets: 1, raises: 1, postBetsFaced: 0, betsFaced: 0 })
})

const card = (text: string) => ({ rank: text[0], suit: text[1] }) as HandState['community'][number]
const cards = (text: string) => text.split(' ').map(card)

/** A two-player showdown on a fixed board, with whatever was done on the way. */
function shown(hole: string, board: string, actions: HandState['actions'], variant = 'holdem') {
  return {
    variant,
    community: cards(board),
    result: { showdown: true, payouts: {}, potsAwarded: [] },
    players: [
      { id: 'a', hole: cards(hole), status: 'active' },
      { id: 'b', hole: cards('2c 2d'), status: 'active' },
      { id: 'c', hole: cards('Ac Ad'), status: 'folded' },
    ],
    actions,
  } as unknown as HandState
}
const river = (type: 'bet' | 'raise' | 'check' | 'call', playerId = 'a') => ({
  playerId,
  street: 'river' as const,
  type,
  to: 0,
})

test('shownBluff: a late bet with nothing is a bluff, with a hand it is not', (t) => {
  const board = 'Ks 9d 4c 7h 2s'
  t.is(shownBluff(shown('Qh Jh', board, [river('bet')]), 'a'), true)
  t.is(shownBluff(shown('Kh Qh', board, [river('bet')]), 'a'), false)
  t.is(shownBluff(shown('Qh Jh', board, [{ ...river('raise'), street: 'turn' }]), 'a'), true)
})

test("shownBluff: nothing to judge without a late bet, a showdown or a Hold'em board", (t) => {
  const board = 'Ks 9d 4c 7h 2s'
  t.is(shownBluff(shown('Qh Jh', board, [river('check'), river('call')]), 'a'), null)
  t.is(shownBluff(shown('Qh Jh', board, [{ ...river('bet'), street: 'flop' }]), 'a'), null)
  t.is(shownBluff(shown('Qh Jh', board, [river('bet', 'c')]), 'c'), null, 'folded')
  t.is(shownBluff(shown('Qh Jh', board, [river('bet')], 'shortdeck'), 'a'), null)
  const noShowdown = shown('Qh Jh', board, [river('bet')])
  noShowdown.result = { showdown: false, payouts: {}, potsAwarded: [] }
  t.is(shownBluff(noShowdown, 'a'), null)
})

test('recordShowdown: everybody still in showed down; only late bettors are judged', (t) => {
  const all: Record<string, SeatStats> = {}
  const statsFor = (id: string) => (all[id] ??= emptySeatStats())
  recordShowdown(statsFor, shown('Qh Jh', 'Ks 9d 4c 7h 2s', [river('bet'), river('call', 'b')]))
  t.like(all.a, { showdowns: 1, shownBets: 1, shownBluffs: 1 })
  t.like(all.b, { showdowns: 1, shownBets: 0 })
  t.false('c' in all)
})

test('real hands: the counters hold together over a thousand random hands', (t) => {
  const rng = mulberry32(5)
  const all: Record<string, SeatStats> = {}
  const statsFor = (id: string) => (all[id] ??= emptySeatStats())
  for (let h = 0; h < 1000; h++) {
    let state = startHand({
      seats: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, stack: 200 })),
      buttonIndex: h % 4,
      smallBlind: 1,
      bigBlind: 2,
      rng,
    })
    while (!isHandComplete(state)) {
      const legal = legalActions(state)!
      const facingBet = legal.callAmount > 0
      const roll = rng()
      const type = facingBet
        ? roll < 0.3
          ? 'fold'
          : 'call'
        : roll < 0.25 && legal.canBet
          ? 'bet'
          : 'check'
      const action = type === 'bet' ? { type, amount: legal.minRaiseTo } : { type }
      recordAction(statsFor(state.players[state.toActIndex].id), type, {
        postflop: state.street !== 'preflop',
        facingBet,
      })
      state = applyAction(state, action as Parameters<typeof applyAction>[1])
    }
    recordShowdown(statsFor, state)
  }
  for (const s of Object.values(all)) {
    t.true(s.postFolds <= s.postBetsFaced && s.postBetsFaced <= s.betsFaced)
    t.true(s.postFolds <= s.foldsToBet)
    t.true(s.postBets <= s.postActions && s.postBets <= s.raises)
    t.true(s.shownBluffs <= s.shownBets && s.shownBets <= s.showdowns)
    t.true(s.shownBets > 0 && s.shownBluffs > 0, 'the sweep reaches shown bluffs')
  }
})

test('stats helpers: a counter missing from an old save is zero, never NaN', (t) => {
  const old = { handsDealt: 10, vpipHands: 4 }
  t.deepEqual(fillSeatStats(old), stats(old))
  t.deepEqual(addSeatStats(stats({ postBets: 2 }), old), stats({ ...old, postBets: 2 }))
  t.deepEqual(subtractSeatStats(stats({ handsDealt: 12, postBets: 2 }), old).handsDealt, 2)
  t.is(maxSeatStats(old, stats({ handsDealt: 3, shownBets: 1 })).handsDealt, 10)
  t.truthy(deriveReads(old))
})
