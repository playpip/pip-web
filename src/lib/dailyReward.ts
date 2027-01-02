// The daily reward — come back each day, claim chips, and the chips grow with
// the streak (Will, 2026-10-25).
//
// **One flame.** Claiming counts as a day for the streak (lib/streak), the same
// as playing a hand does, so the reward and the streak are the same run and
// there is never a second counter to explain. Miss a day and the ladder starts
// again at day 1; items already earned stay yours.
//
// **The ladder** is seven days that repeat, measured in buy-ins at your table:
// the last rung of the ladder you have beaten, one below the one you are trying
// to beat (Will, 2027-01-02). It was the rung you had not won yet, which handed
// over a free go at it every day, so turning up was enough to clear the ladder.
// Now a claim is always a seat somewhere you have won, and the next rung is
// reached by winning there or by keeping the streak. Day 1 is one buy-in, day 7
// is three. **Past the first week the
// top rate holds** (Will, 2026-10-25): every day of a streak longer than seven
// pays day 7's reward, so a long streak is always worth more than starting one.
//
// **Members get double the chips**, every day, item days included. A streak
// item is the same item for everybody.
//
// **The streak hands things over as it goes** (`MILESTONES`): rings, backs,
// a table, and paintings to put behind your profile (config/backdrops). Since
// 2026-12-06 it also has **bonus days**, which pay extra buy-ins on top of the
// ladder (`BONUS_DAYS`), and **pick days** (`PICK_DAYS`): day 7 offers three
// things and you choose one. The other two come round again on the later pick
// days, so the choice is the order, and nothing is lost by it.
//
// Pure: every function takes the day key it is asked about.

import { BACKDROPS, type Backdrop, backdropOwnedId } from '@/config/backdrops'
import { SHOP_ITEMS, type ShopItem } from '@/config/shop'
import { ALL_VENUES, VENUES, type Venue } from '@/config/venues'
import type { ChipmasReward } from '@/lib/chipmas'
import { daysBetween, recordPlay, type PlayStreak } from '@/lib/streak'

/** The persisted record: the last UTC day a reward was claimed. */
export interface RewardRecord {
  lastClaim: string | null
}

/** Each ladder day, in buy-ins at your table, days 1–7. */
export const LADDER: readonly number[] = [1, 1.25, 1.5, 1.75, 2, 2.5, 3]

/** The day the streak opens its table (config/venues `streakUnlock`). */
export const STREAK_TABLE_DAY = 21

/** Members get this many times the chips. */
export const MEMBER_MULTIPLIER = 2

/** Days that pay extra, in buy-ins at your table, on top of the day's own reward. */
export const BONUS_DAYS: Readonly<Record<number, number>> = {
  3: 1,
  5: 1.5,
  10: 3,
  25: 5,
  50: 10,
  180: 20,
}

/**
 * The days you choose. Everything in `MILESTONES` dated to the first of them
 * is the pool; each pick day offers what is left of it.
 */
export const PICK_DAYS: readonly number[] = [7, 28, 56]

/**
 * One thing a streak day hands over: a shop item, or a table (with the regular
 * who sits at it). Held in `profile.owned` under `id` once earned.
 */
export interface StreakUnlock {
  day: number
  id: string
  /** What a player calls it: "Ember ring", "The Regulars' Table". */
  name: string
  blurb: string
  item: ShopItem | null
  venue: Venue | null
  /** A painting to put behind your profile (config/backdrops). */
  backdrop: Backdrop | null
  /** A taster: `item` is lent for this many days (lib/loans), not given. */
  loanDays?: number
}

/** What a taster's id is in `MILESTONES`: never held in `owned`. */
export function tasterId(itemId: string): string {
  return `taster-${itemId}`
}

/**
 * Tasters: a members' item lent for a few days (lib/loans). It counts as yours
 * while the loan runs and comes off when it ends.
 */
export const TASTERS: readonly { day: number; itemId: string; days: number }[] = [
  { day: 12, itemId: 'ring-gilt', days: 3 },
  { day: 35, itemId: 'back-lockin', days: 3 },
  { day: 70, itemId: 'finish-smoke', days: 5 },
]

const NOUNS: Record<ShopItem['kind'], string> = {
  ring: 'ring',
  back: 'card back',
  button: 'dealer button',
  finish: 'table finish',
  souvenir: '',
  face: 'deck',
  sound: 'sound pack',
  backdrop: 'background',
  flair: 'flair',
  theme: 'theme',
}

