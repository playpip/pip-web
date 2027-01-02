// The merge policy for cross-device sync. Pure functions, no network, no
// browser APIs, so every rule here is testable in isolation (tests/syncMerge).
//
// The problem: two devices both played offline. The phone says Roll 4,200, the
// laptop says 900. There is no clever answer, only a chosen one, and it has to
// be a rule a player can predict rather than something that quietly eats a good
// night. See docs/sync.md.
//
// The chosen rule, in one sentence: everything that can only grow merges in the
// player's favour, and everything that describes the Roll — the number itself,
// its graph and the stats beside it — follows one side that the player picks
// when the devices actually disagree.
//
// Why not a real three-way merge: it needs a common ancestor snapshot per
// device, which is a much bigger build for a single-player game where one device
// is almost always the active one. If players complain, that's the upgrade path.

import type {
  CastRecord,
  DrillRecord,
  ProfileState,
  ShapeRecord,
  VenueRecord,
} from '@/store/profile'
import { maxSeatStats } from '@/lib/reads'
import { emptyReviewStats } from '@/lib/review/stats'
import { mergeStreaks, streakFromDaily } from '@/lib/streak'
import { mergeTaste } from '@/lib/membership/taste'
import { mergeFreeReport } from '@/lib/membership/freeReport'
import { mergeFreeReview } from '@/lib/membership/freeReview'
import { mergeFocus } from '@/lib/report/focus'
import { mergeRatings } from '@/lib/rating/local'
import { mergeBests, mergeFreeRounds } from '@/lib/quick/rounds'
import { mergeChipmas } from '@/lib/chipmas'
import { mergeRewards } from '@/lib/dailyReward'
import { mergeExams } from '@/lib/exams'
import { mergeMonth } from '@/lib/month'
import { mergePlan } from '@/lib/plan'
import { mergeLoans } from '@/lib/loans'
import { STARTING_ROLL } from '@/config/venues'
import { hasPlaceholderName } from '@/lib/newPlayer'

/** The persisted half of the profile — the data fields, none of the actions. */
export type ProfileData = Omit<
  ProfileState,
  {
    [K in keyof ProfileState]: ProfileState[K] extends (...args: never[]) => unknown ? K : never
  }[keyof ProfileState]
>

/** Which side wins the fields that can't merge. */
export type Side = 'local' | 'remote'

/** Roll history is capped in the store; the merge has to respect the same cap. */
const ROLL_HISTORY_CAP = 300

/**
 * Merge two profiles.
 *
 * Additive fields always merge in the player's favour regardless of `side` —
 * they are monotonic, so gaining them can never cost anyone anything. Only the
 * Roll and the things that have to agree with it (`rollHistory`, `stats`)
 * follow the chosen side, plus the cosmetics and ephemera, which are
 * last-write-wins by nature and too cheap to prompt about.
 */
