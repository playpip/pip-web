import { readFileSync } from 'node:fs'
import test from 'ava'
import {
  act,
  addPlayer,
  around,
  award,
  blindsFor,
  canDealNext,
  dealt,
  liveLegal,
  livePot,
  type LiveGame,
  type LiveSetup,
  MAX_PLAYERS,
  newGame,
  nextHand,
  positions,
  rebuy,
  runningOut,
  setSittingOut,
  toAct,
  turnTo,
  winner,
} from '@/lib/inPerson/game'
import { mulberry32 } from '@/lib/poker/cards'

// The game played in person (docs/in-person.md). The betting is the engine's
// and tested there; these are the parts that are this module's: what the phone
// says next, who won, and that no chip is ever made or lost by a table telling
// it so.

const setup = (over: Partial<LiveSetup> = {}): LiveSetup => ({
  names: ['Ana', 'Ben', 'Cam'],
  stack: 1000,
  smallBlind: 10,
  bigBlind: 20,
  raiseEvery: 0,
  rebuys: true,
  ...over,
})

const start = (over?: Partial<LiveSetup>) => newGame(setup(over), 0)
const who = (game: LiveGame) => toAct(game)?.name
const stacks = (game: LiveGame) => game.players.map((p) => p.stack)
/** Set stacks between hands, for a spot that needs uneven ones. */
const withStacks = (game: LiveGame, chips: number[]): LiveGame => ({
  ...game,
  players: game.players.map((p, i) => ({ ...p, stack: chips[i] })),
})
/** Fold round to a finished hand. */
function foldOut(game: LiveGame): LiveGame {
  let g = game.step.type === 'deal' ? dealt(game) : game
  while (g.step.type === 'act') g = act(g, { type: liveLegal(g)!.canCheck ? 'check' : 'fold' })
  return g
}

test('a hand goes deal, bet, flop, bet, turn, bet, river, bet, who won', (t) => {
  let g = start()
  t.is(g.step.type, 'deal')
  t.deepEqual(positions(g), { dealer: 'p1', small: 'p2', big: 'p3' })
  g = dealt(g)
  t.is(who(g), 'Ana')
  g = act(g, { type: 'call' })
  g = act(g, { type: 'call' })
  t.is(who(g), 'Cam')
  g = act(g, { type: 'check' })
  for (const count of [3, 1, 1]) {
    t.deepEqual(g.step, { type: 'board', count })
    t.false(runningOut(g))
    g = dealt(g)
    for (const name of ['Ben', 'Cam', 'Ana']) {
      t.is(who(g), name)
      g = act(g, { type: 'check' })
    }
  }
  t.is(g.step.type, 'showdown')
  t.is(livePot(g), 60)
  // Whatever the engine made of its own cards, nobody has been paid yet.
  t.deepEqual(
    g.hand.players.map((p) => p.stack),
    [980, 980, 980],
  )
  g = award(g, ['p2'])
  t.is(g.step.type, 'result')
  t.deepEqual(stacks(g), [980, 1040, 980])
})

test('everybody folding ends the hand without asking who won', (t) => {
  const g = foldOut(start())
  t.deepEqual(g.step, { type: 'result', awards: [{ amount: 30, winners: ['p3'] }] })
  t.deepEqual(stacks(g), [1000, 990, 1010])
})

test('the deal moves one seat, and heads-up the dealer is the small blind', (t) => {
  let g = nextHand(foldOut(start()), 0)
  t.is(g.dealerId, 'p2')
  t.is(g.handNumber, 2)
  g = nextHand(withStacks(foldOut(g), [1000, 2000, 0]), 0)
  // Cam is out, so the deal goes past them to Ana.
  t.is(g.dealerId, 'p1')
  t.deepEqual(positions(g), { dealer: 'p1', small: 'p1', big: 'p2' })
  t.is(who(dealt(g)), 'Ana')
})

