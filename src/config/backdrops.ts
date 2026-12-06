// The paintings a profile can sit in front of (docs/social.md → "Background").
//
// Every one of these is free: they are the game's own paintings, the venues and
// the rooms off the lobby, and choosing one says something about where you
// play. A profile with none chosen keeps the old rule: the venue that matches
// its rank when the rank is shown, the multiplayer table when it is not.
//
// The id is what `player_profiles.backdrop` stores, so an id is never renamed
// or reused. A removed painting falls back to that old rule.

export interface Backdrop {
  id: string
  name: string
  /** The painting, a square JPEG under /public. */
  src: string
}

const venue = (id: string, name: string): Backdrop => ({ id, name, src: `/venues/${id}.jpg` })
const room = (id: string, name: string): Backdrop => ({
  id: `room-${id}`,
  name,
  src: `/menu/${id}.jpg`,
})

export const BACKDROPS: readonly Backdrop[] = [
  // The ladder, bottom to top.
  venue('garage', 'Friends’ Garage'),
  venue('pub', 'The Pub'),
  venue('poolhall', 'The Pool Hall'),
  venue('cardroom', 'The Card Room'),
  venue('casino', 'Downtown Casino'),
  venue('riverboat', 'The Riverboat'),
  venue('penthouse', 'The Penthouse'),
  venue('montecarlo', 'Monte Carlo'),
  venue('vegas', 'Vegas Championship'),
  venue('mainevent', 'The Main Event'),
  // The side tables.
  venue('redeye', 'The Red-Eye'),
  venue('study', 'The Study'),
  venue('duel', 'The Duel'),
  venue('docks', 'The Docks'),
  venue('allnighter', 'The All-Nighter'),
  venue('chopshop', 'The Chop Shop'),
  venue('vault', 'The Vault'),
  venue('bigpot', 'The Big Pot'),
  venue('deepstack', 'Deep Stack'),
  venue('shortdeck', 'Short Deck'),
  venue('hilo', 'Hi-Lo'),
  venue('draw', 'Five-Card Draw'),
  venue('kitchen', 'The Kitchen Table'),
  venue('regulars', 'The Regulars’ Table'),
  // The rooms off the lobby.
  room('multiplayer', 'Multiplayer'),
  room('rail', 'The Rail'),
  room('ring-micro', 'Micro Ring'),
  room('ring-small', 'Small Ring'),
  room('ring-low', 'Low Ring'),
  room('ring-club', 'Club Ring'),
  room('ring-mid', 'Mid Ring'),
  room('ring-big', 'Big Ring'),
  room('ring-high', 'High Ring'),
  room('venues', 'The Ladder'),
  room('side', 'Side Tables'),
  room('daily', 'The Daily'),
  room('custom', 'Your Table'),
  room('solitaire', 'Poker Solitaire'),
  room('ten-hands', 'Ten Hands'),
  room('mystery', 'Mystery Card'),
]

const byId = new Map(BACKDROPS.map((b) => [b.id, b]))

/** The painting an id names, or undefined: none chosen, or one Pip no longer has. */
export function backdropById(id: string | null | undefined): Backdrop | undefined {
  return id ? byId.get(id) : undefined
}
