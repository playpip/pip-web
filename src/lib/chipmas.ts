// The 12 Days of Chip-mas (Will, 2026-12-18): for twelve days over Christmas
// the daily reward pays extra, and three of the days hand over something to
// keep.
//
// **A layer on the daily reward, not a second one.** There is no Chip-mas
// claim: claiming the daily reward (lib/dailyReward) on a day inside the window
// is a Chip-mas day. So there is still one card, one dialog and one claim a
// day, and the lock that stops a second claim is the one already there.
//
// **Rewards come in order, and a missed day pushes you back** (Will,
// 2026-12-15). The record counts claims, not dates: somebody who misses the
// second day gets reward 2 on the third. The window still closes after twelve
// days, so every missed day costs a reward off the top, and only somebody who
// claims on all twelve reaches the last one.
//
// **Extra chips, in buy-ins at your table**, the same measure the ladder uses,
// so it means as much at the Main Event as at the Garage. Members double it
// with the rest.
//
// **The gifts are kept for good**, like anything else the daily reward hands
// over. They carry `gift` in their config: held in `owned` once given, never
// sold, and not listed for anybody who does not have them.
//
// Pure: every function takes the day key it is asked about.

import { SHOP_ITEMS } from '@/config/shop'
import { MEMBER_MULTIPLIER, roundNice, type Reward, type StreakUnlock } from '@/lib/dailyReward'
import { daysBetween } from '@/lib/streak'

/** The twelve days, as UTC day keys, both ends included. */
export const CHIPMAS = {
  /** The year it starts in: what a record is kept against. */
  year: 2026,
  start: '2026-12-25',
  end: '2027-01-05',
} as const

/** Each reward's extra, in buy-ins at your table, rewards 1–12. */
export const CHIPMAS_EXTRA: readonly number[] = [
  0.5, 0.5, 0.75, 0.75, 1, 1, 1.25, 1.5, 1.75, 2, 2.5, 3,
]

export const CHIPMAS_DAYS = CHIPMAS_EXTRA.length

/** The rewards that hand something over: reward number → shop item id. */
export const CHIPMAS_GIFTS: Readonly<Record<number, string>> = {
  6: 'ring-candycane',
  11: 'flair-tree',
  12: 'flair-santa',
}

/**
 * The persisted record: how many Chip-mas rewards have been claimed, which
 * year's, and the day of the last one. The day is what makes "today's reward"
 * the same answer before and after it is claimed.
 */
export interface ChipmasRecord {
  year: number
  claims: number
  /** The UTC day the latest of them was claimed. */
  last: string
}

/** Is this day one of the twelve? */
export function chipmasOn(today: string): boolean {
  return today >= CHIPMAS.start && today <= CHIPMAS.end
}

/** Rewards claimed so far this Chip-mas. Another year's record counts for nothing. */
export function chipmasClaims(record: ChipmasRecord | null | undefined): number {
  if (!record || record.year !== CHIPMAS.year) return 0
  return Math.min(CHIPMAS_DAYS, Math.max(0, Math.floor(record.claims)))
}

/** Was a Chip-mas reward claimed on this day? */
function claimedOn(record: ChipmasRecord | null | undefined, today: string): boolean {
  return chipmasClaims(record) > 0 && record?.last === today
}

/**
 * Which of the twelve rewards belongs to the day `ahead` days from today (0 is
 * today), for somebody who claims every day from now. Today's is the same
 * number before and after it is claimed. Null outside the window, or past the
 * twelfth.
 */
export function chipmasDay(
  record: ChipmasRecord | null | undefined,
  today: string,
  ahead = 0,
): number | null {
  if (!chipmasOn(today) || ahead < 0) return null
  if (ahead > daysBetween(today, CHIPMAS.end)) return null
  const claims = chipmasClaims(record)
  const day = (claimedOn(record, today) ? claims : claims + 1) + ahead
  return day <= CHIPMAS_DAYS ? day : null
}

/**
 * The last reward somebody with this record can still get to, claiming every
 * day that is left. Twelve for somebody who has missed none.
 */
export function chipmasReach(record: ChipmasRecord | null | undefined, today: string): number {
  const claims = chipmasClaims(record)
  if (!chipmasOn(today)) return claims
  const todays = claimedOn(record, today) ? claims : claims + 1
  return Math.min(CHIPMAS_DAYS, todays + daysBetween(today, CHIPMAS.end))
}

/** What a reward hands over, as the daily reward draws and gives things. */
export function chipmasGift(day: number): StreakUnlock | null {
  const item = SHOP_ITEMS.find((entry) => entry.id === CHIPMAS_GIFTS[day])
  if (!item) return null
  const noun = item.kind === 'ring' ? ' ring' : item.kind === 'flair' ? ' flair' : ''
  return {
    day,
    id: item.id,
    name: `${item.name}${noun}`,
    blurb: item.blurb,
    item,
    venue: null,
    backdrop: null,
  }
}

/** One Chip-mas reward: its number, its extra chips, and what it hands over. */
export interface ChipmasReward {
  /** Which of the twelve, 1–12. */
  day: number
  /** What a non-member gets extra. */
  baseChips: number
  /** What this player gets extra. */
  chips: number
  gift: StreakUnlock | null
}

export function chipmasReward(day: number, buyIn: number, member: boolean): ChipmasReward {
  const baseChips = roundNice(buyIn * CHIPMAS_EXTRA[day - 1])
  return {
    day,
    baseChips,
    chips: baseChips * (member ? MEMBER_MULTIPLIER : 1),
    gift: chipmasGift(day),
  }
}

/**
 * A daily reward with its Chip-mas extra folded in: the chips go up and
 * `chipmas` says by how much and what comes with it. Unchanged outside the
 * window or once all twelve are claimed.
 */
export function withChipmas(
  reward: Reward,
  record: ChipmasRecord | null | undefined,
  today: string,
  buyIn: number,
  member: boolean,
  ahead = 0,
): Reward {
  const day = chipmasDay(record, today, ahead)
  if (day === null) return reward
  const extra = chipmasReward(day, buyIn, member)
  return {
    ...reward,
    baseChips: reward.baseChips + extra.baseChips,
    chips: reward.chips + extra.chips,
    chipmas: extra,
  }
}

/**
 * The record after a claim today: one more. Unchanged outside the window, once
 * all twelve are claimed, or if today's was already counted.
 */
export function recordChipmas(
  record: ChipmasRecord | null | undefined,
  today: string,
): ChipmasRecord | null {
  if (chipmasDay(record, today) === null || claimedOn(record, today)) return record ?? null
  return { year: CHIPMAS.year, claims: chipmasClaims(record) + 1, last: today }
}

/**
 * Two devices' records, combined. The later year wins, and within a year the
 * higher count: the daily reward's own lock means a day is only claimed once,
 * so the device that is ahead has simply seen more of the same claims.
 */
export function mergeChipmas(
  a: ChipmasRecord | null | undefined,
  b: ChipmasRecord | null | undefined,
): ChipmasRecord | null {
  if (!a) return b ?? null
  if (!b) return a
  if (a.year !== b.year) return a.year > b.year ? a : b
  if (a.claims !== b.claims) return a.claims > b.claims ? a : b
  return a.last >= b.last ? a : b
}
