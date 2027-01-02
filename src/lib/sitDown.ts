// Whether a player may sit at a table, asked in two places that must agree.
//
// The lobby asks to decide whether to offer a venue; `/play/[venue]` asks to
// decide whether to honour the link. They used to ask separately, and after
// escrow shipped (technology#90) they answered differently: the cards read
// `spendableRoll` and the route read `profile.roll`, so a player holding a
// buy-in on another device was offered a table and then sent straight back to
// the home screen by the route that was supposed to seat them. A dead click,
// with no message, on a card the app had just told them they could afford.
//
// So the decision lives here, once, and both callers import it. Same reason
// `ALL_VENUES` exists: two code paths deriving the same answer from the same
// state will drift, and the drift is invisible until somebody clicks.
//
// **The Roll these answer against is the spendable one**, not `profile.roll`:
// `sitDown` reclaims another device's escrow before it takes the buy-in, so
// chips on a laptop's table are chips this phone can sit down with. That is
// only true of the sit-down path. A rebuy at a table already open here, or the
// Chip Shop, spends `roll` and must keep reading it (see lib/useSpendableRoll).

import { VENUES, canAfford, freerollOpen, type Venue } from '@/config/venues'
import { type ExamRecords, examPassed } from '@/lib/exams'
import type { VenueRecord } from '@/store/profile'
import {
  currentChallenge,
  isChallengeTable,
  type Challenge,
  type ChallengeInput,
} from '@/lib/challenge'
import { spendableRoll, type Escrow } from '@/lib/sync/escrow'

/**
 * The two fields any Roll-versus-price question needs.
 *
 * Narrower than {@link SitDownInput} on purpose: the freeroll is decided from
 * the Roll alone, and a caller that only wants that answer should not have to
 * hold a challenge record to ask for it. Asking for more than the question
 * needs is how the table's end-of-run overlays ended up calling `freerollOpen`
 * directly and disagreeing with the route.
 */
export interface RollInput {
  roll: number
  escrow?: Escrow | null
}

/** The profile fields a sit-down is decided from. */
export interface SitDownInput extends ChallengeInput, RollInput {
  /** What the player holds: a streak table opens only for an id in here. */
  owned?: readonly string[]
  /** Webb's exams: After hours opens only with one passed. */
  exams?: ExamRecords
}

/** Why the table said no. `null` from {@link refuseSitDown} means it said yes. */
export type SitDownRefusal =
  | 'cannot-afford'
  | 'freeroll-closed'
  | 'not-your-challenge'
  | 'members-only'
  | 'streak-locked'
  | 'not-invited'
  | 'rung-locked'
  | 'exam-first'

/**
 * The Roll every question on this page is answered against.
 *
 * Exported so a caller that needs the number itself (a price, a locked tile)
 * reads the same one the guard does rather than reaching for `profile.roll`.
 */
export function rollToSitDownWith(p: RollInput, device: string): number {
  return spendableRoll(p.roll, p.escrow, device)
}

/**
 * The rung somebody has to win before this one opens, or null when it is open
 * (Will, 2027-01-02: each room opens once you have won the one before).
 *
 * **Nobody was shut out of a room they already had.** Until that day the Roll
 * was the only gate, so there are players past a rung they never won. A rung is
 * open to anybody who has sat at it, or at any above it, as well.
 */
export function rungBefore(
  venue: Venue,
  records: Readonly<Record<string, VenueRecord | undefined>>,
): Venue | null {
  const at = VENUES.findIndex((v) => v.id === venue.id)
  if (at <= 0) return null
  const before = VENUES[at - 1]
  if ((records[before.id]?.won ?? 0) > 0) return null
  const been = VENUES.slice(at).some((v) => (records[v.id]?.entered ?? 0) > 0)
  return been ? null : before
}

/**
 * Why this player cannot sit at this venue, or `null` if they can.
 *
 * Money only, with one exception: the Daily's once-a-day rule and a resumed
 * table are the route's business, because both are about what has already
 * happened rather than what the Roll can cover.
 *
 * **`member` is a fourth argument rather than a field on `p` on purpose.**
 * Everything in `p` comes off the persisted profile, and membership must never
 * live there: `profiles` is written by the client under an own-row-only policy,
 * so a `member` in that blob would be settable by editing localStorage. It
 * comes from `useEntitlement()`, which reads a table the client cannot write.
 * Keeping it out of the profile-shaped object is what stops the next person
 * adding it to the profile for tidiness.
 *
 * It is required rather than defaulted for the reason the rest of this file
 * exists: a caller that forgets it should fail to compile, not quietly seat a
 * stranger. `false` is the honest answer while the row is still in flight.
 */
export function refuseSitDown(
  venue: Venue,
  p: SitDownInput,
  device: string,
  member: boolean,
): SitDownRefusal | null {
  // Before the money, because "you need a membership" is the true reason and
  // "you cannot afford it" would be a lie told to a player whose Roll is fine.
  // It also keeps the buy-in off the screen for a table they cannot open.
  if (venue.membersOnly && !member) return 'members-only'
  // The locks that come before the money: chips alone never open these, so
  // naming a price would send somebody off to win chips that will not.
  if (rungBefore(venue, p.venueRecords)) return 'rung-locked'
  if (venue.requiresWin && !((p.venueRecords[venue.requiresWin]?.won ?? 0) > 0)) {
    return 'not-invited'
  }
  if (venue.requiresExam && !examPassed(p.exams, venue.requiresExam)) return 'exam-first'
  const roll = rollToSitDownWith(p, device)
  if (!canAfford(venue, roll)) return 'cannot-afford'
  // The freeroll is a safety net, not a farm: only when you can't afford the
  // ladder. A buy-in parked on another device still counts as affording it.
  if (venue.freeroll && !freerollOpen(roll)) return 'freeroll-closed'
  // A challenge table pays ~2.5x, so the only way in is the challenge actually
  // standing. The route exists (it has to, or the card's link 404s under static
  // export) but guessing `/play/challenge-high` gets you turned around rather
  // than a repeatable heads-up farm two bands above your game.
  if (isChallengeTable(venue) && challengeOnOffer(p, device)?.venue.id !== venue.id) {
    return 'not-your-challenge'
  }
  // A streak table opens for the streak and nothing else. After the money, so
  // the money is still the first thing any table says to a short Roll.
  if (venue.streakUnlock && !(p.owned ?? []).includes(venue.streakUnlock)) return 'streak-locked'
  return null
}

/** The standing challenge, or `null` when the Roll cannot reach one. */
export function challengeOnOffer(p: SitDownInput, device: string): Challenge | null {
  return currentChallenge({ ...p, roll: rollToSitDownWith(p, device) })
}

/**
 * Is the freeroll open to this player? True means they are out of chips.
 *
 * Every surface that offers the freeroll has to ask this rather than
 * `freerollOpen(profile.roll)`, because the route that honours the click asks
 * it here. A buy-in parked on another device is chips, so it closes the
 * freeroll, and a surface that has not noticed offers a button that bounces
 * the player back to the home screen without a word.
 */
export function freerollOnOffer(p: RollInput, device: string): boolean {
  return freerollOpen(rollToSitDownWith(p, device))
}
