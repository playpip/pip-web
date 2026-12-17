// Somebody's Pip Rating as the table may show it (docs/rating.md → "Where
// else it shows"), and the flair after their name (src/config/flairs.ts).
// Asked for once, as they sit down or come back.
//
// The same rule as their profile and the friends list: only a rating that is
// on the board (not hidden, not flagged), past provisional, and that they have
// not taken off their profile. Null for anything else, and the seat shows no
// number. Best effort: a read that fails never holds up a seat.

import { PROVISIONAL_DECISIONS } from '@/lib/rating'
import type { Env } from './env'
import { serviceHeaders } from './notify'

/** What a seat wears from the player's public profile. */
export interface SeatCard {
  rating: number | null
  /** A flair id, in the shape the database accepted. The app looks it up. */
  flair: string | null
  /**
   * The account is flagged (docs/admin.md → Players): hidden, not banned. It
   * sits as "Player" with no rating or flair, and a table it opens is left off
   * the open tables list.
   */
  flagged: boolean
}

const NOTHING: SeatCard = { rating: null, flair: null, flagged: false }

/** The name a seat shows: the player's own, unless the account is flagged. */
export const seatName = (name: string, card: SeatCard): string => (card.flagged ? 'Player' : name)

export async function seatCard(env: Env, userId: string): Promise<SeatCard> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return NOTHING
  const headers = serviceHeaders(env.SUPABASE_SERVICE_ROLE_KEY)
  const user = `user_id=eq.${encodeURIComponent(userId)}`
  try {
    const [board, profile] = await Promise.all([
      fetch(
        `${env.SUPABASE_URL}/rest/v1/ratings?${user}&hidden=is.false&flagged=is.false&select=rating,rated_decisions`,
        { headers },
      ),
      fetch(`${env.SUPABASE_URL}/rest/v1/player_profiles?${user}&select=shown,flair,flagged`, {
        headers,
      }),
    ])
    // The flair needs only the profile; the rating needs both.
    const [card] = profile.ok
      ? ((await profile.json()) as {
          shown: string[] | null
          flair?: string | null
          flagged?: boolean
        }[])
      : []
    if (card?.flagged) return { rating: null, flair: null, flagged: true }
    const flair = typeof card?.flair === 'string' && card.flair ? card.flair.slice(0, 40) : null
    const none = { rating: null, flair, flagged: false }
    if (!board.ok || !profile.ok) return none
    const [row] = (await board.json()) as { rating: number; rated_decisions: number }[]
    if (!row || row.rated_decisions < PROVISIONAL_DECISIONS) return none
    // No profile yet shows the rating by default, as a new one does.
    if (card?.shown && !card.shown.includes('rating')) return none
    return { rating: row.rating, flair, flagged: false }
  } catch {
    return NOTHING
  }
}
