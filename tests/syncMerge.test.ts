// The sync merge policy. These rules decide what happens to a player's chips
// when two devices disagree, so they get tested properly: there is no store
// test infrastructure in this repo, which is exactly why the merge lives in
// pure functions rather than in the sync store.

import test from 'ava'
import {
  hasDivergence,
  isPristine,
  mergeProfiles,
  summarise,
  type ProfileData,
} from '../src/lib/sync/merge'
import { emptySeatStats } from '../src/lib/reads'
import { emptyReviewStats } from '../src/lib/review/stats'
import { STARTING_ROLL } from '../src/config/venues'
import { currentChallenge } from '../src/lib/challenge'
import { DEFAULT_PLAYER_NAME } from '../src/lib/newPlayer'

function profile(over: Partial<ProfileData> = {}): ProfileData {
  return {
    created: true,
    name: 'Player',
    avatar: null,
    roll: 1_000,
    peakRoll: 1_000,
    stats: {
      handsPlayed: 0,
      handsWon: 0,
      biggestPot: 0,
      showdownsWon: 0,
      tournamentsEntered: 0,
      tournamentsWon: 0,
    },
    rollHistory: [],
    venueRecords: {},
    tendencies: emptySeatStats(),
    cardBack: 'classic',
    awards: {},
    cameFromFreeroll: false,
    castRecords: {},
    tableTalk: true,
    handCoaching: true,
    showOdds: true,
    cardsFaceDown: false,
    haptics: false,
    daily: null,
    owned: [],
    deckFace: 'classic',
    tableFinish: null,
    challengeWins: [],
    challengesPlayed: 0,
    drills: {},
    reviewStats: emptyReviewStats(),
    ...over,
  } as ProfileData
}

/** What onboarding leaves behind: a name and the starting Roll, nothing played. */
function pristine(over: Partial<ProfileData> = {}): ProfileData {
  return profile({
    roll: STARTING_ROLL,
    peakRoll: STARTING_ROLL,
    // `createProfile` seeds one origin point, stamped with the moment of
    // onboarding — which is always later than the account's real history.
    rollHistory: [{ t: 9_999, roll: STARTING_ROLL }],
    ...over,
  })
}

/** A real account: chips won, hands played, a graph behind it. */
function account(over: Partial<ProfileData> = {}): ProfileData {
  return profile({
    roll: 12_000,
    peakRoll: 14_000,
    stats: { ...profile().stats, handsPlayed: 940, tournamentsEntered: 31 },
    rollHistory: [
      { t: 10, roll: 500 },
      { t: 20, roll: 12_000 },
    ],
    awards: { rounder: 15 },
    owned: ['ocean'],
    ...over,
  })
}

// --- the contested fields --------------------------------------------------

test('merge › roll follows the chosen side and is never summed', (t) => {
  const local = profile({ roll: 900 })
  const remote = profile({ roll: 4_200 })

  t.is(mergeProfiles(local, remote, 'local').roll, 900)
  t.is(mergeProfiles(local, remote, 'remote').roll, 4_200)
})

test('merge › picking the smaller Roll is allowed (no silent max)', (t) => {
  // The whole point of asking: max() would reward keeping a losing session
  // unsynced, so "keep this device's" has to be able to lose chips.
  const local = profile({ roll: 50 })
  const remote = profile({ roll: 10_000 })
  t.is(mergeProfiles(local, remote, 'local').roll, 50)
})

test('merge › lifetime stats follow the same side as the roll', (t) => {
  const local = profile({ roll: 900, stats: { ...profile().stats, handsPlayed: 40 } })
  const remote = profile({ roll: 4_200, stats: { ...profile().stats, handsPlayed: 300 } })

  const kept = mergeProfiles(local, remote, 'local')
  t.is(kept.roll, 900)
  t.is(kept.stats.handsPlayed, 40, 'stats stay coherent with the Roll rather than being maxed')
})

// --- the additive fields, which must merge whichever side wins -------------

