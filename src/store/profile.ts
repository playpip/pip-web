// Persistent player profile — the only thing we keep in localStorage. Versioned
// with a migration hook so the save format can evolve without wiping progress,
// and so it's a clean seam to swap for a real backend later.

'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AvatarSpec } from '@/lib/avatar'
import { addSeatStats, emptySeatStats, fillSeatStats, type SeatStats } from '@/lib/reads'
import { STARTING_ROLL } from '@/config/venues'
import { DEFAULT_CARD_BACK, nearestCardBack } from '@/config/cardBacks'
import { DEALER_BUTTONS, DEFAULT_SOUND_PACK } from '@/config/cosmetics'
import type { BlackjackSession } from '@/lib/blackjack/session'
import type { BotTableSpec } from '@/config/bots'
import type { CustomTableSpec } from '@/config/customTable'
import { STARTING_RATING, nextRating } from '@/lib/drills/rating'
import { type RatingPoint, appendRatingPoint, seedRatingHistory } from '@/lib/drills/history'
import { claimEscrow, type Escrow } from '@/lib/sync/escrow'
import { carryFingerprint, dataOf, fingerprint } from '@/lib/sync/plan'
import { readBookmark, writeBookmark } from '@/lib/sync/bookmark'
import { emptyReviewStats, foldHand, type ReviewStats } from '@/lib/review/stats'
import type { ReviewHand } from '@/lib/review/session'
import { track } from '@/lib/analytics'
import { type PlayStreak, emptyStreak, recordPlay, streakFromDaily } from '@/lib/streak'
import { dailyDateKey } from '@/lib/daily'
import { localDayKey, openRollDay, type RollDay } from '@/lib/rollDay'
import { spendTaste, type TasteRecord, type TasteTarget } from '@/lib/membership/taste'
import { type FreeReportRecord, openFreeReport } from '@/lib/membership/freeReport'
import { type FreeReviewRecord, spendFreeReview } from '@/lib/membership/freeReview'
import type { FocusRecord } from '@/lib/report/focus'
import { type QuickBests, type QuickRounds, recordBest, spendFreeRound } from '@/lib/quick/rounds'
import { deepRead } from '@/lib/deepCoach'
import { type ExamRecords, examAward, sitExam } from '@/lib/exams'
import {
  MONTH_GOAL,
  type MonthRecord,
  addRight,
  monthOf,
  rightThisMonth,
  skillFor,
} from '@/lib/month'
import type { PlanRecord } from '@/lib/plan'
import { claimable, rewardFor, yourTable, type Reward, type RewardRecord } from '@/lib/dailyReward'
import { recordChipmas, withChipmas, type ChipmasRecord } from '@/lib/chipmas'
import { endedLoans, lend, onLoan, type Loans } from '@/lib/loans'
import { INCLUDED_ITEM_IDS } from '@/config/shop'
import { DEFAULT_PLAYER_NAME } from '@/lib/newPlayer'
import {
  emptyRating,
  parseRating,
  type PipRating,
  type RatedDecision,
  recordRatedHand,
} from '@/lib/rating/local'

export interface LifetimeStats {
  handsPlayed: number
  handsWon: number
  biggestPot: number
  /** Hands won at a showdown. */
  showdownsWon: number
  tournamentsEntered: number
  tournamentsWon: number
}

const emptyStats = (): LifetimeStats => ({
  handsPlayed: 0,
  handsWon: 0,
  biggestPot: 0,
  showdownsWon: 0,
  tournamentsEntered: 0,
  tournamentsWon: 0,
})

/** One point on the Roll-over-time graph. */
export interface RollPoint {
  t: number
  roll: number
}

/** Kept to a sane size — old points age out of the front. */
const ROLL_HISTORY_CAP = 300

export interface VenueRecord {
  entered: number
  won: number
  /** Best finishing position (1 = won it). */
  bestFinish: number | null
  /** Fewest hands a win took. */
  fastestWinHands: number | null
  /**
   * What has been done here, for the road (lib/road/steps): won a showdown,
   * knocked somebody out, got down to two. Ladder rungs only, and absent until
   * it happens, so a record from before the road reads as "not seen" rather
   * than "not done".
   */
  showdown?: boolean
  knockout?: boolean
  headsUp?: boolean
  /** The best accuracy of a win here, 0 to 100 (lib/review/accuracy). */
  bestAccuracy?: number
}

/** The parts of a venue's record the road adds. */
export type VenueFeats = Pick<VenueRecord, 'showdown' | 'knockout' | 'headsUp' | 'bestAccuracy'>

const emptyVenueRecord = (): VenueRecord => ({
  entered: 0,
  won: 0,
  bestFinish: null,
  fastestWinHands: null,
})

/** Career history with one cast character (see config/cast.ts). */
export interface CastRecord {
  /** Tendencies observed across every session — reads that persist. */
  stats: SeatStats
  /** Times you've taken their last chip. */
  kos: number
}

const emptyCastRecord = (): CastRecord => ({ stats: emptySeatStats(), kos: 0 })

/**
 * What one drill kind knows about you. Four numbers, and every one of them is a
 * mirror rather than a lever (see lib/drills/rating.ts):
 *
 * - none of them decays, because nothing in the drills layer can read the clock;
 * - none of them is an allowance, because the free kind is never metered;
 * - `bestRun` is a personal best and not a streak. A streak is a thing you lose
 *   by not turning up. This is a thing you did, and it stays done.
 */
export interface DrillRecord {
  /** Spots answered, ever. */
  answered: number
  /** How many of those were right. */
  correct: number
  /** The rating, on the same scale as the spots (lib/drills/rating.ts). */
  rating: number
  /** The longest unbroken run of correct answers, ever. */
  bestRun: number
  /**
   * The same two counters again, split by what settled the spot (the `SpotKind`
   * vocabulary in lib/drills/rating.ts). Read by lib/drills/shapes.ts.
   *
   * `Record<string, …>` rather than `Record<SpotKind, …>` on purpose, and for
   * the same reason `drills` itself is keyed by `string`: this is persisted
   * data, so a shape that is renamed or retired leaves rows here that no longer
   * type-check as a `SpotKind` and must not stop an old profile loading.
   * Anything reading it joins against a kind's ladder and ignores the rest.
   */
  shapes: Record<string, ShapeRecord>
  /**
   * The rating's past, as `[answered, rating]` pairs: the line on the graph.
   *
   * Over spots answered, never over dates, because nothing in the drills layer
   * reads the clock (lib/drills/history.ts). Capped, and thinned rather than
   * truncated when the cap bites, so the first point and the recent stretch are
   * always there. The last point is always `[answered, rating]`.
   */
  history: RatingPoint[]
}

/** What one shape of spot knows about you. Two counters, nothing derived. */
export interface ShapeRecord {
  answered: number
  correct: number
}

/** Today's Daily Deal — one play per UTC day; abandoning counts as played. */
export interface DailyRecord {
  /** UTC day key, e.g. "2026-07-16". */
  date: string
  /** Which daily this was (#1 = the epoch day). */
  dayNo: number
  /** Finishing place (1 = won), or null if abandoned mid-tournament. */
  place: number | null
  /** Hands the run lasted. */
  hands: number
  /** The tier it was played at (config/venues `dailyOn`); absent before tiers, and a Roll title before 2026-12-23. */
  tier?: string
}

