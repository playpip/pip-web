// Play Bots: pick who sits down, one of them or a tableful (docs/cast.md).
//
// Everywhere else the room decides how well its regulars play. Here each bot has
// a skill of their own, plays it whoever else is at the table, and shows the Pip
// Rating that game was measured at. Pure: no React, no store.

import { type Character, characterById, characterProfile } from '@/config/cast'
import { HANDS_PER_LEVEL } from '@/config/blinds'
import { BOTS_ROUTE, type TableRules, VENUES, type Venue } from '@/config/venues'
import type { AiProfile } from '@/lib/poker/ai/policy'
import { ratingFromLoss } from '@/lib/rating/maths'

// --- the roster ----------------------------------------------------------------

type BotLevel = 'beginner' | 'intermediate' | 'advanced'

export interface Bot {
  /** The character's id in the cast. */
  id: string
  /** How well they play, 0 to 1 (`AiProfile.skill`). Tune this, never the share. */
  skill: number
  /**
   * The share of the stake they give away, **measured** (`pnpm rating-calibrate
   * --bots`, its last column). A share and not a rating, as in lib/rating/tables,
   * so the number on the card moves with the scale. Measure again after changing
   * a skill, a character's delta or habit, or the AI.
   */
  share: number
  /** Free for everyone. The rest come with the membership (docs/membership.md). */
  free?: boolean
}

/**
 * Everybody you can pick, softest first. Six are free, some at every level and
 * most where a new player starts; so is whoever is offering a challenge
 * (lib/challenge). **A bot that is free stays free.**
 */
export const BOTS: readonly Bot[] = [
  { id: 'nigel', skill: 0, share: 0.05629, free: true },
  { id: 'dot', skill: 0.08, share: 0.05511 },
  { id: 'colin', skill: 0.12, share: 0.05432 },
  { id: 'tilly', skill: 0.05, share: 0.05424 },
  { id: 'raj', skill: 0.18, share: 0.05089 },
  { id: 'lottie', skill: 0.12, share: 0.04891 },
  { id: 'doris', skill: 0.25, share: 0.04514, free: true },
  { id: 'gus', skill: 0.3, share: 0.04248 },
  { id: 'ted', skill: 0.3, share: 0.04205, free: true },
  { id: 'hamish', skill: 0.2, share: 0.0414 },
  { id: 'bea', skill: 0.2, share: 0.04068 },
  { id: 'frank', skill: 0.32, share: 0.03846 },
  { id: 'marge', skill: 0.36, share: 0.03564 },
  { id: 'benny', skill: 0.38, share: 0.03257 },
  { id: 'astrid', skill: 0.56, share: 0.02622 },
  { id: 'carlos', skill: 0.62, share: 0.02376 },
  { id: 'marisol', skill: 0.55, share: 0.02333 },
  { id: 'sofia', skill: 0.6, share: 0.02319 },
  { id: 'rosa', skill: 0.68, share: 0.0228, free: true },
  { id: 'owen', skill: 0.62, share: 0.02194 },
  { id: 'priya', skill: 0.58, share: 0.02012, free: true },
  { id: 'elaine', skill: 0.64, share: 0.02007 },
  { id: 'felix', skill: 0.58, share: 0.01961 },
  { id: 'jun', skill: 0.64, share: 0.01948 },
  { id: 'dmitri', skill: 0.7, share: 0.01945 },
  { id: 'mo', skill: 0.66, share: 0.019 },
  { id: 'vivienne', skill: 0.74, share: 0.01482 },
  { id: 'odile', skill: 0.88, share: 0.01479 },
  { id: 'hana', skill: 0.78, share: 0.01362 },
  { id: 'laurent', skill: 0.97, share: 0.00968 },
  { id: 'thabo', skill: 0.88, share: 0.00936 },
  { id: 'celeste', skill: 0.94, share: 0.00838 },
  { id: 'anneliese', skill: 0.95, share: 0.00838 },
  { id: 'idris', skill: 0.97, share: 0.00798 },
  { id: 'sal', skill: 0.88, share: 0.00793, free: true },
  { id: 'lucan', skill: 0.95, share: 0.00791 },
  { id: 'margaux', skill: 0.95, share: 0.00788 },
  { id: 'noor', skill: 0.95, share: 0.00752 },
  { id: 'zofia', skill: 0.96, share: 0.00693 },
  { id: 'webb', skill: 1, share: 0.00674 },
  { id: 'ingrid', skill: 0.98, share: 0.00622 },
  { id: 'kenji', skill: 0.99, share: 0.00535 },
]

export const botById = (id: string): Bot | undefined => BOTS.find((bot) => bot.id === id)

/** A run is good to about a hundred points, so the card says the nearest 50. */
const ROUND_TO = 50

/** The Pip Rating this bot plays at. */
export const botRating = (bot: Bot): number =>
  Math.round(ratingFromLoss(bot.share) / ROUND_TO) * ROUND_TO