export function mergeProfiles(local: ProfileData, remote: ProfileData, side: Side): ProfileData {
  const winner = side === 'local' ? local : remote
  const loser = side === 'local' ? remote : local
  // Who the player is. A new visitor is dealt in under a placeholder name and a
  // random face (lib/newPlayer), so the side that wins the Roll can be the side
  // that never chose either. A name somebody typed beats one they were given,
  // whichever side it is on, and the face goes with the name: a random avatar
  // on someone's chosen name is still not theirs.
  const identity =
    hasPlaceholderName(winner.name) && !hasPlaceholderName(loser.name) ? loser : winner

  return {
    // Chosen side. `roll` is the currency: adding invents chips, max() rewards
    // keeping a losing session unsynced, so the player picks.
    roll: winner.roll,
    // `stats` are lifetime counters. max() per counter loses the smaller
    // device's hands; summing double-counts everything before the split. Both
    // are wrong, so they follow the same side as the Roll and stay coherent
    // with it rather than being independently wrong.
    stats: winner.stats,
    tendencies: winner.tendencies,
    // The career table of priced decisions follows them, and for the same
    // reason: it is counted hand by hand out of the same hands `tendencies` is,
    // so a merge that took one side's hands and the other side's verdicts about
    // them would describe a player who does not exist.
    reviewStats: winner.reviewStats ?? emptyReviewStats(),
    // The other half of the Roll, so it follows the Roll (lib/sync/escrow).
    // `pickUnhandled` would have taken `winner.escrow ?? loser.escrow`, which
    // is the one wrong answer available: a winner holding nothing would inherit
    // the loser's claim and owe chips its own Roll was never debited.
    escrow: winner.escrow ?? null,

    // Monotonic — always the better of the two.
    peakRoll: Math.max(local.peakRoll, remote.peakRoll),

    // Union. Awards keep the earliest timestamp: you earned it when you earned
    // it, and the other device just hadn't heard yet.
    awards: mergeAwards(local.awards, remote.awards),
    owned: Array.from(new Set([...local.owned, ...remote.owned])),

    // Challenges. `challengeWins` is a union like the awards it mirrors: you
    // beat them, and a device that hasn't heard is not evidence you didn't.
    // `challengesPlayed` is monotonic, so max() like `peakRoll`.
    //
    // The order is local's first, then remote's extras. It is meant to be
    // earliest-beaten-first and there are no timestamps to reconstruct that
    // across devices, so it is best-effort. It only steers which rematch comes
    // up once a whole band is cleared, and never who is challengeable.
    challengeWins: Array.from(new Set([...local.challengeWins, ...remote.challengeWins])),
    challengesPlayed: Math.max(local.challengesPlayed, remote.challengesPlayed),

    // The Roll's own graph, so it follows the Roll.
    //
    // This used to be a union by timestamp, which reads well right up until the
    // two sides disagree — and disagreeing is the only reason a side has to
    // lose. The losing side's points are stamped later than anything in the
    // winner's history, because being the more recently played device is what
    // puts it here, so a union sorts them *last*: the graph ends in a cliff
    // down to a Roll the player does not have, under a Roll that says
    // otherwise. `isPristine` below was the first patch for exactly this shape
    // of damage and it only covers a device that has played nothing at all, so
    // two hands on a fresh browser walked straight past it and tacked their
    // 150 onto an account worth far more.
    //
    // Following the winner is the same answer `stats` gives, for the same
    // reason: half a graph is not worth a profile that contradicts itself. The
    // cap is re-applied rather than assumed — the store caps what it writes,
    // but a row from another client is not this store's output.
    rollHistory: winner.rollHistory.slice(-ROLL_HISTORY_CAP),
    // What today's change is measured from, so it follows the Roll too. Null is
    // "nothing has moved it", which `pickUnhandled` would fill from the loser.
    rollDay: winner.rollDay ?? null,

    // Per-key best-of.
    venueRecords: mergeVenueRecords(local.venueRecords, remote.venueRecords),
    castRecords: mergeCastRecords(local.castRecords, remote.castRecords),
    drills: mergeDrills(local.drills, remote.drills),
    // A lesson finished on either device is finished. `??`: a copy from before v45.
    lessons: Array.from(new Set([...(local.lessons ?? []), ...(remote.lessons ?? [])])),
    // An exam passed on either device is passed.
    exams: mergeExams(local.exams, remote.exams),
    // The day's free fix stays spent, like the day's free game.
    fixedOn:
      [local.fixedOn, remote.fixedOn]
        .filter((d): d is string => Boolean(d))
        .sort()
        .at(-1) ?? null,
    plan: mergePlan(local.plan, remote.plan),
    month: mergeMonth(local.month, remote.month),

    // Onboarding is one-way: if either device says you're a player, you are.
    created: local.created || remote.created,

    // Cosmetics and ephemera — last write wins, and the chosen side is the last
    // write by definition.
    name: identity.name,
    avatar: identity.avatar ?? winner.avatar,
    cardBack: winner.cardBack,
    deckFace: winner.deckFace,
    tableFinish: winner.tableFinish,
    // The three that arrived with v21. Named here rather than left to
    // `pickUnhandled` because that helper takes `winner ?? loser`, and for
    // `avatarRing` the commonest real value is `null` — "I took my ring off" —
    // which `??` would read as "nothing to say" and quietly restore the ring
    // from the other device on every sync.
    avatarRing: winner.avatarRing ?? null,
    // The same shape as the ring: null is "I took it off".
    flair: winner.flair ?? null,
    // A taster lent on either device is lent: each item keeps the later end.
    loans: mergeLoans(local.loans, remote.loans),
    // Null is "I stopped saving", the same shape as the ring. An item the
    // union of `owned` now holds is no longer being saved for.
    savingFor:
      winner.savingFor &&
      !local.owned.includes(winner.savingFor) &&
      !remote.owned.includes(winner.savingFor)
        ? winner.savingFor
        : null,
    dealerButton: winner.dealerButton ?? loser.dealerButton,
    soundPack: winner.soundPack ?? loser.soundPack,
    tableTalk: winner.tableTalk,
    handCoaching: winner.handCoaching,
    showOdds: winner.showOdds,
    // `??`: a copy written before v43 has no such field.
    cardsFaceDown: winner.cardsFaceDown ?? loser.cardsFaceDown ?? false,
    haptics: winner.haptics,
    cameFromFreeroll: winner.cameFromFreeroll,
    // Put away on either device is put away.
    gettingStartedDismissed: Boolean(
      local.gettingStartedDismissed || remote.gettingStartedDismissed,
    ),
    // The table they last built. One slot, so there is nothing to merge: the
    // chosen side's is the one they most recently sat at. `?? null` because a
    // profile written before v18 has no such field and `pickUnhandled` would
    // otherwise leave it `undefined`, which the type does not allow.
    customTable: winner.customTable ?? loser.customTable ?? null,
    botTable: winner.botTable ?? loser.botTable ?? null,
    // An open blackjack session belongs to the device holding the chips, and
    // the chips are in the Roll that the chosen side won. Taking the loser's
    // session would hand this device a stack the winning Roll never paid for.
    blackjack: winner.blackjack ?? null,

    // The Daily is once per UTC day and abandoning counts as played, so the
    // record that says "played today" has to win or syncing becomes a re-roll.
    daily: mergeDaily(local.daily, remote.daily),
    // A streak is days played, and either device playing a day means it was
    // played. Runs that touch join up; the longer best survives (lib/streak).
    streak: mergeStreaks(
      local.streak ?? streakFromDaily(local.daily),
      remote.streak ?? streakFromDaily(remote.daily),
    ),
    // The daily free member game, for the same reason: a spent game stays
    // spent, or signing in on a second device is a way to get another.
    taste: mergeTaste(local.taste, remote.taste),
    // The free report, for the same reason: an opened one stays opened, and
    // the earlier day stands so a second device cannot stretch it.
    freeReport: mergeFreeReport(local.freeReport, remote.freeReport),
    // Today's free review: a spent one stays spent.
    freeReview: mergeFreeReview(local.freeReview, remote.freeReview),
    // The report's focus: the one set earlier, so its progress is kept.
    focus: mergeFocus(local.focus, remote.focus),
    // A claimed reward stays claimed, for the same reason.
    dailyReward: mergeRewards(local.dailyReward, remote.dailyReward),
    // Chip-mas rewards claimed: the device that is ahead has seen more of them.
    chipmas: mergeChipmas(local.chipmas, remote.chipmas),
    // A quick game's free round stays spent, for the same reason; a best only
    // grows, so the higher one stands whichever side is chosen.
    quickRounds: mergeFreeRounds(local.quickRounds, remote.quickRounds),
    quickBests: mergeBests(local.quickBests, remote.quickBests),
    // The Pip Rating follows the side that rated more decisions, like a drill
    // rating: a mean of two would be a number neither device earned.
    rating: mergeRatings(local.rating, remote.rating),

    // Anything added to ProfileState since this was written follows the chosen
    // side rather than silently vanishing on first sync.
    ...pickUnhandled(winner, loser),
  }
}