export interface ProfileState {
  /** Onboarding complete? */
  created: boolean
  name: string
  avatar: AvatarSpec | null
  /** The Roll — your bankroll, and your table stack in the cash game. */
  roll: number
  /** Highest Roll ever reached: the Roll's milestone chips (lib/awards). */
  peakRoll: number
  stats: LifetimeStats
  /** The Roll sampled at tournament results and cash-outs (drives the stats graph). */
  rollHistory: RollPoint[]
  /** What the Roll was when today started, for "+300 today" (lib/rollDay). Null until it moves. */
  rollDay: RollDay | null
  /** Per-venue records: entries, wins, best finish, fastest win. */
  venueRecords: Record<string, VenueRecord>
  /** Lifetime tendencies of the hero — feeds the play-style chart on /stats. */
  tendencies: SeatStats
  /** Chosen face-down card design (a curated id — see config/cardBacks). */
  cardBack: string
  /** Earned award chips: id → epoch ms earned (see lib/awards). */
  awards: Record<string, number>
  /** Comeback flag: the current run started with a Kitchen Table win. */
  cameFromFreeroll: boolean
  /** The lobby's "Getting started" checklist has been put away (menu/GettingStarted). */
  gettingStartedDismissed: boolean
  /** Career history per cast character: reads that persist across sessions. */
  castRecords: Record<string, CastRecord>
  /** Rare one-line character flavour at the table (see docs/cast.md). */
  tableTalk: boolean
  /** One honest read on the hand you just played (see lib/coach). On by default. */
  handCoaching: boolean
  /**
   * Your win % at the table (components/table/parts HeroPanel). On by default;
   * off is for practising without the number.
   */
  showOdds: boolean
  /** Your hole cards stay face down until you hold them to look (table/usePeek). Off by default. */
  cardsFaceDown: boolean
  /** Short vibration on the physical moments (see lib/haptics). Off by default. */
  haptics: boolean
  /** The most recent Daily Deal played (only today's gates anything). */
  daily: DailyRecord | null
  /** Consecutive UTC days with a hand played at any table, and the longest run (lib/streak). */
  streak: PlayStreak
  /** Chip Shop purchases (item ids). Style, never edge — see docs/shop.md. */
  owned: string[]
  /**
   * The one Chip Shop item the player is saving up for (an item id), or null.
   * Pinned in the shop, shown on Home with how far there is to go, and cleared
   * when it is bought (lib/shopWant).
   */
  savingFor: string | null
  /** Equipped deck face: 'classic' or an owned face id (e.g. 'face-fourcolor'). */
  deckFace: string
  /** Equipped table finish (an owned finish id), or null for the plain table. */
  tableFinish: string | null
  /**
   * Equipped avatar ring (see config/cosmetics), or null for a bare avatar.
   *
   * Null is the default and the commonest choice: a ring on every avatar from
   * day one would be a change to how the app looks rather than something a
   * player picked.
   */
  avatarRing: string | null
  /** Tasters: items lent by the streak, and the last day each is yours (lib/loans). */
  loans: Loans
  /** The flair after your name (config/flairs), or null for none. */
  flair: string | null
  /** Equipped dealer button. Always set — the house's is free and is the default. */
  dealerButton: string
  /** Equipped sound pack. Always set — 'sound-house' is what Pip has always been. */
  soundPack: string
  /** Cast characters beaten in a challenge, earliest first: the scalp collection. */
  challengeWins: string[]
  /**
   * Challenges completed, win or lose. Drives who is up next: rotating on
   * *played* rather than *won* is what stops a character you can't beat
   * becoming a wall (see lib/challenge).
   */
  challengesPlayed: number
  /**
   * Drill progress, keyed by drill kind id (see config/drills.ts). Absent until
   * the first answer, so a player who has never opened a drill carries nothing.
   */
  drills: Record<string, DrillRecord>
  /**
   * Webb's lessons played to the end, by id, and the tour (lib/road/steps).
   * What ticks a step on his road; nothing is scored and none is ever undone.
   */
  lessons: string[]
  /** Webb's exams, by level (lib/exams): the best sitting, and the day it was passed. */
  exams: ExamRecords
  /** The UTC day the free *Fix it now* was last used (lib/fix). Client-written, like `taste`. */
  fixedOn: string | null
  /** This week's plan from Webb (lib/plan), or the last one made. Null before the first. */
  plan: PlanRecord | null
  /** Right answers at the month's skill (lib/month). */
  month: MonthRecord | null
  /**
   * Chips out of the Roll and sitting on a table, and which device has them.
   *
   * The table itself is not synced and will not be (`pip.table`, store/game).
   * This is the one thing about it the account needs to know, because sitting
   * down debits the Roll and the Roll is synced: without it a second device
   * pulls a Roll short by a buy-in with nothing to show for the difference
   * (technology#90). The rules are pure and live in lib/sync/escrow.
   */
  escrow: Escrow | null
  /**
   * Every priced decision you have ever been graded on, in big blinds.
   *
   * Counted at every reviewed table for everybody, member or not (see
   * lib/review/stats). It is what lets the report name the street the money
   * leaves by rather than only the rate you fold at, and counting it for
   * everybody is what stops the report being empty on the day somebody joins.
   */
  reviewStats: ReviewStats
  /**
   * The last table this player built, or null.
   *
   * One slot rather than a library: the value is in building the thing, and a
   * saved-tables list is a management screen nobody asked for. It persists so
   * that "play it again" costs no clicks and, more importantly, so a refresh
   * mid-tournament can resolve `/play/custom` back into the table that is
   * actually on the screen.
   *
   * Persisted, therefore client-written, therefore **not trusted for anything
   * that matters**: `refuseCustomTable` re-checks every field on the way in, so
   * a hand-edited blob is a refusal rather than a 40-seat table.
   */
  customTable: CustomTableSpec | null
  /** Who was last picked at Play Bots, and what for. Re-checked like the built table. */
  botTable: BotTableSpec | null