/** Is this one the membership's? */
export const botLocked = (bot: Bot, member: boolean): boolean => !member && !bot.free

export interface LevelInfo {
  id: BotLevel
  title: string
  /** The ratings in it, in words. */
  range: string
  /** From this rating, up to but not including `to`. */
  from: number
  to: number
}

export const BOT_LEVELS: readonly LevelInfo[] = [
  { id: 'beginner', title: 'Beginner', range: 'Under 1,000', from: 0, to: 1000 },
  { id: 'intermediate', title: 'Intermediate', range: '1,000 to 1,800', from: 1000, to: 1800 },
  { id: 'advanced', title: 'Advanced', range: '1,800 and up', from: 1800, to: Infinity },
]

/** Which level a bot is filed under: read off the rating, so the two cannot disagree. */
export function levelOf(bot: Bot): BotLevel {
  const rating = botRating(bot)
  return BOT_LEVELS.find((level) => rating < level.to)?.id ?? 'advanced'
}

// --- how they play -----------------------------------------------------------------

/** Below the Garage the ladder has no rung, so the line runs on down to this one. */
const SOFTEST: AiProfile = {
  tightness: 0.04,
  aggression: 0.12,
  bluff: 0.02,
  iterations: 200,
  skill: 0,
}

/**
 * The ladder's profile at any skill: a straight line between the rungs either
 * side. The ladder itself refuses to blend two rungs, because nobody has measured
 * the result; every bot is measured, so here it is safe.
 */
function profileAt(skill: number): AiProfile {
  const points = [SOFTEST, ...VENUES.map((v) => v.ai)]
  const hi = Math.max(
    1,
    points.findIndex((p) => (p.skill ?? 1) >= skill),
  )
  const [a, z] = [points[hi - 1], points[hi]]
  const t = (skill - (a.skill ?? 1)) / ((z.skill ?? 1) - (a.skill ?? 1))
  const mix = (from: number, to: number) => from + (to - from) * t
  return {
    tightness: mix(a.tightness, z.tightness),
    aggression: mix(a.aggression, z.aggression),
    bluff: mix(a.bluff, z.bluff),
    iterations: Math.round(mix(a.iterations, z.iterations)),
    skill,
  }
}

/** The game this bot plays, wherever and against whoever they are picked. */
export function botProfile(bot: Bot): AiProfile {
  return characterProfile(profileAt(bot.skill), characterById(bot.id) as Character)
}

// --- the table -----------------------------------------------------------------------

/** Seven opponents is as many as a phone's felt holds (config/customTable `CUSTOM_SEATS`). */
export const MAX_BOTS = 7

/** Who was picked, and what for. Kept on the profile and re-checked on the way in. */
export interface BotTableSpec {
  botIds: readonly string[]
  friendly: boolean
  /** What everybody pays in. 0 at a friendly table. */
  buyIn: number
  /** Table settings, the membership's. Absent is a standard table. */
  rules?: TableRules
}

// --- table settings ------------------------------------------------------------------
//
// What is left of "Build your own table" (Will, 2026-12-23). That screen asked who
// sits down and what shape the table is; Play Bots asks the first question better,
// so the second one moved in here and the screen went. None of these touches how
// anybody plays, or pays out more than was paid in.

export const STANDARD_RULES: TableRules = { depth: 1, handsPerLevel: 0, bounty: 0 }

export const BOT_DEPTHS = [1, 2, 3] as const

/** Fastest first. 0 is whatever the price's own table does. */
export const BOT_SPEEDS = [
  { hands: 2, word: 'Hyper' },
  { hands: 5, word: 'Fast' },
  { hands: 0, word: 'Standard' },
  { hands: 14, word: 'Slow' },
] as const

/** Shares of the buy-in. A quarter is the most, so the prize stays worth winning. */
export const BOT_BOUNTIES = [0, 1 / 8, 1 / 4] as const

export const isStandard = (rules: TableRules): boolean =>
  rules.depth === 1 && rules.handsPerLevel === 0 && rules.bounty === 0

/** The ladder table at this price, whose blinds these are. None at a friendly one. */
const rungAt = (spec: BotTableSpec): Venue | undefined =>
  spec.friendly ? undefined : VENUES.find((v) => v.buyIn === spec.buyIn)

/** Hands to a blind level at this table, the standard pace included. */
export const paceOf = (spec: BotTableSpec, hands: number): number =>
  hands || (rungAt(spec)?.handsPerLevel ?? HANDS_PER_LEVEL)

/** A knockout only means something with a prize to take it from and two to knock out. */
export const canBounty = (spec: BotTableSpec): boolean => !spec.friendly && spec.botIds.length > 1

/** Chips a knockout pays at this table for a share of its buy-in. */
export const bountyChips = (spec: BotTableSpec, share: number): number =>
  canBounty(spec) ? Math.floor(spec.buyIn * share) : 0

