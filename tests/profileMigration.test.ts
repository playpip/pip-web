// The persisted-profile migration chain. A stored profile can be years old and
// can also arrive from another device's synced row (store/sync runs the same
// chain over it), so a missed branch is not a cosmetic bug — it is a field
// arriving as `undefined` in code that assumes it exists.
//
// `migrateProfile` is exported and pure over the object it's handed, which is
// what makes this testable without a store or a DOM.

import test from 'ava'
import { migrateProfile, PERSIST_VERSION } from '@/store/profile'
import { currentChallenge } from '@/lib/challenge'
import { DEFAULT_CARD_BACK } from '@/config/cardBacks'
import { STARTING_RATING } from '@/lib/drills/rating'

/** A v11 profile: everything before challengers, nothing after. */
const v11 = () => ({
  created: true,
  name: 'Player',
  avatar: null,
  roll: 4_200,
  peakRoll: 9_000,
  stats: {
    handsPlayed: 300,
    handsWon: 90,
    biggestPot: 2_400,
    showdownsWon: 40,
    tournamentsEntered: 12,
    tournamentsWon: 3,
  },
  rollHistory: [{ t: 10, roll: 4_200 }],
  venueRecords: { garage: { entered: 4, won: 2, bestFinish: 1, fastestWinHands: 18 } },
  tendencies: {
    handsDealt: 300,
    vpipHands: 80,
    raises: 40,
    calls: 60,
    betsFaced: 120,
    foldsToBet: 50,
    showdowns: 45,
  },
  cardBack: DEFAULT_CARD_BACK.id,
  awards: { 'journey-first': 11 },
  cameFromFreeroll: false,
  castRecords: {},
  tableTalk: true,
  daily: null,
  owned: ['ocean'],
  deckFace: 'classic',
  tableFinish: null,
})

test('v11 → v12 adds the challenge fields without touching progress', (t) => {
  const before = v11()
  const after = migrateProfile(v11(), 11)

  t.deepEqual(after.challengeWins, [])
  t.is(after.challengesPlayed, 0)

  // Nothing else moved.
  t.is(after.roll, before.roll)
  t.is(after.peakRoll, before.peakRoll)
  t.deepEqual(after.stats, before.stats)
  t.deepEqual(after.awards, before.awards)
  t.deepEqual(after.venueRecords, before.venueRecords)
  t.deepEqual(after.owned, before.owned)
})

test('a migrated profile can be handed straight to the challenge rules', (t) => {
  // The failure this guards: `challengeWins` arriving `undefined` and every
  // `.includes` on it throwing the first time the home screen renders.
  const p = migrateProfile(v11(), 11)
  const challenge = currentChallenge({
    roll: p.roll,
    venueRecords: p.venueRecords,
    challengeWins: p.challengeWins,
    challengesPlayed: p.challengesPlayed,
  })
  t.truthy(challenge)
  t.is(challenge?.rematch, false)
})

test('v12 → v13 turns per-hand coaching on for an existing player', (t) => {
  // On rather than off: the read is quiet by design (most hands have none), and
  // a player who does not want it will find the toggle long before they would
  // find a setting that shipped silently off.
  const v12 = { ...v11(), challengeWins: ['doris'], challengesPlayed: 2 }
  const after = migrateProfile(v12, 12)
  t.true(after.handCoaching)
  t.deepEqual(after.challengeWins, ['doris'], 'nothing else moved')
})

test('v13 → v14 leaves haptics off for an existing player', (t) => {
  // Off, and not "off unless they seem like the type". A vibration nobody
  // asked for is the one thing in this build that can startle someone.
  const v13 = { ...v11(), challengeWins: [], challengesPlayed: 0, handCoaching: true }
  const after = migrateProfile(v13, 13)
  t.false(after.haptics)
  t.true(after.handCoaching, 'the post-hand read was not disturbed')
})

test('v14 → v15 gives an existing player an empty drill record', (t) => {
  // Empty, not seeded. There is nothing to honour — the shipped drills kept
  // nothing — and deriving an opening rating from hands played would be a
  // claim about how somebody reads a showdown made out of how they bet.
  const v14 = {
    ...v11(),
    challengeWins: [],
    challengesPlayed: 0,
    handCoaching: true,
    haptics: true,
  }
  const after = migrateProfile(v14, 14)
  t.deepEqual(after.drills, {})
  t.true(after.haptics, 'nothing else moved')
})

test('v15 → v16 gives an existing drill record an empty shape breakdown', (t) => {
  // Empty, and it cannot be anything else. The totals do not record which
  // shapes they were, so a player with two hundred answers behind them starts
  // this breakdown at zero. Splitting the totals by the generator's measured
  // shape frequencies would put four rows on the screen that describe the
  // generator rather than the player, which is the invented-authority failure
  // the whole drills build has avoided so far.
  const v15 = {
    ...v11(),
    challengeWins: [],
    challengesPlayed: 0,
    handCoaching: true,
    haptics: false,
    drills: {
      'which-hand-wins': { answered: 212, correct: 150, rating: 1_240, bestRun: 11 },
      'count-your-outs': { answered: 8, correct: 5, rating: 1_010, bestRun: 2 },
    },
  }
  const after = migrateProfile(v15, 15)

  t.deepEqual(after.drills['which-hand-wins'].shapes, {})
  t.deepEqual(after.drills['count-your-outs'].shapes, {}, 'every record, not just the first')
  // The failure this branch exists to stop: a record loading with `shapes`
  // undefined and the first answer after the upgrade throwing on it.
  t.is(after.drills['which-hand-wins'].rating, 1_240, 'the rating was not disturbed')
  t.is(after.drills['which-hand-wins'].answered, 212)
})