  /**
   * An open blackjack session: the chips in front of you and the table you sat
   * at, or `null` when you are not sitting at one.
   *
   * **Persisted because the stack is real money to a player.** A blackjack
   * buy-in leaves the Roll at sit-down and comes back at cash-out, so a hard
   * refresh in between with nothing stored would simply delete it — the same
   * failure the poker table's snapshot exists to prevent, one game over. The
   * chips live here rather than in a transient store for exactly that reason.
   *
   * Client-written like everything else on the profile, so it is re-checked on
   * the way in (`resumeBlackjack`): an unknown table id or a stack that is not
   * a finite number is a trip back to the shelf, not a free bankroll.
   */
  blackjack: BlackjackSession | null
  /**
   * The day's free member game, once spent: which UTC day, and on what.
   *
   * **Not an entitlement, and it does not need to be one.** It is
   * client-written, so a player who edits it gets their free game back, which
   * is a free game they could have had tomorrow. What it can never do is make
   * somebody a member: it is only ever read through `lib/membership/taste`, and the
   * membership itself still comes only from `useEntitlement()`.
   */
  taste: TasteRecord | null
  /**
   * The one free full report, once opened: the UTC day it was opened on
   * (lib/membership/freeReport). Client-written like `taste`, and for the same
   * reason that is fine: editing it gets somebody their own report again,
   * never the membership.
   */
  freeReport: FreeReportRecord | null
  /**
   * Today's free full review, once spent: the UTC day and the session it
   * opened (lib/membership/freeReview). Client-written like `taste`, and fine
   * for the same reason: editing it gets somebody a review they could have
   * had tomorrow, never the membership.
   */
  freeReview: FreeReviewRecord | null
  /**
   * The report's one thing to work on: which finding, since when, and the
   * counts as they stood then, so progress since can be counted
   * (lib/report/focus).
   */
  focus: FocusRecord | null
  /**
   * Quick games: the UTC day each one's free round was last spent
   * (lib/quick/rounds). Client-written like `taste`, and for the same reason
   * that is fine: editing it gets somebody a round they could have had
   * tomorrow, never the membership.
   */
  quickRounds: QuickRounds
  /** Quick games: the best score ever at each, by its id. Private: nobody else sees it. */
  quickBests: QuickBests
  /**
   * The Pip Rating (docs/rating.md): decision quality from the priced calls
   * and folds of every rated hand. Public on the board once signed in; this
   * copy is the device's, and the server's answer replaces it after each send.
   */
  rating: PipRating
  /**
   * The daily reward: the last UTC day one was claimed (lib/dailyReward).
   * Client-written, like the Roll it pays into.
   */
  dailyReward: RewardRecord | null
  /**
   * The 12 Days of Chip-mas: how many of its rewards have been claimed, and
   * which year's (lib/chipmas). Null until the first one.
   */
  chipmas: ChipmasRecord | null

  createProfile: (name: string, avatar: AvatarSpec) => void
  setName: (name: string) => void
  setAvatar: (avatar: AvatarSpec) => void
  setCardBack: (cardBack: string) => void
  adjustRoll: (delta: number) => void
  setRoll: (roll: number) => void
  /** Record newly earned award chips (already-owned ids are left untouched). */
  grantAwards: (ids: string[]) => void
  setCameFromFreeroll: (value: boolean) => void
  dismissGettingStarted: () => void
  /** Remember the bots they just sat down with. */
  setBotTable: (spec: BotTableSpec) => void
  setBlackjack: (session: BlackjackSession | null) => void
  /** Fold a hand's observed tendencies into each character's career record. */
  mergeCastStats: (deltas: Record<string, Partial<SeatStats>>) => void
  /** You took this character's last chip. */
  recordCastKnockout: (characterId: string) => void
  /** A challenge finished. Any outcome rotates the challenger; only a win records the scalp. */
  recordChallenge: (characterId: string, won: boolean) => void
  /**
   * One drill answered. `run` is the length of the current unbroken run of
   * correct answers *including* this one, which the screen already holds.
   *
   * The rating arithmetic lives in lib/drills/rating.ts and is called from
   * here, so there is one place a spot can move the number and it is the same
   * place that counts the spot. Returns nothing: what the screen shows is
   * derived from the record, never from a second copy of the sum.
   */
  recordDrill: (
    kindId: string,
    correct: boolean,
    difficulty: number,
    run: number,
    shape: string,
  ) => void
  /** An exam sat to the end: `right` of ten. Returns whether this sitting passed it for the first time. */
  recordExam: (level: number, right: number, today: string) => boolean
  /** Use the day's free *Fix it now*. */
  spendFix: (today: string) => void
  /** Keep this week's plan. */
  setPlan: (plan: PlanRecord) => void
  /** Count right answers towards the month's skill. */
  countMonth: (month: string, right: number) => void
  /** A lesson played to its last beat, or the tour to its last page. */
  recordLesson: (id: string) => void
  setTableTalk: (value: boolean) => void
  setHandCoaching: (value: boolean) => void
  setShowOdds: (value: boolean) => void
  setCardsFaceDown: (value: boolean) => void
  setHaptics: (value: boolean) => void
  /**
   * Buy a Chip Shop item: deducts the price, records ownership. No-op if owned
   * or short. A theme is bought by its `pieces`, which are what ends up owned.
   */
  buyItem: (id: string, price: number, pieces?: readonly string[]) => void
  /** Pin a Chip Shop item to save up for, or null to stop. */
  setSavingFor: (id: string | null) => void
  setDeckFace: (id: string) => void
  setTableFinish: (id: string | null) => void
  setAvatarRing: (id: string | null) => void
  setFlair: (id: string | null) => void
  /**
   * Put away the loans that have ended, and take off anything of theirs that
   * is still on. `keeps` says whether the player has the item some other way
   * by now (bought it, or the membership includes it).
   */
  endLoans: (today: string, keeps: (id: string) => boolean) => void
  /**
   * Take off what the membership includes, for a player who is not a member.
   * A taster on loan today stays on until its loan ends.
   */
  takeOffIncluded: (today: string) => void
  setDealerButton: (id: string) => void
  setSoundPack: (id: string) => void
  /** Sitting down at today's Daily — marks it played immediately. */
  recordDailyStart: (date: string, dayNo: number, tier?: string) => void
  /** Final placing for the daily started on `date` (ignored if dates mismatch). */
  recordDailyResult: (date: string, place: number, hands: number) => void
  mergeStats: (partial: Partial<LifetimeStats>) => void
  /** Add a hand's worth of hero tendencies onto the lifetime totals. */
  mergeTendencies: (delta: Partial<SeatStats>) => void
  /** Sample the current Roll onto the history graph. */
  recordRollPoint: () => void
  /** Something done at a rung for the road. Only ever adds. */
  recordVenueFeats: (venueId: string, feats: VenueFeats) => void
  recordVenueEntry: (venueId: string) => void
  recordVenueResult: (venueId: string, finish: number, hands: number) => void
  /**
   * Say that this device is holding chips on a table. Idempotent, so the
   * resume path can call it on every restore without writing a change.
   */
  holdEscrow: (escrow: Escrow) => void
  /** The table is over. Clears the record only if it is this device's. */
  releaseEscrow: (deviceId: string) => void
  /**
   * Take another device's escrowed chips back into the Roll, and return how
   * many. Zero, and no write, when there is nothing to take.
   */
  reclaimEscrow: (deviceId: string) => number
  /**
   * Spend today's free member game on this table or lesson. Returns whether it
   * opened: true if it was unspent (or already spent on this lesson today).
   */
  spendTaste: (today: string, target: TasteTarget) => boolean
  /**
   * Open the one free report today. Returns whether it is open: true if it was
   * ready (or is already open today), false once used or with nothing in it.
   */
  openFreeReport: (today: string) => boolean
  /**
   * Spend today's free review on this session (its `startedAt`). True if it is
   * open on it, now or already; false if today's went on another session.
   */
  spendFreeReview: (today: string, session: number) => boolean
  /** Keep the report's focus (lib/report/focus). */
  setFocus: (focus: FocusRecord | null) => void
  /** Spend today's free round of a quick game. False if it was already spent today. */
  spendQuickRound: (id: string, today: string) => boolean
  /**
   * A quick game's round is over: keep the score if it is a best. Returns the
   * best before this round (null if there was none), for "New best".
   */
  recordQuickScore: (id: string, score: number) => number | null
  /**
   * Claim today's daily reward: counts today for the streak, pays the chips
   * into the Roll and hands over a streak item if one is due. Returns what was
   * given, or null if today's was already claimed.
   */
  /** `pick` is the id chosen on a pick day (lib/dailyReward); ignored otherwise. */
  claimDailyReward: (today: string, member: boolean, pick?: string) => Reward | null
  /** Fold one reviewed hand into the career table of priced decisions. */
  recordReviewHand: (hand: ReviewHand) => void
  /** One hand's rated decisions into the Pip Rating. */
  recordRatedDecisions: (decisions: readonly RatedDecision[], today: string) => void
  /** Replace the Pip Rating wholesale (the server's answer, "Hide me"). */
  setRating: (rating: PipRating) => void
  reset: () => void
}

