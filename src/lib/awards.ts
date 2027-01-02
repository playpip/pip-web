// Collectible "special chips" — awards earned when something worth remembering
// happens (see docs/awards.md). Pure: definitions + detection only. The game
// store decides when to run detection and the profile store persists what's
// been earned; nothing here touches React or storage.

import { THE_INVITATIONAL, VENUES, type Venue } from '@/config/venues'
import { NICKNAMES, nicknameKeyFor } from '@/config/handNames'
import { CHALLENGEABLE_CAST, isChallengeTable } from '@/lib/challenge'
import { EXAMS, EXAM_PASS, EXAM_SIZE, examAward } from '@/lib/exams'
import { MONTH_GOAL } from '@/lib/month'
import type { Card } from '@/lib/poker/cards'

export type AwardKind = 'venue' | 'hand' | 'moment' | 'nickname' | 'journey' | 'scalp' | 'exam'

export interface AwardDef {
  id: string
  kind: AwardKind
  name: string
  /** How it's earned — shown on the shelf. */
  how: string
  /** Chip disc colour. */
  color: string
  /** Short motif stamped in the chip's centre. */
  glyph: string
}

const PIP = '#7c8cf0'
const SUIT_RED = '#f0574e'
const GOLD = '#e8b923'
const AMBER = '#e0a458'
const JADE = '#3fa78e'
/** The challenge tables' accent, so a scalp reads as one collection on sight. */
const VIOLET = '#9a7fd1'

/** Venue chips — earned by *winning* the venue, not entering it. */
const venueChips: AwardDef[] = [...VENUES, THE_INVITATIONAL].map((v, i) => ({
  id: `venue-${v.id}`,
  kind: 'venue',
  name: v.name,
  how: `Win ${v.name}`,
  color: v.accent,
  // The rung's number; the Invitational is past the ladder and has none.
  glyph: i < VENUES.length ? String(i + 1) : '★',
}))

/** Hand chips — first time the hand *wins a showdown* (a real moment, not a folded-out technicality). */
const handChips: AwardDef[] = [
  {
    id: 'hand-straight',
    kind: 'hand',
    name: 'Straight',
    how: 'Win a showdown with a straight',
    color: SUIT_RED,
    glyph: 'ST',
  },
  {
    id: 'hand-flush',
    kind: 'hand',
    name: 'Flush',
    how: 'Win a showdown with a flush',
    color: SUIT_RED,
    glyph: 'FL',
  },
  {
    id: 'hand-fullhouse',
    kind: 'hand',
    name: 'Full House',
    how: 'Win a showdown with a full house',
    color: SUIT_RED,
    glyph: 'FH',
  },
  {
    id: 'hand-quads',
    kind: 'hand',
    name: 'Quads',
    how: 'Win a showdown with four of a kind',
    color: SUIT_RED,
    glyph: '4K',
  },
  {
    id: 'hand-straightflush',
    kind: 'hand',
    name: 'Straight Flush',
    how: 'Win a showdown with a straight flush',
    color: SUIT_RED,
    glyph: 'SF',
  },
  {
    id: 'hand-royal',
    kind: 'hand',
    name: 'The Royal',
    how: 'Win a showdown with a royal flush',
    color: GOLD,
    glyph: 'RF',
  },
  {
    id: 'hand-wheel',
    kind: 'hand',
    name: 'The Wheel',
    how: 'Win a showdown with the A-2-3-4-5 straight',
    color: SUIT_RED,
    glyph: 'A5',
  },
]

/** Moment chips — plays that make a story. */
const momentChips: AwardDef[] = [
  {
    id: 'moment-sevendeuce',
    kind: 'moment',
    name: 'The Seven Deuce',
    how: 'Win a pot holding 7-2',
    color: AMBER,
    glyph: '72',
  },
  {
    id: 'moment-knockout',
    kind: 'moment',
    name: 'The Bouncer',
    how: 'Take every chip in a hand that busts an opponent',
    color: AMBER,
    glyph: 'KO',
  },
  {
    id: 'moment-comeback',
    kind: 'moment',
    name: 'The Comeback',
    how: 'Win a venue after falling to a tenth of your starting stack',
    color: AMBER,
    glyph: '10%',
  },
  {
    id: 'moment-chipandchair',
    kind: 'moment',
    name: 'Chip and a Chair',
    how: 'Win a venue after being ground down to a single big blind',
    color: AMBER,
    glyph: '1BB',
  },
  {
    id: 'moment-bullets',
    kind: 'moment',
    name: 'The Bullets',
    how: 'Win a pot holding pocket aces',
    color: AMBER,
    glyph: 'AA',
  },
  {
    id: 'moment-bigslick',
    kind: 'moment',
    name: 'Big Slick',
    how: 'Win a showdown holding Ace-King',
    color: AMBER,
    glyph: 'AK',
  },
  {
    id: 'moment-doubleko',
    kind: 'moment',
    name: 'Two Birds',
    how: 'Bust two opponents in a single hand',
    color: AMBER,
    glyph: '2×',
  },
]