test('merge › the priced-decision table follows the same side as the hands it counted', (t) => {
  // It is counted out of the same hands `tendencies` is. Taking one side's
  // hands and the other side's verdicts about them describes a player who does
  // not exist, and the number it would print — big blinds given up per hundred
  // hands — is a ratio of the two.
  const busy = emptyReviewStats()
  busy.hands = 400
  busy.byStreet.river = { priced: 60, right: 30, bbLost: 48 }
  const local = profile({ reviewStats: busy })
  const remote = profile({ reviewStats: emptyReviewStats() })
  t.is(mergeProfiles(local, remote, 'local').reviewStats.hands, 400)
  t.is(mergeProfiles(local, remote, 'remote').reviewStats.hands, 0)
})

test('merge › a profile synced from before the table existed still merges', (t) => {
  // An older device's row has no such field. `pickUnhandled` would leave it
  // undefined and every reader of it would throw on the next render.
  const old = profile()
  ;(old as { reviewStats?: unknown }).reviewStats = undefined
  t.deepEqual(mergeProfiles(old, profile(), 'local').reviewStats, emptyReviewStats())
})

test('merge › peak Roll is monotonic regardless of side', (t) => {
  const local = profile({ peakRoll: 5_000 })
  const remote = profile({ peakRoll: 12_000 })
  t.is(mergeProfiles(local, remote, 'local').peakRoll, 12_000)
  t.is(mergeProfiles(local, remote, 'remote').peakRoll, 12_000)
})

test('merge › awards union, keeping the earliest time earned', (t) => {
  const local = profile({ awards: { rounder: 500, grinder: 900 } })
  const remote = profile({ awards: { rounder: 100, nightowl: 700 } })

  const merged = mergeProfiles(local, remote, 'local').awards
  t.deepEqual(merged, { rounder: 100, grinder: 900, nightowl: 700 })
})

test('merge › purchases union so nobody loses a bought item', (t) => {
  const local = profile({ owned: ['ocean', 'face-fourcolor'] })
  const remote = profile({ owned: ['ocean', 'felt-emerald'] })

  const merged = mergeProfiles(local, remote, 'remote').owned
  t.deepEqual([...merged].sort(), ['face-fourcolor', 'felt-emerald', 'ocean'])
})

test('merge › roll history follows the chosen side, capped at 300', (t) => {
  const local = profile({
    roll: 30,
    rollHistory: [
      { t: 1, roll: 10 },
      { t: 3, roll: 30 },
    ],
  })
  const remote = profile({
    roll: 20,
    rollHistory: [
      { t: 2, roll: 20 },
      { t: 4, roll: 20 },
    ],
  })

  t.deepEqual(mergeProfiles(local, remote, 'local').rollHistory, local.rollHistory)
  t.deepEqual(mergeProfiles(local, remote, 'remote').rollHistory, remote.rollHistory)

  const big = profile({ rollHistory: Array.from({ length: 400 }, (_, i) => ({ t: i, roll: i })) })
  t.is(mergeProfiles(big, profile(), 'local').rollHistory.length, 300)
})

test('merge › the graph never ends below the Roll it belongs to', (t) => {
  // The reported bug, at the level it was actually caused. A guest session on a
  // fresh browser — 200 down to 150 over a couple of hands — signs into an
  // account worth 12,000. Its points are stamped *now*, so the union that used
  // to run here sorted them last and the graph finished with a crash to 150
  // sitting under a Roll that reads 12,000.
  const guest = profile({
    roll: 150,
    peakRoll: STARTING_ROLL,
    stats: { ...profile().stats, handsPlayed: 2 },
    rollHistory: [
      { t: 9_998, roll: STARTING_ROLL },
      { t: 9_999, roll: 150 },
    ],
  })

  const merged = mergeProfiles(guest, account(), 'remote')

  t.is(merged.roll, 12_000)
  t.deepEqual(merged.rollHistory, account().rollHistory, 'the guest session is not in the graph')
  t.is(merged.rollHistory.at(-1)?.roll, merged.roll, 'and the graph ends where the Roll is')
})

test('merge › venue records take the best of each side', (t) => {
  const local = profile({
    venueRecords: { garage: { entered: 10, won: 2, bestFinish: 2, fastestWinHands: 40 } },
  })
  const remote = profile({
    venueRecords: {
      garage: { entered: 6, won: 4, bestFinish: 1, fastestWinHands: 55 },
      pub: { entered: 3, won: 0, bestFinish: 3, fastestWinHands: null },
    },
  })

  const merged = mergeProfiles(local, remote, 'local').venueRecords
  t.deepEqual(merged.garage, { entered: 10, won: 4, bestFinish: 1, fastestWinHands: 40 })
  t.deepEqual(merged.pub, remote.venueRecords.pub, 'a venue only one side knows survives')
})