/**
 * Do the two sides disagree about anything the player would notice losing?
 *
 * Only asked when the remote row moved without this device. Cosmetics don't
 * count: nobody wants a dialog because they changed their card back on the bus.
 */
export function hasDivergence(local: ProfileData, remote: ProfileData): boolean {
  if (local.roll !== remote.roll) return true
  return (
    local.stats.handsPlayed !== remote.stats.handsPlayed ||
    local.stats.tournamentsEntered !== remote.stats.tournamentsEntered
  )
}

/**
 * Has this device got anything of its own to lose?
 *
 * A profile fresh out of onboarding is not progress. It is the shape of a
 * player — a name, an avatar, the starting Roll — with nothing behind it, and
 * signing in on it is a restore rather than a merge. That includes the one a
 * first visit makes on its own (onboarding/firstSeat): identity is not read
 * here, so a placeholder name and a random face are as pristine as chosen ones.
 *
 * Merging there is actively wrong, not merely unnecessary. `createProfile`
 * seeds `rollHistory` with an origin point stamped `Date.now()`, which is later
 * than every point in the account's real history, so the union sorts it last
 * and the graph ends in a cliff back down to the starting Roll. `awards` and
 * `owned` take the same shape of damage: onboarding's empty sets union
 * harmlessly, but the account's row is the only side that holds truth and it
 * should simply be adopted.
 *
 * Deliberately strict — every clause has to hold. A false negative just falls
 * back to merging, which is the behaviour this replaces; a false positive would
 * drop something the player actually did.
 */