/** What the winner takes: every buy-in, less what the knockouts pay out. */
export function botPrize(spec: BotTableSpec): number {
  const bots = spec.botIds.length
  return spec.buyIn * (bots + 1) - bountyChips(spec, spec.rules?.bounty ?? 0) * bots
}

/**
 * The buy-ins these bots will play for: the ladder's prices, up to the rung that
 * plays as well as **the weakest** of them. That is what keeps a table of
 * beginners from being the Main Event's prize for the asking, the same rule the
 * table builder keeps by never softening a table (config/customTable).
 */
export function stakesFor(botIds: readonly string[]): number[] {
  const weakest = Math.min(...botIds.map((id) => botById(id)?.skill ?? 0))
  const stakes = VENUES.filter((v) => (v.ai.skill ?? 1) <= weakest).map((v) => v.buyIn)
  // Nobody is too weak for the Garage.
  return stakes.length > 0 ? stakes : [VENUES[0].buyIn]
}

/**
 * The buy-in to offer: the one they asked for while these bots play for it, else
 * the dearest that is a tenth of the Roll or less, else the cheapest.
 */
export function stakeFor(botIds: readonly string[], wanted: number | null, roll: number): number {
  const stakes = stakesFor(botIds)
  if (wanted !== null && stakes.includes(wanted)) return wanted
  return stakes.filter((n) => n <= roll / 10).at(-1) ?? stakes[0]
}

/** Why this is not a table we will deal, or null. The spec is client-written. */
export function refuseBots(spec: BotTableSpec): string | null {
  const { botIds } = spec
  if (botIds.length < 1 || botIds.length > MAX_BOTS) return 'Pick between one and seven.'
  if (new Set(botIds).size !== botIds.length) return 'Somebody is in two chairs.'
  if (botIds.some((id) => !botById(id))) return 'One of those players is not a bot.'
  if (!spec.friendly && !stakesFor(botIds).includes(spec.buyIn)) return 'They do not play for that.'
  const { depth, handsPerLevel, bounty } = spec.rules ?? STANDARD_RULES
  if (
    !BOT_DEPTHS.some((n) => n === depth) ||
    !BOT_SPEEDS.some((s) => s.hands === handsPerLevel) ||
    !BOT_BOUNTIES.some((n) => n === bounty)
  )
    return 'Those are not settings a table can have.'
  return null
}

/**
 * The table an unfinished game was dealt at, read off the game itself: who is in
 * the chairs and what was paid. Never off the last picks, which sync between
 * devices, so a friendly game left open on one could be finished for the prize
 * of a dear one picked on another.
 */
export function openBotTable(game: {
  seats: readonly { isHuman: boolean; characterId?: string }[]
  cashInvested?: number
  rules?: TableRules
}): Venue | undefined {
  const buyIn = game.cashInvested ?? 0
  const spec: BotTableSpec = {
    botIds: game.seats.flatMap((s) => (!s.isHuman && s.characterId ? [s.characterId] : [])),
    friendly: buyIn === 0,
    buyIn,
    rules: game.rules,
  }
  const known = spec.botIds.length > 0 && spec.botIds.every((id) => botById(id))
  return known ? botsVenue(spec) : undefined
}

/** The fixed id every table of bots plays under. */
export const BOTS_VENUE_ID = BOTS_ROUTE.id

const FRIENDLY_STACK = 1_500

/** 75 big blinds of the house's chips, the depth the other one-on-one tables play at. */
export const FRIENDLY_TABLE: Venue = {
  ...BOTS_ROUTE,
  startingStack: FRIENDLY_STACK,
  smallBlind: 10,
  bigBlind: 20,
}

/** A spec as a `Venue`, which is all the rest of the app needs to play it. */
export function botsVenue(spec: BotTableSpec): Venue {
  const bots = spec.botIds.flatMap((id) => botById(id) ?? [])
  const rules = spec.rules ?? STANDARD_RULES
  const rung = rungAt(spec) ?? VENUES[0]
  return {
    ...FRIENDLY_TABLE,
    seats: bots.length + 1,
    guests: bots.map((bot) => bot.id),
    seatAi: Object.fromEntries(bots.map((bot) => [bot.id, botProfile(bot)])),
    rules,
    membersOnly: bots.some((bot) => !bot.free) || !isStandard(rules) || undefined,
    startingStack: (spec.friendly ? FRIENDLY_STACK : rung.buyIn) * rules.depth,
    handsPerLevel: paceOf(spec, rules.handsPerLevel),
    ...(spec.friendly
      ? {}
      : {
          friendly: undefined,
          buyIn: rung.buyIn,
          smallBlind: rung.smallBlind,
          bigBlind: rung.bigBlind,
          bounty: bountyChips(spec, rules.bounty) || undefined,
          prize: botPrize(spec),
        }),
  }
}