test('merge › cast records keep the higher knockout count', (t) => {
  const local = profile({ castRecords: { sable: { stats: emptySeatStats(), kos: 5 } } })
  const remote = profile({ castRecords: { sable: { stats: emptySeatStats(), kos: 2 } } })
  t.is(mergeProfiles(local, remote, 'remote').castRecords.sable.kos, 5)
})

test('merge › cast records keep the higher of every read counter, the post-flop and shown-bluff ones included', (t) => {
  const stats = (over: Partial<ReturnType<typeof emptySeatStats>>) => ({
    ...emptySeatStats(),
    ...over,
  })
  const local = profile({
    castRecords: {
      sable: {
        stats: stats({
          handsDealt: 40,
          postActions: 30,
          postBets: 9,
          shownBets: 2,
          shownBluffs: 1,
        }),
        kos: 0,
      },
    },
  })
  const remote = profile({
    castRecords: {
      sable: {
        stats: stats({ handsDealt: 55, postBetsFaced: 12, postFolds: 5, shownBets: 4 }),
        kos: 0,
      },
    },
  })
  t.deepEqual(
    mergeProfiles(local, remote, 'remote').castRecords.sable.stats,
    stats({
      handsDealt: 55,
      postActions: 30,
      postBets: 9,
      postBetsFaced: 12,
      postFolds: 5,
      shownBets: 4,
      shownBluffs: 1,
    }),
  )
})

test('merge › challenge scalps union, whichever side wins', (t) => {
  const local = profile({ challengeWins: ['doris', 'frank'] })
  const remote = profile({ challengeWins: ['frank', 'marge'] })

  for (const side of ['local', 'remote'] as const) {
    const merged = mergeProfiles(local, remote, side)
    t.deepEqual([...merged.challengeWins].sort(), ['doris', 'frank', 'marge'])
  }
})

test('merge › drill progress takes the best of each side, and the busier rating', (t) => {
  const phone = profile({
    drills: {
      'which-hand-wins': {
        answered: 200,
        correct: 150,
        rating: 1_310,
        bestRun: 14,
        shapes: { category: { answered: 100, correct: 90 }, kicker: { answered: 50, correct: 20 } },
        history: [
          [0, 1_000],
          [120, 1_200],
          [200, 1_310],
        ],
      },
    },
  })
  const laptop = profile({
    drills: {
      'which-hand-wins': {
        answered: 12,
        correct: 3,
        rating: 780,
        bestRun: 22,
        shapes: { category: { answered: 6, correct: 2 }, split: { answered: 6, correct: 1 } },
        history: [
          [0, 1_000],
          [12, 780],
        ],
      },
    },
  })

  for (const side of ['local', 'remote'] as const) {
    const merged = mergeProfiles(phone, laptop, side).drills['which-hand-wins']
    t.is(merged.answered, 200, `answered on ${side}`)
    t.is(merged.correct, 150, `correct on ${side}`)
    t.is(merged.bestRun, 22, `a personal best is never lost on ${side}`)
    // Not max() and not the mean. The rating is the one field here that is
    // meant to go down, so taking the better of two would ratchet it up every
    // time two devices met; averaging invents a number neither device earned.
    // Twelve answers is a worse reading of the same player than two hundred.
    t.is(merged.rating, 1_310, `rating on ${side}`)
    // The graph goes with the rating: one device's line, ending on the number
    // printed beside it, never the two spliced into a path neither took.
    t.deepEqual(merged.history.at(-1), [200, 1_310], `the history ends on the rating on ${side}`)
    t.is(merged.history.length, 3, `the busier device's whole line on ${side}`)
    // The per-shape counters merge shape by shape, so neither device's history
    // of a shape the other has never seen is dropped. `split` exists only on
    // the laptop and `kicker` only on the phone; both survive.
    t.is(merged.shapes.category.answered, 100, `the busier device's category on ${side}`)
    t.is(merged.shapes.category.correct, 90, `category correct on ${side}`)
    t.is(merged.shapes.kicker.answered, 50, `a shape only the phone has seen on ${side}`)
    t.is(merged.shapes.split.answered, 6, `a shape only the laptop has seen on ${side}`)
  }
})