export function isPristine(p: ProfileData): boolean {
  return (
    p.roll === STARTING_ROLL &&
    p.peakRoll === STARTING_ROLL &&
    p.stats.handsPlayed === 0 &&
    p.stats.tournamentsEntered === 0 &&
    // At most the single origin point `createProfile` seeds.
    p.rollHistory.length <= 1 &&
    Object.keys(p.awards).length === 0 &&
    Object.keys(p.venueRecords).length === 0 &&
    Object.keys(p.castRecords).length === 0 &&
    p.owned.length === 0 &&
    p.daily === null &&
    // A spent free game is not progress, but adopting the account's row over
    // it would hand this device a second one today.
    (p.taste ?? null) === null &&
    (p.freeReport ?? null) === null &&
    (p.freeReview ?? null) === null &&
    // Same for a spent free round, and a best is progress.
    Object.keys(p.quickRounds ?? {}).length === 0 &&
    Object.keys(p.quickBests ?? {}).length === 0 &&
    // Rated decisions are progress too.
    (p.rating?.core.decisions ?? 0) === 0 &&
    // Drills are reachable without ever sitting down, so a rating is progress
    // even on a profile that has played no hands. Without this clause, signing
    // in on that device adopts the account's row and the rating is gone.
    Object.keys(p.drills ?? {}).length === 0 &&
    // So is a lesson, for the same reason.
    (p.lessons ?? []).length === 0 &&
    Object.keys(p.exams ?? {}).length === 0 &&
    (p.fixedOn ?? null) === null
  )
}

/**
 * Has this device never moved the Roll?
 *
 * Looser than `isPristine` on purpose: only the Roll and what follows it. A
 * device can have answered drills, taken the free game or played the Daily's
 * first screen and still hold no Roll of its own, and that is exactly the
 * device a profile reset leaves behind. `isPristine` says no to it, so it used
 * to reach the conflict dialog offering "Keep this device's" 200 chips and no
 * hands against the account's real Roll, and one tap wiped the account's Roll,
 * stats and graph.
 *
 * Nothing here can be lost by letting the account's Roll win: the Roll is the
 * starting one and the graph is the single origin point `createProfile` seeds.
 */
