'use client'

// One table at a time. Sitting down overwrites the saved table, which used to
// throw away a game in progress and the chips on it without a word. So every
// way of sitting down comes through `seatOrAsk`, and with another game open the
// player is asked first (components/table/OpenTablePrompt).

import { create } from 'zustand'
import { cashOutValue, type Venue } from '@/config/venues'
import { openTableStack, openTableVenue } from '@/lib/openTable'
import { dropUnbackedTable, loadTableSnapshot, parkTable, standUpFromOpenTable } from './game'
import { useProfile } from './profile'

interface SeatAsk {
  /** Where the player is trying to sit: the screen that shows the question. */
  to: string
  /** The game already open. */
  open: Venue
  /** What standing up from it puts back in the Roll. */
  cashOut: number
  seat: () => void
}

export const useSeatAsk = create<{ ask: SeatAsk | null }>(() => ({ ask: null }))

export const dismissSeatAsk = () => useSeatAsk.setState({ ask: null })

/**
 * Sit down (`seat`), or ask first when a game is open somewhere else. `fresh`
 * asks about one open at the same venue too: a new game of bots replaces the old.
 */
export function seatOrAsk(to: string, seat: () => void, fresh = false) {
  dismissSeatAsk()
  const profile = useProfile.getState()
  // Chips another device has since taken back are not here to cash out.
  dropUnbackedTable(profile.escrow)
  const snapshot = loadTableSnapshot()
  const open =
    snapshot && (fresh || snapshot.venueId !== to)
      ? openTableVenue(snapshot, profile.customTable)
      : undefined
  if (!snapshot || !open) {
    seat()
    return
  }
  // Stopped where it is, so the figure in the question is the one that is paid.
  parkTable()
  const cashOut = cashOutValue(open, openTableStack(snapshot))
  useSeatAsk.setState({ ask: { to, open, cashOut, seat } })
}

/** "Leave and sit down": cash the open game out, then take the new seat. */
export function leaveAndSeat() {
  const { ask } = useSeatAsk.getState()
  if (!ask) return
  dismissSeatAsk()
  standUpFromOpenTable(ask.open)
  ask.seat()
}