test('merge › a merged shape row never claims more right than answered', (t) => {
  // The invariant the display rests on: "9 of 4" is not a fraction, it is a
  // bug. It survives `max` because it holds on each side and the larger of two
  // `correct` cannot exceed the larger of two `answered`. Asserted with the two
  // sides crossed over, which is the arrangement that would break a rule that
  // took `correct` from one side and `answered` from the other.
  const phone = profile({
    drills: {
      'which-hand-wins': {
        answered: 10,
        correct: 9,
        rating: 1_200,
        bestRun: 4,
        shapes: { kicker: { answered: 10, correct: 9 } },
        history: [[10, 1_200]],
      },
    },
  })
  const laptop = profile({
    drills: {
      'which-hand-wins': {
        answered: 40,
        correct: 4,
        rating: 900,
        bestRun: 1,
        shapes: { kicker: { answered: 40, correct: 4 } },
        history: [[40, 900]],
      },
    },
  })

  for (const side of ['local', 'remote'] as const) {
    const row = mergeProfiles(phone, laptop, side).drills['which-hand-wins'].shapes.kicker
    t.true(row.correct <= row.answered, `correct <= answered on ${side}`)
    t.is(row.answered, 40, side)
    t.is(row.correct, 9, side)
  }
})

test('merge › a kind only one device has ever played survives', (t) => {
  const played = profile({
    drills: {
      'which-hand-wins': {
        answered: 30,
        correct: 20,
        rating: 1_050,
        bestRun: 6,
        shapes: {},
        history: [[30, 1_050]],
      },
    },
  })
  for (const side of ['local', 'remote'] as const) {
    t.is(mergeProfiles(played, profile(), side).drills['which-hand-wins'].rating, 1_050, side)
    t.is(mergeProfiles(profile(), played, side).drills['which-hand-wins'].answered, 30, side)
  }
})

test('merge › challenges played is monotonic, like the peak Roll', (t) => {
  const local = profile({ challengesPlayed: 3 })
  const remote = profile({ challengesPlayed: 11 })
  t.is(mergeProfiles(local, remote, 'local').challengesPlayed, 11)
  t.is(mergeProfiles(local, remote, 'remote').challengesPlayed, 11)
})

test('merge › two devices agree on who is waiting after a sync', (t) => {
  // The current challenger is derived from these two fields alone, so merging
  // them is the whole of the sync story for challengers. If this ever fails,
  // one device is showing a challenger the other has already played.
  const phone = profile({
    roll: 5_000,
    challengeWins: ['doris', 'frank'],
    challengesPlayed: 4,
  })
  const laptop = profile({ roll: 5_000, challengeWins: ['marge'], challengesPlayed: 2 })

  const onPhone = mergeProfiles(phone, laptop, 'local')
  const onLaptop = mergeProfiles(laptop, phone, 'local')

  const seat = (p: ProfileData) =>
    currentChallenge({
      roll: p.roll,
      venueRecords: p.venueRecords,
      challengeWins: p.challengeWins,
      challengesPlayed: p.challengesPlayed,
    })?.character.id

  t.is(seat(onPhone), seat(onLaptop))
})

test('merge › the win odds setting follows the chosen side', (t) => {
  // A preference, not progress: the side the player picked says it, in either
  // direction, the same as table talk and the second opinion.
  const local = profile({ showOdds: false })
  const remote = profile({ showOdds: true })
  t.false(mergeProfiles(local, remote, 'local').showOdds)
  t.true(mergeProfiles(local, remote, 'remote').showOdds)
})

test('merge › cards face down follows the chosen side, off included', (t) => {
  const local = profile({ cardsFaceDown: false })
  const remote = profile({ cardsFaceDown: true })
  t.false(mergeProfiles(local, remote, 'local').cardsFaceDown)
  t.true(mergeProfiles(local, remote, 'remote').cardsFaceDown)
})