export function hasNoRoll(p: ProfileData): boolean {
  return (
    p.roll === STARTING_ROLL &&
    p.peakRoll === STARTING_ROLL &&
    p.stats.handsPlayed === 0 &&
    p.stats.tournamentsEntered === 0 &&
    p.rollHistory.length <= 1 &&
    (p.escrow ?? null) === null &&
    (p.blackjack ?? null) === null
  )
}

/** What the conflict dialog shows about one side. Display only. */
export interface SideSummary {
  roll: number
  handsPlayed: number
}

export function summarise(p: ProfileData): SideSummary {
  return { roll: p.roll, handsPlayed: p.stats.handsPlayed }
}

// --- field rules -----------------------------------------------------------

function mergeAwards(a: Record<string, number>, b: Record<string, number>) {
  const out: Record<string, number> = { ...a }
  for (const [id, earnedAt] of Object.entries(b)) {
    const mine = out[id]
    out[id] = mine === undefined ? earnedAt : Math.min(mine, earnedAt)
  }
  return out
}

function mergeVenueRecords(
  a: Record<string, VenueRecord>,
  b: Record<string, VenueRecord>,
): Record<string, VenueRecord> {
  const out: Record<string, VenueRecord> = {}
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id]
    const y = b[id]
    if (!x || !y) {
      out[id] = (x ?? y) as VenueRecord
      continue
    }
    out[id] = {
      // Counters can't be summed (the pre-split entries would double-count) so
      // they take the better of the two, same reasoning as `stats`.
      entered: Math.max(x.entered, y.entered),
      won: Math.max(x.won, y.won),
      bestFinish: minDefined(x.bestFinish, y.bestFinish),
      fastestWinHands: minDefined(x.fastestWinHands, y.fastestWinHands),
      // Done on either device is done, and absent stays absent.
      ...(x.showdown || y.showdown ? { showdown: true } : {}),
      ...(x.knockout || y.knockout ? { knockout: true } : {}),
      ...(x.headsUp || y.headsUp ? { headsUp: true } : {}),
      ...(x.bestAccuracy !== undefined || y.bestAccuracy !== undefined
        ? { bestAccuracy: Math.max(x.bestAccuracy ?? 0, y.bestAccuracy ?? 0) }
        : {}),
    }
  }
  return out
}

function mergeCastRecords(
  a: Record<string, CastRecord>,
  b: Record<string, CastRecord>,
): Record<string, CastRecord> {
  const out: Record<string, CastRecord> = {}
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id]
    const y = b[id]
    if (!x || !y) {
      out[id] = (x ?? y) as CastRecord
      continue
    }
    out[id] = { stats: maxSeatStats(x.stats, y.stats), kos: Math.max(x.kos, y.kos) }
  }
  return out
}

/**
 * Drill progress, per kind.
 *
 * Counters and the personal best take the better of the two, same reasoning as
 * `venueRecords`: summing double-counts everything answered before the split.
 *
 * **The rating follows the side that answered more, and does not average.** It
 * is not monotonic — the whole point is that it goes down when you get an easy
 * spot wrong — so max() would quietly ratchet it up every time two devices met,
 * and the mean of two ratings is a number neither device ever earned. More
 * answers is the better reading of the same player, so it wins, and its
 * history comes with it.
 */
