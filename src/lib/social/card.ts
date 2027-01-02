// What a public profile can show, and the values it shows (docs/social.md).
//
// The player picks. Only what they picked leaves the device: `cardOf` copies
// those values and nothing else into `player_profiles.card`. The Pip Rating is
// the exception, read by the database from `ratings`, so it is the one number
// nobody can make up.

import { derivePlayStyle, type StyleKey } from '@/lib/playStyle'
import type { SeatStats } from '@/lib/reads'
import { type ExamRecords, EXAMS, examsPassed } from '@/lib/exams'
import type { MonthRecord } from '@/lib/month'
import { ladderRoad, lateRoad, learnRoad, standingAt } from '@/lib/road/steps'
import type { PlayStreak } from '@/lib/streak'
import type { DrillRecord, VenueRecord } from '@/store/profile'

export const SHOWABLE = [
  { key: 'rating', label: 'Pip Rating' },
  // Your Roll, under the word everybody uses for it.
  { key: 'roll', label: 'Chips' },
  { key: 'style', label: 'Player type' },
  { key: 'hands', label: 'Hands played' },
  { key: 'wins', label: 'Tournaments won' },
  { key: 'streak', label: 'Best streak' },
  { key: 'awards', label: 'Awards' },
  // Not a number: the list of games on the profile, each one open to replay (docs/games.md).
  { key: 'games', label: 'Games' },
  // Where you have got to, for your friends: your face on their roads (docs/road.md), the
  // month's skill and Webb's exams (docs/training.md).
  { key: 'road', label: 'Your progress' },
] as const

export type ShowKey = (typeof SHOWABLE)[number]['key']

/**
 * A new profile shows the rating, which is public on the leaderboard already,
 * its games (Will, 2026-11-27: "everything, like the session review"), and how
 * far along the roads it is (Will, 2027-01-02: "sharing by default should be on").
 */
export const DEFAULT_SHOWN: readonly ShowKey[] = ['rating', 'games', 'road']

export interface Card {
  roll?: number
  style?: StyleKey
  hands?: number
  wins?: number
  streak?: number
  awards?: number
  road?: RoadPlace
}

/** Steps behind you on each road: where you stand, counted from 0 (lib/road/steps). */
export interface RoadPlace {
  ladder: number
  learn: number
  /** On After hours. */
  late: number
  /** Webb's exams passed. */
  exams: number
  /** Right answers at the month's skill, and which month. */
  month: MonthRecord | null
}

/** The parts of the profile a card is made from. */
export interface CardSource {
  roll: number
  stats: { handsPlayed: number; tournamentsWon: number }
  venueRecords: Readonly<Record<string, VenueRecord>>
  lessons: readonly string[]
  drills: Readonly<Record<string, DrillRecord>>
  exams: ExamRecords
  month: MonthRecord | null
  tendencies: SeatStats
  streak: PlayStreak
  awards: Record<string, number>
}

export function roadPlace(
  p: Pick<CardSource, 'stats' | 'venueRecords' | 'lessons' | 'drills' | 'exams' | 'month'>,
): RoadPlace {
  return {
    ladder: standingAt(ladderRoad(p.venueRecords)),
    learn: standingAt(
      learnRoad({
        lessons: p.lessons,
        drills: p.drills,
        handsPlayed: p.stats.handsPlayed,
        exams: p.exams,
      }),
    ),
    late: standingAt(lateRoad(p.venueRecords)),
    exams: examsPassed(p.exams),
    month: p.month,
  }
}

/** A place read back from somebody else: null unless both roads are whole steps. */
export function parseRoad(v: unknown): RoadPlace | null {
  if (typeof v !== 'object' || v === null) return null
  const { ladder, learn, late, exams, month } = v as Record<string, unknown>
  const step = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0
  if (!step(ladder) || !step(learn)) return null
  const m = month as Partial<MonthRecord> | null | undefined
  return {
    ladder,
    learn,
    late: step(late) ? late : 0,
    exams: step(exams) ? Math.min(exams, EXAMS.length) : 0,
    month:
      typeof m?.month === 'string' && /^\d{4}-\d{2}$/.test(m.month) && step(m.right)
        ? { month: m.month, right: m.right }
        : null,
  }
}

export function cardOf(p: CardSource, shown: readonly ShowKey[]): Card {
  const card: Card = {}
  const on = (k: ShowKey) => shown.includes(k)
  if (on('roll')) card.roll = Math.max(0, Math.round(p.roll))
  if (on('style')) {
    const style = derivePlayStyle(p.tendencies)
    if (style.ready) card.style = style.key
  }
  if (on('hands')) card.hands = p.stats.handsPlayed
  if (on('wins')) card.wins = p.stats.tournamentsWon
  if (on('streak')) card.streak = p.streak.best
  if (on('awards')) card.awards = Object.keys(p.awards).length
  if (on('road')) card.road = roadPlace(p)
  return card
}

/** Only the keys Pip knows, in Pip's order: what a profile page may trust from the server. */
export function parseShown(v: unknown): ShowKey[] {
  if (!Array.isArray(v)) return []
  return SHOWABLE.map((s) => s.key).filter((k) => v.includes(k))
}

const STYLE_KEYS: readonly StyleKey[] = ['shark', 'maniac', 'rock', 'station']

/** A card as read back from somebody else's profile: anything malformed is left out. */
export function parseCard(v: unknown): Card {
  if (typeof v !== 'object' || v === null) return {}
  const o = v as Record<string, unknown>
  const count = (x: unknown) =>
    typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x) : undefined
  const card: Card = {}
  if (count(o.roll) !== undefined) card.roll = count(o.roll)
  if (typeof o.style === 'string' && STYLE_KEYS.includes(o.style as StyleKey)) {
    card.style = o.style as StyleKey
  }
  if (count(o.hands) !== undefined) card.hands = count(o.hands)
  if (count(o.wins) !== undefined) card.wins = count(o.wins)
  if (count(o.streak) !== undefined) card.streak = count(o.streak)
  if (count(o.awards) !== undefined) card.awards = count(o.awards)
  const road = parseRoad(o.road)
  if (road) card.road = road
  return card
}