test('v15 → v16 is a no-op for a player who has never opened a drill', (t) => {
  const v15 = {
    ...v11(),
    challengeWins: [],
    challengesPlayed: 0,
    handCoaching: true,
    haptics: false,
    drills: {},
  }
  t.deepEqual(migrateProfile(v15, 15).drills, {})
})

test('v19 → v20 starts the priced-decision table empty, even for a busy player', (t) => {
  // A thousand hands behind them and nothing to seed from: the hands are gone,
  // and the tendency counters say how often they called, never where the money
  // went. Inventing a split would put a number on the report that describes
  // nothing. Same answer v15 gave the drills, for the same reason.
  const v19 = { ...v11(), challengeWins: [], challengesPlayed: 0, drills: {}, blackjack: null }
  const p = migrateProfile(v19, 19)
  t.is(p.reviewStats.hands, 0)
  t.is(p.reviewStats.byStreet.river.priced, 0)
  t.deepEqual(p.reviewStats.evidence, {})
})

test('v20 → v21 adds the new cosmetics on their free defaults and hands out nothing', (t) => {
  // Rings, dealer buttons and sound packs. Unlike v10 → v11, which
  // grandfathered three card backs that were genuinely being taken away, none
  // of this existed before — so an old profile starts exactly where a new one
  // does, and `owned` is not touched on the way through.
  const v20 = {
    ...v11(),
    challengeWins: [],
    challengesPlayed: 0,
    drills: {},
    blackjack: null,
    reviewStats: { hands: 0 },
    owned: ['ocean', 'back-noir'],
  }
  const p = migrateProfile(v20, 20)

  t.is(p.avatarRing, null, 'a profile was handed a ring it never chose')
  t.is(p.dealerButton, 'button-house')
  t.is(p.soundPack, 'sound-house')
  // The free defaults are genuinely free: nothing had to be bought to arrive
  // in this state, so nothing was added to the purchase list.
  t.deepEqual([...p.owned].sort(), ['back-noir', 'ocean'])
})

test('v21 → v22 seeds every drill record a history that ends on its rating', (t) => {
  // Seeded, not empty: an existing player opens the graph to a line. Two
  // points, both true: everybody started at the starting rating with nothing
  // answered, and each record is where it is now. The middle was never kept
  // and nothing here pretends it was.
  const v21 = {
    ...v11(),
    challengeWins: [],
    challengesPlayed: 0,
    drills: {
      'which-hand-wins': {
        answered: 212,
        correct: 150,
        rating: 1_240,
        bestRun: 11,
        shapes: { kicker: { answered: 30, correct: 12 } },
      },
      'count-your-outs': { answered: 8, correct: 5, rating: 1_010, bestRun: 2, shapes: {} },
    },
    blackjack: null,
    reviewStats: { hands: 0 },
    avatarRing: null,
    dealerButton: 'button-house',
    soundPack: 'sound-house',
  }
  const p = migrateProfile(v21, 21)

  t.deepEqual(p.drills['which-hand-wins'].history, [
    [0, STARTING_RATING],
    [212, 1_240],
  ])
  t.deepEqual(
    p.drills['count-your-outs'].history,
    [
      [0, STARTING_RATING],
      [8, 1_010],
    ],
    'every record, not just the first',
  )
  // Nothing else on the record moved.
  t.is(p.drills['which-hand-wins'].rating, 1_240)
  t.is(p.drills['which-hand-wins'].answered, 212)
  t.is(p.drills['which-hand-wins'].shapes.kicker.answered, 30)
})

test('v21 → v22 leaves a player who has never opened a drill with nothing', (t) => {
  const v21 = { ...v11(), challengeWins: [], challengesPlayed: 0, drills: {} }
  t.deepEqual(migrateProfile(v21, 21).drills, {})
})

test('a record migrated from before shapes still arrives with a history', (t) => {
  // The chain as a whole: a v15 record has neither `shapes` nor `history`, and
  // both branches have to fire on it in order.
  const v15 = {
    ...v11(),
    drills: { 'which-hand-wins': { answered: 5, correct: 4, rating: 1_090, bestRun: 3 } },
  }
  const rec = migrateProfile(v15, 15).drills['which-hand-wins']
  t.deepEqual(rec.shapes, {})
  t.deepEqual(rec.history.at(-1), [5, 1_090])
})