/** The dealer button everybody starts with — free, and the one already on the table. */
const DEFAULT_DEALER_BUTTON = DEALER_BUTTONS[0].id

type Worn = Pick<
  ProfileState,
  'avatarRing' | 'flair' | 'tableFinish' | 'cardBack' | 'deckFace' | 'dealerButton' | 'soundPack'
>

/** Every worn thing `gone` says must come off, put back to the plain one. */
export function plainWhere(s: Worn, gone: (id: string) => boolean): Partial<Worn> {
  const off = (id: string | null) => id !== null && gone(id)
  return {
    ...(off(s.avatarRing) ? { avatarRing: null } : {}),
    ...(off(s.flair) ? { flair: null } : {}),
    ...(off(s.tableFinish) ? { tableFinish: null } : {}),
    ...(off(s.cardBack) ? { cardBack: DEFAULT_CARD_BACK.id } : {}),
    ...(off(s.deckFace) ? { deckFace: 'classic' } : {}),
    ...(off(s.dealerButton) ? { dealerButton: DEFAULT_DEALER_BUTTON } : {}),
    ...(off(s.soundPack) ? { soundPack: DEFAULT_SOUND_PACK.id } : {}),
  }
}

export const PERSIST_VERSION = 46
const PERSIST_KEY = 'pip.profile'

/**
 * The Roll moved to `roll`, with today's opening Roll kept beside it. Every
 * action that moves the Roll goes through this, or "today" on Home misses it.
 */
function movedRoll(s: ProfileState, roll: number): Pick<ProfileState, 'roll' | 'rollDay'> {
  if (roll === s.roll) return { roll, rollDay: s.rollDay ?? null }
  return { roll, rollDay: openRollDay(s.rollDay, s.roll, localDayKey()) }
}

/** A kind you have never answered a spot from. */
export const emptyDrillRecord = (): DrillRecord => ({
  answered: 0,
  correct: 0,
  rating: STARTING_RATING,
  bestRun: 0,
  shapes: {},
  history: seedRatingHistory(0, STARTING_RATING),
})

/** The fingerprint of the saved profile before a migration, until hydration reads it. */
let savedAs: string | null = null