/** Everything the streak hands over, in the order it is earned. */
export const MILESTONES: readonly StreakUnlock[] = [
  // Backgrounds are listed from config/backdrops below, with their painting.
  ...SHOP_ITEMS.filter((item) => item.streakDay !== undefined && item.kind !== 'backdrop').map(
    (item) => ({
      day: item.streakDay as number,
      id: item.id,
      name: NOUNS[item.kind] ? `${item.name} ${NOUNS[item.kind]}` : item.name,
      blurb: item.blurb,
      item,
      venue: null,
      backdrop: null,
    }),
  ),
  ...BACKDROPS.filter((b) => b.streakDay !== undefined).map((b) => ({
    day: b.streakDay as number,
    id: backdropOwnedId(b.id),
    name: `${b.name} background`,
    blurb: b.blurb ?? '',
    item: null,
    venue: null,
    backdrop: b,
  })),
  // Tasters: something that comes with the membership, lent for a few days.
  ...TASTERS.flatMap((taster) => {
    const item = SHOP_ITEMS.find((entry) => entry.id === taster.itemId)
    if (!item) return []
    const noun = NOUNS[item.kind]
    return [
      {
        day: taster.day,
        id: tasterId(item.id),
        name: `${item.name}${noun ? ` ${noun}` : ''}, for ${taster.days} days`,
        blurb: 'A taster. It comes with the membership.',
        item,
        venue: null,
        backdrop: null,
        loanDays: taster.days,
      },
    ]
  }),
  ...ALL_VENUES.filter((venue) => venue.streakUnlock).map((venue) => ({
    day: STREAK_TABLE_DAY,
    id: venue.streakUnlock as string,
    name: venue.name,
    blurb: 'A new table, and Maud, who only plays there.',
    item: null,
    venue,
    backdrop: null,
  })),
].sort((a, b) => a.day - b.day)

/** What the pick days choose between. */
export const PICK_POOL: readonly StreakUnlock[] = MILESTONES.filter((m) => m.day === PICK_DAYS[0])

/** What a pick day still has to offer this player. */
export function pickChoices(streakDay: number, owned: readonly string[] = []): StreakUnlock[] {
  if (!PICK_DAYS.includes(streakDay)) return []
  return PICK_POOL.filter((m) => !owned.includes(m.id))
}

/**
 * The last table you have beaten: the rung below the lowest one you have not
 * won, so the top rung once you have won them all, and the Garage until you have
 * won it. Its buy-in is what the reward is counted in.
 */
export function yourTable(venueRecords: Readonly<Record<string, { won?: number } | undefined>>): {
  id: string
  name: string
  buyIn: number
} {
  const next = VENUES.findIndex((v) => (venueRecords[v.id]?.won ?? 0) === 0)
  const venue = VENUES[next === -1 ? VENUES.length - 1 : Math.max(0, next - 1)]
  return { id: venue.id, name: venue.name, buyIn: venue.buyIn }
}

/** A chip count a person would say out loud: 25, 150, 2,500, 45,000. */
export function roundNice(n: number): number {
  const step = n < 100 ? 5 : n < 1_000 ? 25 : n < 10_000 ? 250 : n < 100_000 ? 2_500 : 5_000
  return Math.max(step, Math.round(n / step) * step)
}

/** Where a streak day falls on the seven-day ladder, 1–7. */
export function ladderDay(streakDay: number): number {
  return ((Math.max(1, streakDay) - 1) % LADDER.length) + 1
}

export interface Reward {
  /** The streak day this reward is for. */
  streakDay: number
  /** Where it sits in its week, 1–7. */
  ladderDay: number
  /** The rung of the ladder it pays: the streak day, held at 7 past the first week. */
  rate: number
  /** What a non-member gets, a bonus included. */
  baseChips: number
  /** What this player gets, a bonus included. */
  chips: number
  /** The part of `chips` that is a bonus day's extra, or 0. */
  bonus: number
  /** What the streak hands over today, or null. On a pick day with a choice, null. */
  unlock: StreakUnlock | null
  /** A pick day with more than one thing left: choose one of these. Else empty. */
  choices: StreakUnlock[]
  /**
   * The Chip-mas extra already counted in `chips` and `baseChips`, and what it
   * hands over (lib/chipmas `withChipmas`). Absent on any other day.
   */
  chipmas?: ChipmasReward
}

/**
 * The reward on this streak day, for a player whose table has this buy-in.
 * `owned` decides what a pick day still offers; without it, the whole pool.
 */
