// Whether the game behind an invite can still be joined (docs/social.md →
// Inbox). An invite stays in the inbox for 30 days; the room it is for is
// cleared within days, so without asking, Join leads nowhere.

import type { RoomPeek } from './client'

/** Why an invite has nothing left to join. */
export type InviteEnd = 'over' | 'started'

/**
 * What became of an invite's game, or null while Join still makes sense. `peek`
 * is null when the server says there is no such room.
 *
 * A live table already dealt stays joinable here: whoever left it for a moment
 * gets back to their seat that way, and it is gone within hours. A slow game
 * you sit at is known from your own list, so one that has started is not yours.
 */
export function inviteEnd(peek: Pick<RoomPeek, 'kind' | 'phase'> | null): InviteEnd | null {
  if (!peek || peek.phase === 'finished' || peek.phase === 'closed') return 'over'
  return peek.kind === 'slow' && peek.phase === 'playing' ? 'started' : null
}