test('an ancient profile survives the whole chain', (t) => {
  // A v1 save is a name, a Roll and nothing else. Every branch has to fire.
  const ancient = { created: true, name: 'Player', avatar: null, roll: 800 }
  const p = migrateProfile(ancient, 1)

  t.is(p.cardBack, DEFAULT_CARD_BACK.id)
  t.is(p.peakRoll, 800)
  t.deepEqual(p.awards, {})
  t.deepEqual(p.castRecords, {})
  t.deepEqual(p.challengeWins, [])
  t.is(p.challengesPlayed, 0)
  t.true(p.handCoaching)
  t.true(p.showOdds)
  t.false(p.cardsFaceDown)
  t.false(p.haptics)
  t.deepEqual(p.drills, {})
  t.is(p.reviewStats.hands, 0)
  t.is(p.avatarRing, null)
  t.is(p.dealerButton, 'button-house')
  t.is(p.soundPack, 'sound-house')
  // v10 → v11 grandfathers the three card backs that moved into the Chip Shop.
  t.deepEqual([...p.owned].sort(), ['midnight', 'ocean', 'slate'])
})

test('migrating an already-current profile is a no-op', (t) => {
  const current = {
    ...v11(),
    challengeWins: ['doris'],
    challengesPlayed: 2,
    drills: {
      'which-hand-wins': {
        answered: 40,
        correct: 31,
        rating: 1_120,
        bestRun: 9,
        shapes: { category: { answered: 21, correct: 19 }, kicker: { answered: 12, correct: 5 } },
        history: [
          [0, 1_000],
          [17, 1_060],
          [40, 1_120],
        ],
      },
    },
  }
  const p = migrateProfile(structuredClone(current), PERSIST_VERSION)
  t.deepEqual(p.challengeWins, ['doris'])
  t.is(p.challengesPlayed, 2)
  // The one that would be silent: a chain that reset `drills` on a current
  // profile would wipe a rating on every load and nothing would report it.
  t.is(p.drills['which-hand-wins'].rating, 1_120)
  t.is(p.drills['which-hand-wins'].bestRun, 9)
  // The same failure one level down, and it is the one the v16 branch could
  // plausibly cause: emptying `shapes` on a profile that is already current.
  t.is(p.drills['which-hand-wins'].shapes.kicker.answered, 12)
  // And again for the v22 branch: re-seeding a current history would flatten a
  // real line into two points on every load.
  t.is(p.drills['which-hand-wins'].history.length, 3)
})

test('v22 → v23 seeds the Daily streak from the last Daily played', (t) => {
  const played = migrateProfile(
    { ...v11(), daily: { date: '2026-10-06', dayNo: 83, place: 2, hands: 30 } },
    22,
  )
  t.deepEqual(played.streak, { current: 1, best: 1, lastDate: '2026-10-06' })
  const never = migrateProfile(v11(), 22)
  t.deepEqual(never.streak, { current: 0, best: 0, lastDate: null })
})

test('the whole chain ends with a Daily streak', (t) => {
  t.true(PERSIST_VERSION >= 23)
  t.truthy(migrateProfile(v11(), 11).streak)
})

test('v24 → v25 puts the getting-started checklist away for an existing player', (t) => {
  const v24 = { created: true, name: 'Ada', roll: 900 } as Record<string, unknown>
  const after = migrateProfile(v24, 24) as unknown as { gettingStartedDismissed: boolean }
  t.true(after.gettingStartedDismissed)
})

test('v25 → v26 keeps the win odds on for an existing player', (t) => {
  const v25 = { created: true, name: 'Ada', roll: 900 } as Record<string, unknown>
  const after = migrateProfile(v25, 25) as unknown as { showOdds: boolean }
  t.true(after.showOdds)
})

test('a player who switched the win odds off keeps them off', (t) => {
  const current = { ...v11(), showOdds: false }
  t.false(migrateProfile(current, PERSIST_VERSION).showOdds)
})

test('v42 → v43 leaves the cards face up for an existing player', (t) => {
  const v42 = { created: true, name: 'Ada', roll: 900 } as Record<string, unknown>
  t.false(migrateProfile(v42, 42).cardsFaceDown)
  t.true(migrateProfile({ ...v42, cardsFaceDown: true }, PERSIST_VERSION).cardsFaceDown)
})

test('v36: stats saved before the reads were split keep their counts and gain the new counters at zero', (t) => {
  const old = {
    handsDealt: 300,
    vpipHands: 80,
    raises: 40,
    calls: 60,
    betsFaced: 120,
    foldsToBet: 50,
    showdowns: 45,
  }
  const p = migrateProfile(
    {
      created: true,
      name: 'Player',
      avatar: null,
      roll: 800,
      tendencies: { ...old },
      castRecords: { doris: { stats: { ...old }, kos: 2 } },
    },
    35,
  )
  const added = {
    preHands: 0,
    preRaiseHands: 0,
    postActions: 0,
    postBets: 0,
    postBetsFaced: 0,
    postFolds: 0,
    shownBets: 0,
    shownBluffs: 0,
  }
  t.deepEqual(p.tendencies, { ...old, ...added })
  t.deepEqual(p.castRecords.doris, { stats: { ...old, ...added }, kos: 2 })
})