export const useProfile = create<ProfileState>()(
  persist(
    (set, get) => ({
      created: false,
      name: '',
      avatar: null,
      roll: STARTING_ROLL,
      peakRoll: STARTING_ROLL,
      stats: emptyStats(),
      rollHistory: [],
      rollDay: null,
      venueRecords: {},
      tendencies: emptySeatStats(),
      cardBack: DEFAULT_CARD_BACK.id,
      awards: {},
      cameFromFreeroll: false,
      gettingStartedDismissed: false,
      castRecords: {},
      tableTalk: true,
      handCoaching: true,
      showOdds: true,
      cardsFaceDown: false,
      haptics: false,
      daily: null,
      streak: emptyStreak(),
      owned: [],
      savingFor: null,
      deckFace: 'classic',
      tableFinish: null,
      avatarRing: null,
      loans: {},
      flair: null,
      dealerButton: DEFAULT_DEALER_BUTTON,
      soundPack: DEFAULT_SOUND_PACK.id,
      challengeWins: [],
      challengesPlayed: 0,
      drills: {},
      lessons: [],
      exams: {},
      fixedOn: null,
      plan: null,
      month: null,
      escrow: null,
      customTable: null,
      botTable: null,
      reviewStats: emptyReviewStats(),
      blackjack: null,
      taste: null,
      freeReport: null,
      freeReview: null,
      focus: null,
      quickRounds: {},
      quickBests: {},
      rating: emptyRating(),
      dailyReward: null,
      chipmas: null,

      createProfile: (name, avatar) => {
        // Activation — the one moment a visitor becomes a player. Anonymous.
        track('profile-created')
        set((s) => ({
          created: true,
          name: name.trim() || DEFAULT_PLAYER_NAME,
          avatar,
          rollHistory: [{ t: Date.now(), roll: s.roll }],
        }))
      },
      setName: (name) => set({ name: name.trim() || DEFAULT_PLAYER_NAME }),
      setAvatar: (avatar) => set({ avatar }),
      setCardBack: (cardBack) => set({ cardBack }),
      adjustRoll: (delta) =>
        set((s) => {
          const roll = Math.max(0, s.roll + delta)
          return { ...movedRoll(s, roll), peakRoll: Math.max(s.peakRoll, roll) }
        }),
      setRoll: (roll) =>
        set((s) => {
          const next = Math.max(0, Math.round(roll))
          return { ...movedRoll(s, next), peakRoll: Math.max(s.peakRoll, next) }
        }),
      grantAwards: (ids) =>
        set((s) => {
          const fresh = ids.filter((id) => s.awards[id] === undefined)
          if (fresh.length === 0) return s
          const now = Date.now()
          const awards = { ...s.awards }
          for (const id of fresh) awards[id] = now
          return { awards }
        }),
      setCameFromFreeroll: (value) => set({ cameFromFreeroll: value }),
      dismissGettingStarted: () => set({ gettingStartedDismissed: true }),
      setBotTable: (spec) => set({ botTable: spec }),
      setBlackjack: (session) => set({ blackjack: session }),
      mergeCastStats: (deltas) =>
        set((s) => {
          const ids = Object.keys(deltas)
          if (ids.length === 0) return s
          const castRecords = { ...s.castRecords }
          for (const id of ids) {
            const rec = castRecords[id] ?? emptyCastRecord()
            castRecords[id] = { ...rec, stats: addTendencies(rec.stats, deltas[id]) }
          }
          return { castRecords }
        }),
      recordCastKnockout: (characterId) =>
        set((s) => {
          const rec = s.castRecords[characterId] ?? emptyCastRecord()
          return { castRecords: { ...s.castRecords, [characterId]: { ...rec, kos: rec.kos + 1 } } }
        }),
      recordChallenge: (characterId, won) =>
        set((s) => ({
          challengesPlayed: s.challengesPlayed + 1,
          challengeWins:
            won && !s.challengeWins.includes(characterId)
              ? [...s.challengeWins, characterId]
              : s.challengeWins,
        })),
      recordDrill: (kindId, correct, difficulty, run, shape) => {
        // Right on the month's skill, wherever it was answered (lib/month).
        const month = monthOf(dailyDateKey())
        if (correct && skillFor(month).drills.some((id) => id === kindId)) {
          get().countMonth(month, 1)
        }
        set((s) => {
          const rec = s.drills[kindId] ?? emptyDrillRecord()
          const was = rec.shapes?.[shape] ?? { answered: 0, correct: 0 }
          // `rec.answered` is the count before this spot, which is what the
          // K-factor is asking about.
          const rating = nextRating(rec.rating, difficulty, correct, rec.answered)
          return {
            drills: {
              ...s.drills,
              [kindId]: {
                answered: rec.answered + 1,
                correct: rec.correct + (correct ? 1 : 0),
                rating,
                bestRun: Math.max(rec.bestRun, run),
                // The same answer counted a second time, by shape. Counted here
                // rather than derived anywhere, for the reason the rating is:
                // one place moves the numbers, and it is the place that sees
                // the answer.
                shapes: {
                  ...rec.shapes,
                  [shape]: {
                    answered: was.answered + 1,
                    correct: was.correct + (correct ? 1 : 0),
                  },
                },
                // And once more as a point on the graph, at the count after
                // this spot. Same rule: the place that moves the rating is the
                // place that records where it moved to.
                history: appendRatingPoint(
                  rec.history ?? seedRatingHistory(rec.answered, rec.rating),
                  rec.answered + 1,
                  rating,
                ),
              },
            },
          }
        })
      },
      setTableTalk: (value) => set({ tableTalk: value }),
      setHandCoaching: (value) => set({ handCoaching: value }),
      setShowOdds: (value) => set({ showOdds: value }),
      setCardsFaceDown: (value) => set({ cardsFaceDown: value }),
      setHaptics: (value) => set({ haptics: value }),
      buyItem: (id, price, pieces = [id]) =>
        set((s) => {
          const missing = pieces.filter((piece) => !s.owned.includes(piece))
          // Spending never moves peakRoll: it is about winnings, not thrift.
          if (missing.length === 0 || s.roll < price) return s
          return {
            owned: [...s.owned, ...missing],
            ...movedRoll(s, s.roll - price),
            // Bought is no longer being saved for.
            ...(s.savingFor === id || missing.includes(s.savingFor ?? '')
              ? { savingFor: null }
              : {}),
          }
        }),
      setSavingFor: (id) => set({ savingFor: id }),
      setDeckFace: (id) => set({ deckFace: id }),
      setTableFinish: (id) => set({ tableFinish: id }),
      setAvatarRing: (id) => set({ avatarRing: id }),
      setFlair: (id) => set({ flair: id }),
      endLoans: (today, keeps) =>
        set((s) => {
          const ended = endedLoans(s.loans, today)
          if (ended.length === 0) return s
          const loans = Object.fromEntries(
            Object.entries(s.loans ?? {}).filter(([id]) => !ended.includes(id)),
          )
          // Whatever of theirs is still on comes off, back to the plain one.
          return {
            loans,
            ...plainWhere(s, (id) => ended.includes(id) && !keeps(id)),
          }
        }),
      takeOffIncluded: (today) =>
        set((s) => {
          const off = plainWhere(
            s,
            (id) =>
              INCLUDED_ITEM_IDS.has(id) && !s.owned.includes(id) && !onLoan(s.loans, id, today),
          )
          return Object.keys(off).length === 0 ? s : off
        }),
      setDealerButton: (id) => set({ dealerButton: id }),
      // The pack is applied to the engine by whoever sets it (the Style picker)
      // and at boot (AppBoot). Not here: the store is persisted state and
      // lib/sound is a live AudioContext, and a store that reached into one
      // would make every test that touches a profile need a Web Audio stub.
      setSoundPack: (id) => set({ soundPack: id }),
      recordDailyStart: (date, dayNo, tier) =>
        set((s) => ({
          daily: { date, dayNo, place: null, hands: 0, ...(tier ? { tier } : {}) },
          streak: recordPlay(s.streak ?? emptyStreak(), date),
        })),
      recordDailyResult: (date, place, hands) =>
        set((s) => (s.daily?.date === date ? { daily: { ...s.daily, place, hands } } : s)),
      // A finished hand at any table is a day played, for the streak.
      mergeStats: (partial) =>
        set((s) => ({
          stats: { ...s.stats, ...mergeStatValues(s.stats, partial) },
          ...(partial.handsPlayed
            ? { streak: recordPlay(s.streak ?? emptyStreak(), dailyDateKey()) }
            : {}),
        })),
      mergeTendencies: (delta) => set((s) => ({ tendencies: addTendencies(s.tendencies, delta) })),
      recordRollPoint: () =>
        set((s) => ({
          rollHistory: [...s.rollHistory, { t: Date.now(), roll: s.roll }].slice(-ROLL_HISTORY_CAP),
        })),
      recordVenueEntry: (venueId) =>
        set((s) => {
          const rec = s.venueRecords[venueId] ?? emptyVenueRecord()
          return {
            venueRecords: { ...s.venueRecords, [venueId]: { ...rec, entered: rec.entered + 1 } },
          }
        }),
      recordVenueFeats: (venueId, feats) =>
        set((s) => {
          const rec = s.venueRecords[venueId] ?? emptyVenueRecord()
          const next: VenueRecord = { ...rec }
          if (feats.showdown) next.showdown = true
          if (feats.knockout) next.knockout = true
          if (feats.headsUp) next.headsUp = true
          if (feats.bestAccuracy !== undefined)
            next.bestAccuracy = Math.max(rec.bestAccuracy ?? 0, feats.bestAccuracy)
          // Every hand asks, and most have nothing new to say.
          const same = (Object.keys(next) as (keyof VenueRecord)[]).every((k) => next[k] === rec[k])
          return same ? s : { venueRecords: { ...s.venueRecords, [venueId]: next } }
        }),
      recordLesson: (id) =>
        set((s) => {
          // Playing it again is still this week's lesson, so the plan is asked first.
          const planned = s.plan !== null && s.plan.lesson === id && !s.plan.lessonDone
          if (s.lessons.includes(id) && !planned) return s
          return {
            lessons: s.lessons.includes(id) ? s.lessons : [...s.lessons, id],
            ...(planned && s.plan ? { plan: { ...s.plan, lessonDone: true } } : {}),
          }
        }),
      recordExam: (level, right, today) => {
        const was = get().exams[String(level)]
        const now = sitExam(was, right, today)
        set((s) => ({ exams: { ...s.exams, [String(level)]: now } }))
        const first = now.passed !== null && !was?.passed
        if (first) get().grantAwards([examAward(level)])
        return first
      },
      spendFix: (today) => set({ fixedOn: today }),
      setPlan: (plan) => set((s) => (s.plan === plan ? s : { plan })),
      countMonth: (month, right) =>
        set((s) => {
          const next = addRight(s.month, month, right)
          if (next === s.month) return s
          // The goal is a chip, once, whichever month it was reached in.
          const reached = next.right >= MONTH_GOAL && rightThisMonth(s.month, month) < MONTH_GOAL
          if (reached) queueMicrotask(() => get().grantAwards(['journey-month']))
          return { month: next }
        }),
      recordVenueResult: (venueId, finish, hands) =>
        set((s) => {
          const rec = s.venueRecords[venueId] ?? emptyVenueRecord()
          const won = finish === 1
          return {
            venueRecords: {
              ...s.venueRecords,
              [venueId]: {
                ...rec,
                won: rec.won + (won ? 1 : 0),
                bestFinish: rec.bestFinish === null ? finish : Math.min(rec.bestFinish, finish),
                fastestWinHands: won
                  ? rec.fastestWinHands === null
                    ? hands
                    : Math.min(rec.fastestWinHands, hands)
                  : rec.fastestWinHands,
              },
            },
          }
        }),
      holdEscrow: (escrow) =>
        set((s) => {
          const next = claimEscrow(s.escrow, escrow)
          return next === null ? s : { escrow: next }
        }),
      releaseEscrow: (deviceId) =>
        set((s) => (s.escrow?.deviceId === deviceId ? { escrow: null } : s)),
      reclaimEscrow: (deviceId) => {
        // Not `adjustRoll`, because that is a delta and this is a delta plus
        // the clear that stops it being taken twice. One `set` or a second tab
        // could read the escrow between them.
        const escrow = get().escrow
        if (!escrow || escrow.deviceId === deviceId) return 0
        set((s) => {
          const roll = Math.max(0, s.roll + escrow.chips)
          return { ...movedRoll(s, roll), peakRoll: Math.max(s.peakRoll, roll), escrow: null }
        })
        return escrow.chips
      },
      spendTaste: (today, target) => {
        const next = spendTaste(get().taste, today, target)
        if (!next) return false
        if (next !== get().taste) set({ taste: next })
        return true
      },
      openFreeReport: (today) => {
        const s = get()
        const read = deepRead({
          tendencies: s.tendencies,
          stats: s.stats,
          venueRecords: s.venueRecords,
          rollHistory: s.rollHistory,
          reviewStats: s.reviewStats,
        })
        const next = openFreeReport(s.freeReport, today, read)
        if (!next) return false
        if (next !== s.freeReport) set({ freeReport: next })
        return true
      },
      spendFreeReview: (today, session) => {
        const next = spendFreeReview(get().freeReview, today, session)
        if (!next) return false
        if (next !== get().freeReview) set({ freeReview: next })
        return true
      },
      setFocus: (focus) => set({ focus }),
      spendQuickRound: (id, today) => {
        const next = spendFreeRound(get().quickRounds, id, today)
        if (!next) return false
        set({ quickRounds: next })
        return true
      },
      recordQuickScore: (id, score) => {
        const bests = get().quickBests ?? {}
        const before = bests[id] ?? null
        const next = recordBest(bests, id, score)
        if (next !== bests) set({ quickBests: next })
        return before
      },
      claimDailyReward: (today, member, pick) => {
        const s = get()
        if (!claimable(s.dailyReward, today)) return null
        const streak = recordPlay(s.streak ?? emptyStreak(), today)
        const buyIn = yourTable(s.venueRecords).buyIn
        // During the 12 Days of Chip-mas the claim pays that day's extra too.
        const due = withChipmas(
          rewardFor(streak.current, buyIn, member, s.owned),
          s.chipmas,
          today,
          buyIn,
          member,
        )
        // A pick day: the one chosen, or the first on offer if none was.
        const chosen =
          due.choices.length > 0 ? (due.choices.find((c) => c.id === pick) ?? due.choices[0]) : null
        const reward = chosen ? { ...due, unlock: chosen, choices: [] } : due
        // A taster is lent, not given: it never goes into `owned`.
        const lent = reward.unlock?.loanDays && reward.unlock.item ? reward.unlock : null
        const gifts = [!lent ? reward.unlock?.id : undefined, reward.chipmas?.gift?.id].filter(
          (id): id is string => id !== undefined && !s.owned.includes(id),
        )
        // A gift, not winnings: the Roll goes up and the peak does not.
        set({
          dailyReward: { lastClaim: today },
          chipmas: recordChipmas(s.chipmas, today),
          streak,
          ...movedRoll(s, s.roll + reward.chips),
          ...(gifts.length > 0 ? { owned: [...s.owned, ...gifts] } : {}),
          ...(lent?.item && lent.loanDays
            ? { loans: lend(s.loans, lent.item.id, today, lent.loanDays) }
            : {}),
        })
        track('daily-reward-claimed')
        return reward
      },
      recordReviewHand: (hand) => set((s) => ({ reviewStats: foldHand(s.reviewStats, hand) })),
      recordRatedDecisions: (decisions, today) =>
        set((s) => ({ rating: recordRatedHand(s.rating ?? emptyRating(), decisions, today) })),
      setRating: (rating) => set({ rating }),
      reset: () =>
        set({
          created: false,
          name: '',
          avatar: null,
          roll: STARTING_ROLL,
          peakRoll: STARTING_ROLL,
          stats: emptyStats(),
          rollHistory: [],
          rollDay: null,
          venueRecords: {},
          tendencies: emptySeatStats(),
          cardBack: DEFAULT_CARD_BACK.id,
          awards: {},
          cameFromFreeroll: false,
          gettingStartedDismissed: false,
          castRecords: {},
          tableTalk: true,
          handCoaching: true,
          showOdds: true,
          cardsFaceDown: false,
          haptics: false,
          daily: null,
          streak: emptyStreak(),
          owned: [],
          savingFor: null,
          deckFace: 'classic',
          tableFinish: null,
          avatarRing: null,
          loans: {},
          flair: null,
          dealerButton: DEFAULT_DEALER_BUTTON,
          soundPack: DEFAULT_SOUND_PACK.id,
          challengeWins: [],
          challengesPlayed: 0,
          drills: {},
          lessons: [],
          exams: {},
          fixedOn: null,
          plan: null,
          month: null,
          escrow: null,
          customTable: null,
          botTable: null,
          reviewStats: emptyReviewStats(),
          blackjack: null,
          taste: null,
          freeReport: null,
          freeReview: null,
          focus: null,
          quickRounds: {},
          quickBests: {},
          rating: emptyRating(),
          dailyReward: null,
          chipmas: null,
        }),
    }),
    {
      name: PERSIST_KEY,
      version: PERSIST_VERSION,
      migrate: (persisted, fromVersion) => {
        // Fingerprint the profile as it was saved, before the migration
        // reshapes it, so the sync bookmark can follow it (below).
        savedAs = fingerprint(dataOf(persisted as object))
        return migrateProfile(persisted, fromVersion)
      },
      // A format change must not make a fully saved device look unsaved: that
      // asked two-device players which copy to keep after every bump
      // (`carryFingerprint`, lib/sync/plan).
      onRehydrateStorage: () => (state) => {
        if (savedAs === null || !state) return
        const bookmark = readBookmark()
        const carried = carryFingerprint(bookmark, savedAs, dataOf(state))
        savedAs = null
        if (carried !== bookmark) writeBookmark(carried)
      },
    },
  ),
)