// The three most iconic named hands keep their bespoke moment chips (The
// Bullets, Big Slick, The Seven Deuce) — they're not duplicated here.
const NICKNAME_MOMENTS = new Set(['AA', 'AK', '72o'])

const RANK_WORD: Record<string, string> = {
  A: 'Ace',
  K: 'King',
  Q: 'Queen',
  J: 'Jack',
  T: 'Ten',
  '9': 'Nine',
  '8': 'Eight',
  '7': 'Seven',
  '6': 'Six',
  '5': 'Five',
  '4': 'Four',
  '3': 'Three',
  '2': 'Deuce',
}
const PLURAL: Record<string, string> = {
  Ace: 'aces',
  King: 'kings',
  Queen: 'queens',
  Jack: 'jacks',
  Ten: 'tens',
  Nine: 'nines',
  Eight: 'eights',
  Seven: 'sevens',
  Six: 'sixes',
  Five: 'fives',
  Four: 'fours',
  Three: 'threes',
  Deuce: 'deuces',
}

/** "pocket queens" / "Ace-Jack" — reads the two rank chars of a nickname key. */
const describeHole = (key: string): string => {
  const [a, b] = [RANK_WORD[key[0]], RANK_WORD[key[1]]]
  return a === b ? `pocket ${PLURAL[a]}` : `${a}-${b}`
}

/**
 * Nickname chips — win a pot holding one of poker's folk-named starting hands
 * (`config/handNames.ts`). Generated so the shelf tracks that list one-to-one,
 * minus the three hands that already have their own moment chip.
 */
const nicknameChips: AwardDef[] = Object.entries(NICKNAMES)
  .filter(([key]) => !NICKNAME_MOMENTS.has(key))
  .map(([key, name]) => ({
    id: `nickname-${key}`,
    kind: 'nickname',
    name,
    how: `Win a pot holding ${describeHole(key)}`,
    color: JADE,
    glyph: key.slice(0, 2),
  }))

/**
 * Scalp chips: one per challengeable cast member, earned by beating them
 * heads-up at a challenge table. Generated from `CHALLENGEABLE_CAST` so the
 * collection tracks the cast one-to-one; the glyph is the first two letters of
 * the id, and a test keeps those unique so a new character cannot quietly ship
 * a duplicate.
 */
const scalpChips: AwardDef[] = CHALLENGEABLE_CAST.map((ch) => ({
  id: `scalp-${ch.id}`,
  kind: 'scalp',
  name: ch.name,
  how: `Beat ${ch.name} in a challenge`,
  color: VIOLET,
  glyph: ch.id.slice(0, 2).toUpperCase(),
}))

/**
 * The three journey rungs on the scalp collection.
 *
 * The top rung's threshold is the collection's size, not a literal 22: a 23rd
 * challenger would otherwise put it permanently out of reach. Its id carries no
 * number for the mirror-image reason: a persisted `journey-scalps-22` would be
 * orphaned the day the cast grew.
 */
const SCALP_RUNGS: readonly { id: string; at: number }[] = [
  { id: 'journey-scalps-5', at: 5 },
  { id: 'journey-scalps-13', at: 13 },
  { id: 'journey-scalps-all', at: CHALLENGEABLE_CAST.length },
]

/**
 * The Roll's milestones, by the highest Roll ever reached. The first four were
 * the Roll's rank titles until 2026-12-23, when the rating's band became the only
 * rank. The chips stay, named by amount, and so do their ids, because people have
 * earned them.
 */
export const ROLL_MILESTONES: readonly { id: string; at: number }[] = [
  { id: 'journey-regular', at: 1_000 },
  { id: 'journey-shark', at: 10_000 },
  { id: 'journey-pro', at: 100_000 },
  { id: 'journey-legend', at: 1_000_000 },
  { id: 'journey-roll-10m', at: 10_000_000 },
  { id: 'journey-roll-100m', at: 100_000_000 },
  { id: 'journey-roll-1b', at: 1_000_000_000 },
]

