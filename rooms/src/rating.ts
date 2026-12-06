// Somebody's Pip Rating as the table may show it (docs/rating.md → "Where
// else it shows"). Asked for once, as they sit down or come back.
//
// The same rule as their profile and the friends list: only a rating that is
// on the board (not hidden, not flagged), past provisional, and that they have
// not taken off their profile. Null for anything else, and the seat shows no
// number. Best effort: a read that fails never holds up a seat.

import { PROVISIONAL_DECISIONS } from '@/lib/rating'
import type { Env } from './env'
import { serviceHeaders } from './notify'

export async function seatRating(env: Env, userId: string): Promise<number | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  const headers = serviceHeaders(env.SUPABASE_SERVICE_ROLE_KEY)
  const user = `user_id=eq.${encodeURIComponent(userId)}`
  try {
    const [board, profile] = await Promise.all([
      fetch(
        `${env.SUPABASE_URL}/rest/v1/ratings?${user}&hidden=is.false&flagged=is.false&select=rating,rated_decisions`,
        { headers },
      ),
      fetch(`${env.SUPABASE_URL}/rest/v1/player_profiles?${user}&select=shown`, { headers }),
    ])
    if (!board.ok || !profile.ok) return null
    const [row] = (await board.json()) as { rating: number; rated_decisions: number }[]
    const [card] = (await profile.json()) as { shown: string[] | null }[]
    if (!row || row.rated_decisions < PROVISIONAL_DECISIONS) return null
    // No profile yet shows the rating by default, as a new one does.
    if (card?.shown && !card.shown.includes('rating')) return null
    return row.rating
  } catch {
    return null
  }
}