function mergeDrills(
  a: Record<string, DrillRecord>,
  b: Record<string, DrillRecord>,
): Record<string, DrillRecord> {
  const out: Record<string, DrillRecord> = {}
  for (const id of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) {
    const x = a?.[id]
    const y = b?.[id]
    if (!x || !y) {
      out[id] = (x ?? y) as DrillRecord
      continue
    }
    const busier = x.answered >= y.answered ? x : y
    out[id] = {
      answered: Math.max(x.answered, y.answered),
      correct: Math.max(x.correct, y.correct),
      rating: busier.rating,
      bestRun: Math.max(x.bestRun, y.bestRun),
      shapes: mergeShapes(x.shapes, y.shapes),
      // The graph goes with the rating it ends on. Splicing two devices' lines
      // together would draw a path neither of them took, and a history that
      // ended somewhere other than the rating beside it would be a graph that
      // disagreed with its own headline.
      history: busier.history,
    }
  }
  return out
}

/**
 * The per-shape counters, merged the same way the totals above are: the better
 * of the two, shape by shape.
 *
 * Taking the whole map from one side would be the other candidate, and it loses
 * every shape the other device is ahead on. Per-shape `max` keeps
 * `correct <= answered` on every row, because it holds on each side and the
 * larger of two `correct` cannot exceed the larger of two `answered`. It does
 * let the rows add up to more than the kind's `answered`, which is the same
 * arithmetic the totals already accept from `max` and the reason nothing
 * displays that sum.
 */
function mergeShapes(
  a: Record<string, ShapeRecord> | undefined,
  b: Record<string, ShapeRecord> | undefined,
): Record<string, ShapeRecord> {
  const out: Record<string, ShapeRecord> = {}
  for (const shape of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) {
    const x = a?.[shape]
    const y = b?.[shape]
    if (!x || !y) {
      out[shape] = (x ?? y) as ShapeRecord
      continue
    }
    out[shape] = {
      answered: Math.max(x.answered, y.answered),
      correct: Math.max(x.correct, y.correct),
    }
  }
  return out
}

function mergeDaily(a: ProfileData['daily'], b: ProfileData['daily']) {
  if (!a) return b
  if (!b) return a
  // Different days: the later one is the current record.
  if (a.date !== b.date) return a.date > b.date ? a : b
  // Same day: a finished run beats an abandoned one, then the longer run.
  if (a.place !== null && b.place === null) return a
  if (b.place !== null && a.place === null) return b
  return a.hands >= b.hands ? a : b
}

function minDefined(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return Math.min(a, b)
}

/**
 * Anything the rules above didn't name follows the winning side. Reached only
 * if ProfileState grows a field and nobody updated `mergeProfiles` — better a
 * defensible default than a field that silently disappears on first sync.
 */
function pickUnhandled(winner: ProfileData, loser: ProfileData): Partial<ProfileData> {
  const handled = new Set([
    'roll',
    'stats',
    'tendencies',
    'reviewStats',
    'peakRoll',
    'awards',
    'owned',
    'rollHistory',
    'rollDay',
    'venueRecords',
    'castRecords',
    'created',
    'name',
    'avatar',
    'cardBack',
    'deckFace',
    'tableFinish',
    'avatarRing',
    'flair',
    'loans',
    'savingFor',
    'dealerButton',
    'soundPack',
    'tableTalk',
    'handCoaching',
    'showOdds',
    'cardsFaceDown',
    'haptics',
    'cameFromFreeroll',
    'gettingStartedDismissed',
    'daily',
    'streak',
    'taste',
    'freeReport',
    'freeReview',
    'focus',
    'dailyReward',
    'chipmas',
    'quickRounds',
    'quickBests',
    'rating',
    'challengeWins',
    'challengesPlayed',
    'drills',
    'lessons',
    'exams',
    'fixedOn',
    'plan',
    'month',
    'escrow',
  ])
  const out: Record<string, unknown> = {}
  for (const key of new Set([...Object.keys(winner), ...Object.keys(loser)])) {
    if (handled.has(key)) continue
    out[key] = (winner as Record<string, unknown>)[key] ?? (loser as Record<string, unknown>)[key]
  }
  return out as Partial<ProfileData>
}
