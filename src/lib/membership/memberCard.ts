// What a member sees of their membership on the lobby (Will, 2026-12-20).
//
// **Why it exists.** A free player's lobby counts hands towards their report
// (`FreeReportCard`) and names the membership (`MembershipCard`). Both go away
// the moment somebody joins, and until now nothing took their place: the report
// had no way in from Home, and the session review was reached from the end of
// a run or two taps into Stats. A member who never found either was paying for
// two things they had not seen, and two of the first seven cancelled inside
// nine days.
//
// So the card is the two things the membership does about *your own play*,
// each one tap away: the report's top finding, and the last session kept for
// review. Nothing is written for the card. The finding is `reportTeaser`'s,
// the same line a free player is shown at the end of a run, and the session's
// numbers are `tallySession`'s, the ones the review itself opens on.
//
// Pure and storage-free, like `freeReport.ts`: the card reads the profile and
// the kept session and hands them in.

import { DEEP_MIN_HANDS, type DeepRead } from '@/lib/deepCoach'
import { reportTeaser } from '@/lib/review/teaser'
import { tallySession } from '@/lib/review/session'
import type { ReviewSession } from '@/lib/review/types'

/** The report's row: counting towards it, its top finding, or nothing to fix. */
export type MemberReportRow =
  | { kind: 'counting'; hands: number; of: number }
  | { kind: 'finding'; title: string; sample: number; unit: string; more: number }
  | { kind: 'clear'; hands: number }

/**
 * Where a member's report stands, for one row.
 *
 * `hands` is `tendencies.handsDealt`, the number `deepRead` waits on, so the
 * row and the report page can never disagree about how far along a player is.
 */
export function memberReportRow(read: DeepRead, hands: number): MemberReportRow {
  if (read.waitingFor !== null || read.hands === null) {
    return { kind: 'counting', hands: Math.min(hands, DEEP_MIN_HANDS), of: DEEP_MIN_HANDS }
  }
  const teaser = reportTeaser(read)
  if (!teaser) return { kind: 'clear', hands: read.hands }
  return {
    kind: 'finding',
    title: teaser.title,
    sample: teaser.sample,
    unit: teaser.unit,
    more: teaser.more,
  }
}

/** The last session's row: where it was, how long, and what there is to look at. */
export interface MemberReviewRow {
  venueName: string
  hands: number
  /** Priced decisions the review marks as wrong. */
  toLookAt: number
  /** Where the review opens: a multiplayer game is asked for by its code. */
  href: string
}

/**
 * The session kept on this device, as a row, or `null` when there is none worth
 * opening: nothing kept, no hands in it, still being played (the lobby's
 * resume card is the way back to that), or somebody else's game.
 */
export function memberReviewRow(session: ReviewSession | null): MemberReviewRow | null {
  if (!session || session.owner || session.endedAt === null) return null
  if (session.hands.length === 0) return null
  return {
    venueName: session.venueName,
    hands: session.hands.length,
    toLookAt: tallySession(session).wrong,
    href: session.room ? `/game/review?room=${session.room.code}` : '/game/review',
  }
}

/** The line under a row's title. One place so the card and its test agree. */
export function reportRowLine(row: MemberReportRow): string {
  if (row.kind === 'counting') {
    return `It opens at ${row.of} hands. You have played ${row.hands}.`
  }
  if (row.kind === 'clear') {
    return `Nothing to fix over ${row.hands.toLocaleString('en-GB')} hands.`
  }
  const counted = `Counted over ${row.sample.toLocaleString('en-GB')} ${row.unit}.`
  if (row.more === 0) return counted
  return `${counted} ${row.more === 1 ? '1 more finding' : `${row.more} more findings`} inside.`
}

export function reviewRowLine(row: MemberReviewRow): string {
  const hands = row.hands === 1 ? '1 hand' : `${row.hands} hands`
  if (row.toLookAt === 0) return `${hands}. No call or fold marked wrong.`
  return `${hands}. ${row.toLookAt === 1 ? '1 decision' : `${row.toLookAt} decisions`} to look at.`
}
