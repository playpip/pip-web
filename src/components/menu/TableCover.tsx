import { CategoryArt, categoryImage } from './CategoryArt'
import { ChallengerFace } from './ChallengerFace'
import { VenueArt, venueImage } from './VenueArt'
import type { Character } from '@/config/cast'
import { BOTS_VENUE_ID } from '@/config/bots'
import { CUSTOM_VENUE_ID } from '@/config/customTable'
import type { Venue } from '@/config/venues'
import { isChallengeTable } from '@/lib/challenge'

/**
 * Which set of paintings a table's cover is in, and its id there. The Rail and
 * the Daily are painted as menu tiles (`CategoryArt`), rooms as venues
 * (`VenueArt`). Challenges and tables of bots have no painting of their own and
 * wear The Duel's, as their cards on Home do. Asking the wrong set draws the
 * fallback SVG, which is why everything that shows "some table" comes here.
 */
function tableArt(venue: Venue): { set: 'menu' | 'venue'; id: string } {
  if (venue.cash || venue.daily) return { set: 'menu', id: venue.id }
  if (venue.id === BOTS_VENUE_ID || venue.id === CUSTOM_VENUE_ID || isChallengeTable(venue))
    return { set: 'venue', id: 'duel' }
  return { set: 'venue', id: venue.id }
}

/** The painting behind a table's cover, or undefined if it would draw the fallback. */
export function tableImage(venue: Venue): string | undefined {
  const { set, id } = tableArt(venue)
  return set === 'menu' ? categoryImage(id) : venueImage(id)
}

/** Any table's cover: a face for a challenger, the table's own painting otherwise. */
export function TableCover({ venue, challenger }: { venue: Venue; challenger?: Character }) {
  const className = 'absolute inset-0 size-full'
  if (challenger)
    return <ChallengerFace character={challenger} accent={venue.accent} className={className} />
  const { set, id } = tableArt(venue)
  const Art = set === 'menu' ? CategoryArt : VenueArt
  return <Art id={id} accent={venue.accent} className={className} />
}