export function rewardFor(
  streakDay: number,
  buyIn: number,
  member: boolean,
  owned: readonly string[] = [],
): Reward {
  const day = ladderDay(streakDay)
  const rate = Math.min(Math.max(1, streakDay), LADDER.length)
  const times = member ? MEMBER_MULTIPLIER : 1
  const baseBonus = BONUS_DAYS[streakDay] ? roundNice(buyIn * BONUS_DAYS[streakDay]) : 0
  const baseChips = roundNice(buyIn * LADDER[rate - 1]) + baseBonus
  const left = pickChoices(streakDay, owned)
  const pickDay = PICK_DAYS.includes(streakDay)
  return {
    streakDay,
    ladderDay: day,
    rate,
    baseChips,
    chips: baseChips * times,
    bonus: baseBonus * times,
    // The last thing in the pool needs no choosing.
    unlock: pickDay
      ? left.length === 1
        ? left[0]
        : null
      : (MILESTONES.find((m) => m.day === streakDay) ?? null),
    choices: left.length > 1 ? left : [],
  }
}

/** A day worth looking forward to: something handed over, a choice, or extra chips. */
export interface Coming {
  day: number
  kind: 'unlock' | 'pick' | 'bonus'
  /** The thing, for an unlock. */
  unlock: StreakUnlock | null
  /** What a pick still offers. */
  choices: StreakUnlock[]
  /** A bonus day's extra, in buy-ins. */
  buyIns: number
}

/** The next `n` days after `streakDay` that hand something over, soonest first. */
export function comingUp(streakDay: number, owned: readonly string[] = [], n = 3): Coming[] {
  const days = new Set<number>([
    ...MILESTONES.map((m) => m.day),
    ...PICK_DAYS,
    ...Object.keys(BONUS_DAYS).map(Number),
  ])
  const out: Coming[] = []
  for (const day of [...days].sort((a, b) => a - b)) {
    if (day <= streakDay) continue
    if (PICK_DAYS.includes(day)) {
      const choices = pickChoices(day, owned)
      if (choices.length > 1) out.push({ day, kind: 'pick', unlock: null, choices, buyIns: 0 })
      else if (choices.length === 1)
        out.push({ day, kind: 'unlock', unlock: choices[0], choices: [], buyIns: 0 })
    } else {
      const unlock = MILESTONES.find((m) => m.day === day) ?? null
      if (unlock) {
        if (!owned.includes(unlock.id))
          out.push({ day, kind: 'unlock', unlock, choices: [], buyIns: 0 })
      } else {
        out.push({ day, kind: 'bonus', unlock: null, choices: [], buyIns: BONUS_DAYS[day] })
      }
    }
    if (out.length >= n) break
  }
  return out
}

/** Has today's reward still to be claimed? */
export function claimable(record: RewardRecord | null | undefined, today: string): boolean {
  return (record?.lastClaim ?? null) !== today
}

/**
 * The streak day a claim today lands on. Today already played is today's day;
 * a run alive from yesterday goes one up; anything else is day 1.
 */
export function claimDay(streak: PlayStreak, today: string): number {
  return recordPlay(streak, today).current
}

/** The next streak item after `streakDay`, or null past the last one. */
export function nextMilestone(streakDay: number): StreakUnlock | null {
  return MILESTONES.find((m) => m.day > streakDay) ?? null
}

/** Every day the streak sheet gives its own row: an unlock, a pick or a bonus. */
export function isNotableDay(streakDay: number): boolean {
  return (
    PICK_DAYS.includes(streakDay) ||
    streakDay in BONUS_DAYS ||
    MILESTONES.some((m) => m.day === streakDay)
  )
}

/** Those days, in order, once each. */
export const NOTABLE_DAYS: readonly number[] = [
  ...new Set([
    ...MILESTONES.map((m) => m.day),
    ...PICK_DAYS,
    ...Object.keys(BONUS_DAYS).map(Number),
  ]),
].sort((a, b) => a - b)

/**
 * Two devices' records, combined. The later claim wins, so a claim on either
 * device counts for both and signing in elsewhere is not a second reward.
 */
export function mergeRewards(
  a: RewardRecord | null | undefined,
  b: RewardRecord | null | undefined,
): RewardRecord | null {
  const x = a?.lastClaim ?? null
  const y = b?.lastClaim ?? null
  if (x === null) return y === null ? (a ?? b ?? null) : { lastClaim: y }
  if (y === null) return { lastClaim: x }
  return { lastClaim: daysBetween(x, y) > 0 ? y : x }
}