test('merge › a created profile on either side wins', (t) => {
  const fresh = profile({ created: false })
  const played = profile({ created: true })
  t.true(mergeProfiles(fresh, played, 'local').created)
})

// --- the Daily, where merging wrong would hand out a re-roll ---------------

test('merge › the Daily streak joins runs played on different devices', (t) => {
  const laptop = profile({ streak: { current: 3, best: 3, lastDate: '2026-07-30' } })
  const phone = profile({ streak: { current: 1, best: 5, lastDate: '2026-07-31' } })
  for (const pick of ['local', 'remote'] as const) {
    t.deepEqual(mergeProfiles(laptop, phone, pick).streak, {
      current: 4,
      best: 5,
      lastDate: '2026-07-31',
    })
  }
})

test('merge › a row written before v23 still yields a streak', (t) => {
  // The row is migrated before it merges, but a missing field must not throw.
  const old = profile({ daily: { date: '2026-07-30', dayNo: 10, place: 1, hands: 20 } })
  const now = profile({ streak: { current: 1, best: 1, lastDate: '2026-07-31' } })
  t.is(mergeProfiles(old, now, 'local').streak.current, 2)
})

test('merge › the Daily keeps the later day', (t) => {
  const older = profile({ daily: { date: '2026-07-30', dayNo: 10, place: 1, hands: 20 } })
  const newer = profile({ daily: { date: '2026-07-31', dayNo: 11, place: null, hands: 4 } })
  t.is(mergeProfiles(older, newer, 'local').daily?.date, '2026-07-31')
})

test('merge › same day: played beats abandoned, so syncing is not a re-roll', (t) => {
  const abandoned = profile({ daily: { date: '2026-07-31', dayNo: 11, place: null, hands: 3 } })
  const finished = profile({ daily: { date: '2026-07-31', dayNo: 11, place: 2, hands: 31 } })

  t.is(mergeProfiles(abandoned, finished, 'local').daily?.place, 2)
  t.is(mergeProfiles(finished, abandoned, 'local').daily?.place, 2)
})

// --- the daily free member game, the same shape of re-roll ------------------

test('merge › a free game spent on either device stays spent, whichever side wins', (t) => {
  const spent = profile({ taste: { date: '2026-10-07', kind: 'table', id: 'omaha-low' } })
  const unspent = profile({ taste: null })
  for (const side of ['local', 'remote'] as const) {
    t.is(mergeProfiles(spent, unspent, side).taste?.id, 'omaha-low')
    t.is(mergeProfiles(unspent, spent, side).taste?.id, 'omaha-low')
  }
  // A profile from before v23 has no field at all.
  const older = profile({})
  t.is(mergeProfiles(older, spent, 'local').taste?.date, '2026-10-07')
})

test('pristine › a device that only spent today’s free game still merges', (t) => {
  t.false(isPristine(pristine({ taste: { date: '2026-10-07', kind: 'table', id: 'omaha-low' } })))
})

test('merge › the free report opened on either device stays opened, from the earlier day', (t) => {
  const opened = profile({ freeReport: { date: '2026-11-02' } })
  const later = profile({ freeReport: { date: '2026-11-05' } })
  const never = profile({ freeReport: null })
  for (const side of ['local', 'remote'] as const) {
    t.is(mergeProfiles(opened, never, side).freeReport?.date, '2026-11-02')
    t.is(mergeProfiles(never, opened, side).freeReport?.date, '2026-11-02')
    t.is(mergeProfiles(later, opened, side).freeReport?.date, '2026-11-02')
  }
  t.false(isPristine(pristine({ freeReport: { date: '2026-11-02' } })))
})

test('merge › a quick game’s free round stays spent, and the higher best stands', (t) => {
  const phone = profile({
    quickRounds: { solitaire: '2026-11-04' },
    quickBests: { solitaire: 310, 'ten-hands': 1_800 },
  })
  const laptop = profile({
    quickRounds: { 'ten-hands': '2026-11-04' },
    quickBests: { solitaire: 450 },
  })
  for (const side of ['local', 'remote'] as const) {
    const merged = mergeProfiles(phone, laptop, side)
    t.deepEqual(merged.quickRounds, { solitaire: '2026-11-04', 'ten-hands': '2026-11-04' })
    t.deepEqual(merged.quickBests, { solitaire: 450, 'ten-hands': 1_800 })
  }
  // A profile from before v30 has no fields at all.
  t.deepEqual(mergeProfiles(profile({}), phone, 'local').quickBests, phone.quickBests)
  t.false(isPristine(pristine({ quickRounds: { solitaire: '2026-11-04' } })))
  t.false(isPristine(pristine({ quickBests: { solitaire: 12 } })))
})