/** Journey chips — the story of the grind. */
const journeyChips: AwardDef[] = [
  {
    id: 'journey-first',
    kind: 'journey',
    name: 'First Pot',
    how: 'Win your first pot',
    color: PIP,
    glyph: '★',
  },
  {
    id: 'journey-kitchen',
    kind: 'journey',
    name: 'Back From Broke',
    how: 'Win the Kitchen Table freeroll, then win a ladder venue before going broke again',
    color: PIP,
    glyph: '↺',
  },
  {
    id: 'journey-regular',
    kind: 'journey',
    name: '1K Roll',
    how: 'Reach a Roll of 1,000 chips',
    color: PIP,
    glyph: '1K',
  },
  {
    id: 'journey-shark',
    kind: 'journey',
    name: '10K Roll',
    how: 'Reach a Roll of 10,000 chips',
    color: PIP,
    glyph: '10K',
  },
  {
    id: 'journey-pro',
    kind: 'journey',
    name: '100K Roll',
    how: 'Reach a Roll of 100,000 chips',
    color: PIP,
    glyph: '100K',
  },
  {
    id: 'journey-legend',
    kind: 'journey',
    name: '1M Roll',
    how: 'Reach a Roll of 1,000,000 chips',
    color: PIP,
    glyph: '1M',
  },
  // Past the ladder the milestones turn gold (Will, 2026-12-23).
  {
    id: 'journey-roll-10m',
    kind: 'journey',
    name: '10M Roll',
    how: 'Reach a Roll of 10,000,000 chips',
    color: GOLD,
    glyph: '10M',
  },
  {
    id: 'journey-roll-100m',
    kind: 'journey',
    name: '100M Roll',
    how: 'Reach a Roll of 100,000,000 chips',
    color: GOLD,
    glyph: '100M',
  },
  {
    id: 'journey-roll-1b',
    kind: 'journey',
    name: '1B Roll',
    how: 'Reach a Roll of 1,000,000,000 chips',
    color: GOLD,
    glyph: '1B',
  },
  {
    id: 'journey-scalps-5',
    kind: 'journey',
    name: 'Five Down',
    how: 'Beat five challengers',
    color: PIP,
    glyph: '5',
  },
  {
    id: 'journey-scalps-13',
    kind: 'journey',
    name: 'Known Face',
    how: 'Beat thirteen challengers',
    color: PIP,
    glyph: '13',
  },
  {
    id: 'journey-scalps-all',
    kind: 'journey',
    name: 'The Whole Cast',
    how: 'Beat every challenger',
    color: PIP,
    glyph: 'ALL',
  },
  {
    id: 'journey-month',
    kind: 'journey',
    name: 'The Long Month',
    how: `Get the month's skill right ${MONTH_GOAL} times in one month`,
    color: PIP,
    glyph: String(MONTH_GOAL),
  },
]

/** Webb's exams, by level, in the level's own colour on his road (lib/road/steps). */
const EXAM_COLOURS = ['#7c8cf0', '#4fb477', '#e0a458', '#d9534f', '#c049d4']
const examChips: AwardDef[] = EXAMS.map((exam, i) => ({
  id: examAward(exam.level),
  kind: 'exam',
  name: exam.title,
  how: `Pass Webb's ${exam.title} exam, ${EXAM_PASS} of ${EXAM_SIZE}`,
  color: EXAM_COLOURS[i],
  glyph: `L${exam.level}`,
}))

export const AWARDS: readonly AwardDef[] = [
  ...venueChips,
  ...handChips,
  ...momentChips,
  ...nicknameChips,
  ...scalpChips,
  ...journeyChips,
  ...examChips,
]

/** The scalp collection, in cast order. The shelf renders it as one block. */
export const SCALPS: readonly AwardDef[] = scalpChips

/** How many challengers a player has beaten, read off the chips they own. */
export const scalpCount = (owned: Record<string, number>): number =>
  SCALPS.filter((a) => owned[a.id] !== undefined).length

const byId = new Map(AWARDS.map((a) => [a.id, a]))
export const awardById = (id: string): AwardDef | undefined => byId.get(id)

/** Everything detection needs to know about a just-finished hand. */
export interface AwardContext {
  venue: Venue
  /** Hero won at least one pot this hand. */
  heroWon: boolean
  /** The hand went to showdown. */
  showdown: boolean
  /** Hero's evaluated hand at showdown (engine `result.evaluations`). */
  heroHand?: { name: string; description: string }
  /** Hero's hole cards this hand. */
  heroHole?: readonly Card[]
  /** Hero took every pot in a hand where an opponent was eliminated. */
  knockedOut: boolean
  /** Opponents busted in the just-finished hand (for a double knockout). */
  eliminatedCount: number
  /** The big blind in force this hand (for the chip-and-a-chair moment). */
  bigBlind: number
  /** Hero's lowest between-hands stack this tournament. */
  lowestStack: number
  /** The tournament's starting stack. */
  startingStack: number
  /** Hero just won the whole tournament. */
  tournamentWon: boolean
  /** The comeback flag: the player's current run started at the Kitchen Table. */
  cameFromFreeroll: boolean
  /** Peak Roll AFTER any prize was added. */
  peakRoll: number
  /**
   * The cast member being challenged, when this is a challenge table. Undefined
   * everywhere else, which is what keeps a scalp off a normal duel.
   */
  challengerId?: string
}