/**
 * Bring a persisted profile up to PERSIST_VERSION.
 *
 * Exported because localStorage is no longer the only source of a stored
 * profile: a synced row can have been written by an older client on another
 * device, and it has to go through the same chain before anything merges it
 * (see lib/sync). Mutates and returns the object it is given.
 */
export function migrateProfile(persisted: unknown, fromVersion: number): ProfileState {
  const s = persisted as ProfileState
  // v1 → v2: card-back customization added.
  if (fromVersion < 2 && !s.cardBack) s.cardBack = DEFAULT_CARD_BACK.id
  // v2 → v3: cash-game economy — rank (peakRoll).
  if (fromVersion < 3) {
    s.peakRoll = Math.max(s.roll ?? STARTING_ROLL, STARTING_ROLL)
  }
  // v3 → v4: selectable currency added (payday removed).
  // v4 → v5: currency removed again — balances are always chips.
  if (fromVersion < 5) {
    delete (s as ProfileState & { currency?: string }).currency
  }
  // v5 → v6: award chips + the freeroll comeback flag.
  if (fromVersion < 6) {
    s.awards = {}
    s.cameFromFreeroll = false
  }
  // v6 → v7: stats history (roll graph, venue records, richer counters).
  if (fromVersion < 7) {
    s.rollHistory = []
    s.venueRecords = {}
    s.stats = { ...emptyStats(), ...s.stats }
  }
  // v7 → v8: curated card backs — map the old free-form colour choice
  // onto the nearest design in the new set.
  if (fromVersion < 8) {
    const legacy = s.cardBack as unknown as { color?: string } | string
    s.cardBack = typeof legacy === 'string' ? legacy : nearestCardBack(legacy?.color).id
  }
  // v8 → v9: lifetime hero tendencies (play-style chart).
  if (fromVersion < 9) s.tendencies = emptySeatStats()
  // v9 → v10: the charm release — cast career records, table talk, the
  // Daily Deal, and the Chip Shop (all shipped together, one bump).
  if (fromVersion < 10) {
    s.castRecords = {}
    s.tableTalk = true
    s.daily = null
    s.owned = []
    s.deckFace = 'classic'
    s.tableFinish = null
  }
  // v10 → v11: three muted card backs (ocean, slate, midnight) moved from
  // the free set into the Chip Shop. Grandfather existing players — they
  // had these free, so they keep them — while new profiles must buy them.
  if (fromVersion < 11) {
    const freed = ['ocean', 'slate', 'midnight']
    s.owned = Array.from(new Set([...(s.owned ?? []), ...freed]))
  }
  // v11 -> v12: challengers. Both fields start empty. An existing player has
  // beaten nobody yet, and starting `challengesPlayed` at 0 puts everyone on
  // the same first challenger rather than a position derived from old play.
  if (fromVersion < 12) {
    s.challengeWins = []
    s.challengesPlayed = 0
  }
  // v12 -> v13: per-hand coaching. On for everyone, new and existing: it is
  // quiet by design (most hands have no read in them) and a player who does
  // not want it will find the toggle faster than they would find the setting
  // that was silently off.
  if (fromVersion < 13) s.handCoaching = true
  // v13 -> v14: haptics. Off, for everyone. Sound and table talk both default
  // on because neither can startle you; a vibration can, and one that nobody
  // asked for reads as a casino tell in an app whose whole pitch is calm.
  if (fromVersion < 14) s.haptics = false
  // v14 -> v15: drill progress. Empty for everyone, including a player who has
  // already answered spots on a build that kept nothing: there is no record of
  // those to honour, and seeding a rating from the tables would be a claim
  // about how somebody reads a showdown made out of how they play a hand.
  if (fromVersion < 15) s.drills = {}
  // v15 -> v16: the per-shape split of the drill counters. Empty on every
  // existing record, and it cannot be anything else: the totals do not say
  // which shapes they were, and there is no honest way to guess. So a player
  // who has answered two hundred spots starts this breakdown at zero and fills
  // it again from here. That is the cost of not having counted it the first
  // time, and inventing a split out of the shape frequencies would put numbers
  // on the screen that describe the generator rather than the player.
  if (fromVersion < 16) {
    for (const rec of Object.values(s.drills ?? {})) rec.shapes = {}
  }
  // v16 -> v17: the table escrow (technology#90). Null for everyone, including
  // a player who is sat at a table as this lands: there is no way to know from
  // here that they are, because the table is a separate localStorage key this
  // function is not allowed to read (it also runs against a row written by
  // another device). Null reads as "unclaimed" rather than "not yours", so
  // their tournament survives and the resume path claims it on the way in.
  if (fromVersion < 17) s.escrow = null
  // v17 -> v18: build-your-own-table. Null for everybody, including members:
  // there is nothing to infer from an older profile, and a null slot is the
  // same state as a member who has never opened the builder.
  if (fromVersion < 18) s.customTable = null
  // v18 → v19: blackjack, whose stack has to survive a refresh (see the field).
  if (fromVersion < 19) s.blackjack = null
  // v19 → v20: the career table of priced decisions (lib/review/stats). Empty
  // for everybody, including a player with a thousand hands behind them: the
  // hands are gone, nothing was kept that could be re-scored, and seeding it
  // from the tendency counters would be a claim about *where* the money went
  // made out of numbers that only say how often you called. So the table
  // starts at zero here and fills from the next hand on, which is the same
  // answer v15 gave the drills for the same reason.
  if (fromVersion < 20) s.reviewStats = emptyReviewStats()
  // v20 → v21: three new cosmetic categories — avatar rings, dealer buttons and
  // sound packs (config/cosmetics.ts).
  //
  // **Everybody lands on the free default, and nobody is handed anything.**
  // The v10 → v11 branch above grandfathered three card backs because they had
  // genuinely been free and were moving behind a price; nothing of the kind is
  // happening here. These are new, so an existing profile starts where a new
  // one does: no ring, the house's button, the sound Pip has always made.
  //
  // Written unconditionally rather than `??`-guarded because a v20 profile
  // cannot have these fields, and a guard would quietly paper over the one bug
  // worth catching — a later version reaching back through this branch and
  // resetting somebody's choice on every load.
  if (fromVersion < 21) {
    s.avatarRing = null
    s.dealerButton = DEFAULT_DEALER_BUTTON
    s.soundPack = DEFAULT_SOUND_PACK.id
  }
  // v21 → v22: the drill rating's history, the line on the graph.
  //
  // **Seeded, not left empty**, and this is the opposite call from v15 and v16
  // for a reason those two did not have: here there are two points that are
  // simply true. Every record started at the starting rating with nothing
  // answered, and it is at `rating` after `answered` now. The middle was never
  // kept and is not invented; the graph draws the one straight line between two
  // facts. A player with two hundred answers opens `/stats` to a line rather
  // than to "nothing yet", and the next answer carries on from the end of it.
  //
  // Unconditional for the reason v21 gives: a v21 record cannot have a history.
  if (fromVersion < 22) {
    for (const rec of Object.values(s.drills ?? {})) {
      rec.history = seedRatingHistory(rec.answered ?? 0, rec.rating ?? STARTING_RATING)
    }
  }
  // v22 → v23: the streak. Seeded from the one Daily record the old
  // profile kept, so yesterday's player carries on to two today (see
  // `streakFromDaily`). Unconditional for the reason v21 gives.
  if (fromVersion < 23) s.streak = streakFromDaily(s.daily)
  // v23 → v24: the daily free member game (lib/membership/taste). Null for
  // everybody: nobody has spent one yet, so everybody has today's.
  if (fromVersion < 24) s.taste = null
  // v24 → v25: the "Getting started" checklist is for players who came in
  // through the welcome flow. Anybody already playing has it put away.
  if (fromVersion < 25) s.gettingStartedDismissed = true
  // v25 → v26: the win % became something you can switch off. Everybody keeps
  // seeing it until they do.
  if (fromVersion < 26) s.showOdds = true
  // v26 → v27: an avatar can carry `features`, the parts a member picked by
  // hand (pip-web#259). Absent means the seed draws every part, which is what
  // every older avatar already is, so there is nothing to write.
  // v27 → v28: the daily reward (lib/dailyReward). Never claimed.
  if (fromVersion < 28) s.dailyReward = null
  // v28 → v29: the one free report (lib/membership/freeReport). Never opened.
  if (fromVersion < 29) s.freeReport = null
  // v29 → v30: quick games (lib/quick/rounds). No round spent, no best yet.
  if (fromVersion < 30) {
    s.quickRounds = {}
    s.quickBests = {}
  }
  // v30 → v31: the Pip Rating (docs/rating.md). Starts at the prior, provisional.
  if (fromVersion < 31) s.rating = emptyRating()
  // v31 → v32: the rating's second scale (docs/rating.md → "The scale, v2"):
  // steeper, capped by experience, and with first moves graded off the
  // charts. The play behind it (`core`) carries over; the peak, the graph and
  // today's start were numbers on the old scale, so they start again.
  if (fromVersion < 32) {
    s.rating = { ...parseRating(s.rating), peak: null, history: [], dayStart: null }
  }
  // v32 → v33: the Chip Shop item being saved for (lib/shopWant). Nothing yet.
  if (fromVersion < 33) s.savingFor = null
  // v33 → v34: the flair after your name (config/flairs). None chosen.
  if (fromVersion < 34) s.flair = null
  // v34 → v35: tasters, items lent by the streak (lib/loans). None yet.
  if (fromVersion < 35) s.loans = {}
  // v35 → v36: the reads count the play after the flop apart from the play
  // before it, and the bluffs somebody was caught in (lib/reads). Nothing
  // counted so far says which street it was on, so the new counters start at
  // zero and the reads built on them appear once they have been watched again.
  if (fromVersion < 36) {
    s.tendencies = fillSeatStats(s.tendencies)
    s.castRecords = Object.fromEntries(
      Object.entries(s.castRecords ?? {}).map(([id, record]) => [
        id,
        { ...record, stats: fillSeatStats(record.stats) },
      ]),
    )
  }
  // v36 → v37: the 12 Days of Chip-mas (lib/chipmas). None claimed.
  if (fromVersion < 37) s.chipmas = null
  // v37 → v38: the daily free review (lib/membership/freeReview). Never spent.
  // The same version: the report's focus (lib/report/focus). None set.
  if (fromVersion < 38) {
    s.freeReview = null
    s.focus = null
  }
  // v38 → v39: the Pip Rating's third scale (docs/rating.md → "The scale, v3"):
  // a halving of what you give away is 600 points, not 350, so the numbers
  // read like a chess rating. The play behind it (`core`) carries over; the
  // peak, the graph and today's start were numbers on the old scale, so they
  // start again, as they did at v32.
  if (fromVersion < 39) {
    s.rating = { ...parseRating(s.rating), peak: null, history: [], dayStart: null }
  }
  // v40 → v41: Play Bots remembers who you picked. Nobody has picked anybody yet.
  if (fromVersion < 41) s.botTable = null
  // v41 → v42: the table builder became the table settings at Play Bots. The last
  // table built, if somebody was invited to it, is carried over as the last picks.
  // Its price is offered again only if those bots play for it (`stakeFor`).
  if (fromVersion < 42 && !s.botTable && s.customTable?.castIds?.length) {
    const { castIds, buyIn, depth, handsPerLevel, bounty } = s.customTable
    s.botTable = {
      botIds: castIds,
      friendly: false,
      buyIn,
      rules: {
        depth,
        // The builder's middle speed is the standard one here, whatever the price.
        handsPerLevel: handsPerLevel === 9 ? 0 : handsPerLevel,
        // It offered a quarter of the buy-in or half of that, rounded down.
        bounty: bounty === 0 ? 0 : bounty * 5 > buyIn ? 1 / 4 : 1 / 8,
      },
    }
  }
  // v42 → v43: cards face down until you look (table/usePeek). Off for everyone.
  if (fromVersion < 43) s.cardsFaceDown = false
  // v43 → v44: the Roll today started with (lib/rollDay). Opened by its next move.
  if (fromVersion < 44) s.rollDay = null
  // v44 → v45: lessons finished, for Webb's road. Nothing recorded them before.
  // The road's own marks on a venue's record are optional and need no filling in.
  if (fromVersion < 45) s.lessons = []
  // v45 → v46: Webb's exams, the day's free fix, the weekly plan and the month's
  // skill (docs/training.md). Nobody has sat, used, been set or counted anything.
  if (fromVersion < 46) {
    s.exams = {}
    s.fixedOn = null
    s.plan = null
    s.month = null
  }
  // v39 → v40: raises before the flop, counted once a hand (lib/reads), for the
  // report's comparison with a strong player. Nothing counted so far says which
  // hands were raised, so both counters start at zero.
  if (fromVersion < 40) {
    s.tendencies = fillSeatStats(s.tendencies)
    s.castRecords = Object.fromEntries(
      Object.entries(s.castRecords ?? {}).map(([id, record]) => [
        id,
        { ...record, stats: fillSeatStats(record.stats) },
      ]),
    )
  }
  return s
}

function mergeStatValues(
  current: LifetimeStats,
  partial: Partial<LifetimeStats>,
): Partial<LifetimeStats> {
  const next: Partial<LifetimeStats> = {}
  if (partial.handsPlayed) next.handsPlayed = current.handsPlayed + partial.handsPlayed
  if (partial.handsWon) next.handsWon = current.handsWon + partial.handsWon
  if (partial.showdownsWon) next.showdownsWon = current.showdownsWon + partial.showdownsWon
  if (partial.tournamentsEntered)
    next.tournamentsEntered = current.tournamentsEntered + partial.tournamentsEntered
  if (partial.tournamentsWon) next.tournamentsWon = current.tournamentsWon + partial.tournamentsWon
  if (partial.biggestPot !== undefined)
    next.biggestPot = Math.max(current.biggestPot, partial.biggestPot)
  return next
}

const addTendencies = addSeatStats