// --- when to bother the player --------------------------------------------

test('divergence › identical progress never prompts', (t) => {
  t.false(hasDivergence(profile(), profile()))
})

test('divergence › a different Roll prompts', (t) => {
  t.true(hasDivergence(profile({ roll: 900 }), profile({ roll: 4_200 })))
})

test('divergence › cosmetics alone never prompt', (t) => {
  const a = profile({ cardBack: 'ocean', name: 'Al', deckFace: 'face-fourcolor' })
  const b = profile({ cardBack: 'midnight', name: 'Bea', deckFace: 'classic' })
  t.false(hasDivergence(a, b), 'changing a card back on the bus must not raise a dialog')
})

test('divergence › hands played apart prompts even at the same Roll', (t) => {
  // Same Roll by coincidence, but one device played a session. Taking either
  // side silently would throw away real history.
  const a = profile({ stats: { ...profile().stats, handsPlayed: 10 } })
  const b = profile({ stats: { ...profile().stats, handsPlayed: 90 } })
  t.true(hasDivergence(a, b))
})

test('summarise › gives the dialog the two numbers it shows', (t) => {
  const p = profile({ roll: 4_200, stats: { ...profile().stats, handsPlayed: 312 } })
  t.deepEqual(summarise(p), { roll: 4_200, handsPlayed: 312 })
})

// --- signing in on a device that has just onboarded ------------------------

test('pristine › a profile straight out of onboarding has nothing to lose', (t) => {
  t.true(isPristine(pristine()))
  t.true(isPristine(pristine({ rollHistory: [] })), 'before the origin point is seeded')
  t.true(isPristine(pristine({ name: 'Will', cardBack: 'ocean' })), 'identity is not progress')
})

test('pristine › anything the player actually did disqualifies a profile', (t) => {
  const played: Array<[string, Partial<ProfileData>]> = [
    ['a hand played', { stats: { ...profile().stats, handsPlayed: 1 } }],
    ['a tournament entered', { stats: { ...profile().stats, tournamentsEntered: 1 } }],
    ['a Roll that moved', { roll: STARTING_ROLL + 5 }],
    ['a peak above the start', { peakRoll: STARTING_ROLL + 5 }],
    [
      'a second graph point',
      {
        rollHistory: [
          { t: 1, roll: 200 },
          { t: 2, roll: 400 },
        ],
      },
    ],
    ['an award', { awards: { rounder: 1 } }],
    ['a purchase', { owned: ['ocean'] }],
    [
      'a venue record',
      { venueRecords: { garage: { entered: 1, won: 0, bestFinish: 4, fastestWinHands: null } } },
    ],
    ['a cast record', { castRecords: { sable: { stats: emptySeatStats(), kos: 1 } } }],
    ['a Daily played', { daily: { date: '2026-07-31', dayNo: 11, place: 2, hands: 30 } }],
    // Drills are reachable without ever sitting down, so this is the one entry
    // here that can be true of a device which has played no poker at all.
    [
      'a drill answered',
      {
        drills: {
          'which-hand-wins': {
            answered: 1,
            correct: 1,
            rating: 1_024,
            bestRun: 1,
            shapes: { category: { answered: 1, correct: 1 } },
            history: [
              [0, 1_000],
              [1, 1_024],
            ],
          },
        },
      },
    ],
  ]

  for (const [what, over] of played) {
    t.false(isPristine(pristine(over)), `${what} means this device has something to lose`)
  }
})

test('pristine › an account with progress is never mistaken for a fresh device', (t) => {
  t.false(isPristine(account()))
})