test('all in: the board is still turned a street at a time, then side pots before the main one', (t) => {
  let g = nextHand(withStacks(foldOut(start()), [100, 300, 1000]), 0)
  // Ben deals, Cam and Ana are the blinds.
  g = dealt(g)
  t.is(who(g), 'Ben')
  g = act(g, { type: 'raise', amount: 300 })
  g = act(g, { type: 'raise', amount: 1000 })
  g = act(g, { type: 'call' })
  for (const count of [3, 1, 1]) {
    t.deepEqual(g.step, { type: 'board', count })
    t.true(runningOut(g))
    g = dealt(g)
  }
  // Cam's 700 nobody could call comes straight back, and is not a question.
  t.deepEqual(g.step, {
    type: 'showdown',
    pot: 1,
    awards: [{ amount: 700, winners: ['p3'], returned: true }],
  })
  t.throws(() => award(g, ['p1']), { message: /cannot win/ })
  t.throws(() => award(g, []), { message: /cannot win/ })
  g = award(g, ['p2'])
  g = award(g, ['p1'])
  t.deepEqual(stacks(g), [300, 400, 700])
})

test('a split pot gives the odd chip to the first winner left of the dealer', (t) => {
  let g = dealt(start({ smallBlind: 5, bigBlind: 15 }))
  g = act(g, { type: 'call' })
  g = act(g, { type: 'fold' })
  g = act(g, { type: 'check' })
  while (g.step.type !== 'showdown') {
    g = g.step.type === 'board' ? dealt(g) : act(g, { type: 'check' })
  }
  t.is(livePot(g), 35)
  g = award(g, ['p1', 'p3'])
  t.deepEqual(stacks(g), [1002, 995, 1003])
})

test('a short all-in does not let somebody who has acted raise again', (t) => {
  let g = nextHand(withStacks(foldOut(start()), [130, 1000, 1000]), 0)
  g = dealt(g)
  g = act(g, { type: 'raise', amount: 100 })
  g = act(g, { type: 'call' })
  g = act(g, { type: 'raise', amount: 130 })
  t.is(who(g), 'Ben')
  t.is(liveLegal(g)!.callAmount, 30)
  t.false(liveLegal(g)!.canRaise)
  t.throws(() => act(g, { type: 'raise', amount: 400 }), { message: /Cannot raise/ })
})

test('nobody is offered a raise when everyone else is all in', (t) => {
  let g = nextHand(withStacks(foldOut(start({ names: ['Ana', 'Ben'] })), [1500, 500]), 0)
  g = dealt(g)
  g = act(g, { type: 'raise', amount: 500 })
  t.is(who(g), 'Ana')
  t.false(liveLegal(g)!.canRaise)
  t.true(liveLegal(g)!.canCall)
})

test('blinds rise between hands, one level at a time however long it has been', (t) => {
  const min = 60_000
  let g = start({ raiseEvery: 10 })
  g = nextHand(foldOut(g), 9 * min)
  t.is(g.hand.bigBlind, 20)
  g = nextHand(foldOut(g), 300 * min)
  t.is(g.hand.bigBlind, 40)
  g = nextHand(foldOut(g), 301 * min)
  t.is(g.hand.bigBlind, 40)
  g = nextHand(foldOut(g), 310 * min)
  t.is(g.hand.bigBlind, blindsFor(g.setup, 2).bigBlind)
})

test('between hands: rebuy, sit out and arrive late, and not during one', (t) => {
  t.throws(() => rebuy(start(), 'p1'))
  t.throws(() => addPlayer(start(), 'Dee'))
  let g = withStacks(foldOut(start()), [0, 0, 3000])
  t.is(winner(g)?.name, 'Cam')
  t.false(canDealNext(g))
  t.throws(() => nextHand(g, 0))
  g = rebuy(g, 'p1')
  t.deepEqual(stacks(g), [1000, 0, 3000])
  t.is(winner(g), null)
  t.true(canDealNext(g))
  // Chips in front of you are not topped up.
  t.deepEqual(stacks(rebuy(g, 'p1')), stacks(g))
  g = addPlayer(g, 'Dee')
  g = nextHand(setSittingOut(g, 'p1', true), 0)
  t.deepEqual(
    g.hand.players.map((p) => p.name),
    ['Cam', 'Dee'],
  )
  t.throws(() => rebuy(withStacks(foldOut(start({ rebuys: false })), [0, 1, 1]), 'p1'))
})

