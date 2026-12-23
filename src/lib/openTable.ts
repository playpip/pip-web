// The table a device left unfinished (`pip.table`, store/game): which venue it
// is, the way back to it, and what standing up from it pays.

import { BOTS_VENUE_ID, openBotTable } from '@/config/bots'
import { CUSTOM_VENUE_ID, customVenue, type CustomTableSpec } from '@/config/customTable'
import { MYSTERY_TABLE, TEN_HANDS, venueById, type Venue } from '@/config/venues'
import type { TableSnapshot } from '@/store/game'

/** The quick games that are tables: not in `venueById`, and played on their own pages. */
const QUICK_TABLES: readonly Venue[] = [TEN_HANDS, MYSTERY_TABLE]

/** The venue an unfinished table is at, or undefined if it can no longer be built. */
export function openTableVenue(
  snapshot: TableSnapshot,
  customTable: CustomTableSpec | null,
): Venue | undefined {
  if (snapshot.venueId === CUSTOM_VENUE_ID)
    return customTable ? customVenue(customTable) : undefined
  if (snapshot.venueId === BOTS_VENUE_ID) return openBotTable(snapshot)
  return QUICK_TABLES.find((v) => v.id === snapshot.venueId) ?? venueById(snapshot.venueId)
}

/** The route that puts you back in your seat. */
export function openTablePath(venueId: string): string {
  return QUICK_TABLES.some((v) => v.id === venueId) ? `/game/quick/${venueId}` : `/play/${venueId}`
}

/**
 * The chips in front of you there. Mid-hand that is the hand's own stack, so
 * chips already in the pot stay in it, as they do when you leave from the felt.
 */
export function openTableStack(snapshot: TableSnapshot): number {
  const id = snapshot.seats.find((s) => s.isHuman)?.id
  const seats = snapshot.live?.hand.players ?? snapshot.seats
  return seats.find((s) => s.id === id)?.stack ?? 0
}