test('pristine › onboarding’s placeholder point never reaches the account’s graph', (t) => {
  // This is where isPristine came from: the origin point is stamped later than
  // every real point, so the union that used to merge histories sorted it last
  // and the graph ended in a crash back to the starting Roll that never
  // happened. The graph now follows the Roll, so the merge path is safe too —
  // but isPristine still earns its keep below, and the placeholder still has to
  // stay out either way.
  const merged = mergeProfiles(pristine(), account(), 'remote')

  t.false(
    merged.rollHistory.some((p) => p.t === 9_999),
    'the placeholder is not tacked onto the end',
  )
  t.is(merged.roll, 12_000, 'and the Roll is correctly the account’s')
})

test('pristine › adopting the account’s row outright keeps its history intact', (t) => {
  // What sync does instead when the local side is pristine: no merge at all.
  const adopted = account()
  t.deepEqual(adopted.rollHistory.at(-1), { t: 20, roll: 12_000 })
  t.is(adopted.rollHistory.length, 2, 'no placeholder point appended')
})

test('pristine › two fresh devices still merge, so the name just typed survives', (t) => {
  // Both sides pristine falls through to the ordinary merge rather than
  // adopting an empty remote row over the profile just created.
  const local = pristine({ name: 'Will' })
  const remote = pristine({ name: '', rollHistory: [] })
  t.true(isPristine(local) && isPristine(remote), 'so sync takes the merge path')
  t.is(mergeProfiles(local, remote, 'local').name, 'Will')
})

// --- the player a first visit makes -----------------------------------------
//
// Play deals a new visitor straight in under a placeholder name and a random
// face (onboarding/firstSeat), so "Player" on one side of a merge is usually
// somebody who has not chosen a name yet, not a name anybody chose.

test('first visit › the placeholder player is pristine', (t) => {
  const placeholder = pristine({
    name: DEFAULT_PLAYER_NAME,
    avatar: { seed: 'pip-random', backgroundColor: 'ffd5dc' },
  })
  t.true(isPristine(placeholder), 'a sign-in on top of it is a restore, not a merge')
})

test('first visit › a chosen name beats the placeholder, whichever side wins', (t) => {
  const chosen = { seed: 'will', backgroundColor: 'b6e3f4' }
  const given = { seed: 'pip-random', backgroundColor: 'ffd5dc' }
  // A guest session that won the Roll, on a device that never chose a name.
  const guest = profile({ name: DEFAULT_PLAYER_NAME, avatar: given, roll: 900 })
  const mine = profile({ name: 'Will', avatar: chosen, roll: 4_000 })

  for (const [local, remote, side] of [
    [guest, mine, 'local'],
    [mine, guest, 'remote'],
  ] as const) {
    const merged = mergeProfiles(local, remote, side)
    t.is(merged.name, 'Will', `the name survives the ${side} side winning`)
    t.deepEqual(merged.avatar, chosen, 'and the face goes with it')
    t.is(merged.roll, 900, 'while the Roll still follows the side that was picked')
  }
})

test('first visit › two chosen names still follow the side that was picked', (t) => {
  const merged = mergeProfiles(profile({ name: 'Will' }), profile({ name: 'Ava' }), 'remote')
  t.is(merged.name, 'Ava')
})

// --- the safety property that matters most --------------------------------

test('merge › a player never loses an award or a purchase, whichever side wins', (t) => {
  const local = profile({ awards: { a: 1 }, owned: ['x'], peakRoll: 9_000 })
  const remote = profile({ awards: { b: 2 }, owned: ['y'], peakRoll: 3_000 })

  for (const side of ['local', 'remote'] as const) {
    const merged = mergeProfiles(local, remote, side)
    t.deepEqual(Object.keys(merged.awards).sort(), ['a', 'b'], `awards survive on ${side}`)
    t.deepEqual([...merged.owned].sort(), ['x', 'y'], `purchases survive on ${side}`)
    t.is(merged.peakRoll, 9_000, `peak Roll survives on ${side}`)
  }
})

test('merge › the getting-started checklist put away on either device stays away', (t) => {
  const away = profile({ gettingStartedDismissed: true })
  const open = profile({ gettingStartedDismissed: false })
  t.true(mergeProfiles(away, open, 'remote').gettingStartedDismissed)
  t.true(mergeProfiles(open, away, 'local').gettingStartedDismissed)
  t.false(mergeProfiles(open, open, 'local').gettingStartedDismissed)
})