const isSevenDeuce = (hole?: readonly Card[]): boolean =>
  hole?.length === 2 &&
  new Set(hole.map((c) => c.rank)).size === 2 &&
  hole.every((c) => c.rank === '7' || c.rank === '2')

const isPocketAces = (hole?: readonly Card[]): boolean =>
  hole?.length === 2 && hole.every((c) => c.rank === 'A')

const isAceKing = (hole?: readonly Card[]): boolean => {
  if (hole?.length !== 2) return false
  const ranks = new Set(hole.map((c) => c.rank))
  return ranks.has('A') && ranks.has('K')
}

/** Newly earned chips for a finished hand — never re-grants anything in `owned`. */
export function detectAwards(ctx: AwardContext, owned: Record<string, number>): AwardDef[] {
  const earned: AwardDef[] = []
  const add = (id: string) => {
    if (owned[id] === undefined && !earned.some((a) => a.id === id)) {
      const def = byId.get(id)
      if (def) earned.push(def)
    }
  }

  // Hand chips certify a showdown win with the hand itself.
  if (ctx.heroWon && ctx.showdown && ctx.heroHand) {
    const { name, description } = ctx.heroHand
    if (name === 'Straight') add('hand-straight')
    if (name === 'Flush') add('hand-flush')
    if (name === 'Full House') add('hand-fullhouse')
    if (name === 'Four of a Kind') add('hand-quads')
    if (name === 'Straight Flush') add('hand-straightflush')
    if (description === 'Royal Flush') add('hand-royal') // a royal also earns the straight-flush chip
    if (name === 'Straight' && description === 'Straight, 5 High') add('hand-wheel')
  }

  // Moment chips.
  if (ctx.heroWon && isSevenDeuce(ctx.heroHole)) add('moment-sevendeuce')
  if (ctx.heroWon && isPocketAces(ctx.heroHole)) add('moment-bullets')
  if (ctx.heroWon && ctx.showdown && isAceKing(ctx.heroHole)) add('moment-bigslick')
  if (ctx.knockedOut) add('moment-knockout')
  if (ctx.knockedOut && ctx.eliminatedCount >= 2) add('moment-doubleko')
  // Not at a friendly table: it is free and softest first, so a chip for winning
  // one would be a chip for asking.
  const counts = ctx.venue.freeroll !== true && ctx.venue.friendly !== true
  if (ctx.tournamentWon && counts) {
    if (ctx.lowestStack <= ctx.startingStack / 10) add('moment-comeback')
    if (ctx.lowestStack <= ctx.bigBlind) add('moment-chipandchair')
  }

  // Nickname chips — any won pot holding a folk-named starting hand. The three
  // hands with bespoke moment chips have no `nickname-*` def, so `add` no-ops.
  if (ctx.heroWon && ctx.heroHole) {
    const key = nicknameKeyFor(ctx.heroHole)
    if (key) add(`nickname-${key}`)
  }

  // Venue + comeback chips fire on taking the table down (ladder venues only).
  if (ctx.tournamentWon && counts) {
    add(`venue-${ctx.venue.id}`)
    if (ctx.cameFromFreeroll) add('journey-kitchen')
  }

  // Scalps: taking the standing challenger's last chip. Only a win records one
  // (a loss rotates the challenger and nothing else), and only at a challenge
  // table, so the 2.5x duels are the one place a scalp can come from.
  //
  // The count is read off the chips already owned rather than the profile's
  // `challengeWins`, so detection does not care whether the store recorded the
  // win before or after it ran.
  if (ctx.tournamentWon && ctx.challengerId && isChallengeTable(ctx.venue)) {
    const scalpId = `scalp-${ctx.challengerId}`
    // A pinned character has no scalp chip, so they move no rung either.
    if (byId.has(scalpId)) {
      add(scalpId)
      const scalps = scalpCount(owned) + (owned[scalpId] === undefined ? 1 : 0)
      for (const rung of SCALP_RUNGS) if (scalps >= rung.at) add(rung.id)
    }
  }

  // The journey: first pot, then the Roll's milestones, from the (already updated) peak.
  if (ctx.heroWon) add('journey-first')
  for (const m of ROLL_MILESTONES) if (ctx.peakRoll >= m.at) add(m.id)

  return earned
}