test('every way a table can answer keeps every chip', (t) => {
  for (let seed = 1; seed <= 150; seed++) {
    const rng = mulberry32(seed)
    const pick = (n: number) => Math.floor(rng() * n)
    const seats = 2 + pick(MAX_PLAYERS - 1)
    let g = newGame(setup({ names: Array(seats).fill('') }), 0)
    const total = seats * 1000
    for (let i = 0; i < 400; i++) {
      if (g.step.type === 'deal' || g.step.type === 'board') g = dealt(g)
      else if (g.step.type === 'act') {
        const legal = liveLegal(g)!
        const roll = rng()
        if ((legal.canBet || legal.canRaise) && roll < 0.3) {
          const span = legal.maxRaiseTo - legal.minRaiseTo
          const amount = roll < 0.1 ? legal.maxRaiseTo : legal.minRaiseTo + pick(span + 1)
          g = act(g, { type: legal.canBet ? 'bet' : 'raise', amount })
        } else if (legal.canCheck) g = act(g, { type: 'check' })
        else g = act(g, { type: roll < 0.7 ? 'call' : 'fold' })
      } else if (g.step.type === 'showdown') {
        const { eligible } = g.hand.pots[g.step.pot]
        g = award(g, rng() < 0.2 ? eligible : [eligible[pick(eligible.length)]])
      } else {
        t.is(
          stacks(g).reduce((a, b) => a + b, 0),
          total,
          `seed ${seed}`,
        )
        t.true(stacks(g).every((s) => s >= 0 && Number.isInteger(s)))
        if (winner(g)) break
        g = nextHand(g, 0)
      }
    }
  }
})

test('names go round the phone clockwise, and everybody gets a place', (t) => {
  t.deepEqual(around([1, 2, 3, 4]), { bottom: [1], left: [2], top: [3], right: [4] })
  for (let n = 2; n <= MAX_PLAYERS; n++) {
    const seats = Array.from({ length: n }, (_, i) => i)
    const { bottom, left, top, right } = around(seats)
    t.deepEqual([...bottom, ...left, ...top, ...right], seats)
    t.is(left.length, right.length)
    t.true(left.length <= 1 && bottom.length > 0 && bottom.length <= 4 && top.length <= 4)
  }
})

test('picking an option in the set-up form does not submit it', (t) => {
  // A button in a form is a submit button unless it says otherwise, so choosing
  // the starting chips started the game (v1.80.0).
  for (const file of ['ui/segmented', 'inPerson/InPersonSetup']) {
    const source = readFileSync(new URL(`../src/components/${file}.tsx`, import.meta.url), 'utf-8')
    const buttons = source.split('<button').slice(1)
    t.true(buttons.length > 0)
    for (const button of buttons) t.regex(button.split('className')[0], /type="(button|submit)"/)
  }
})

test('the middle follows the betting round the table and never unwinds', (t) => {
  let angle = 0
  const seen = (['left', 'top', 'right', 'bottom', 'left'] as const).map((edge) => {
    angle = turnTo(angle, edge)
    return angle
  })
  t.deepEqual(seen, [90, 180, 270, 360, 450])
  t.is(turnTo(450, 'left'), 450)
  // Heads-up is half a turn each time, onwards. An undo is a quarter back.
  t.is(turnTo(180, 'bottom'), 360)
  t.is(turnTo(450, 'bottom'), 360)
})
