// The paintings a profile can sit in front of (docs/social.md → "Background").
//
// The game's own paintings, the venues and the rooms off the lobby, are free:
// choosing one says something about where you play. The places at the end are
// not venues (scripts/art/scenes/backdrops.ts) and are earned by a streak
// (`streakDay`, lib/dailyReward) or bought with chips (`price`, config/shop). A profile with none chosen keeps
// the old rule: the venue that matches its rating band when the rating is
// shown, the multiplayer table when it is not.
//
// The id is what `player_profiles.backdrop` stores, so an id is never renamed
// or reused. A removed painting falls back to that old rule.

export interface Backdrop {
  id: string
  name: string
  /** The painting, a square JPEG under /public. */
  src: string
  /** Earned on this day of a streak by the daily reward. */
  streakDay?: number
  /** Chips, at Pearl's counter (config/shop). Neither this nor a streak day: free. */
  price?: number
  /** One dry line, for the reward that hands it over. */
  blurb?: string
}

const venue = (id: string, name: string): Backdrop => ({ id, name, src: `/venues/${id}.jpg` })
const room = (id: string, name: string): Backdrop => ({
  id: `room-${id}`,
  name,
  src: `/menu/${id}.jpg`,
})

const place = (id: string, name: string, streakDay: number, blurb: string): Backdrop => ({
  id,
  name,
  src: `/backdrops/${id}.jpg`,
  streakDay,
  blurb,
})

const sold = (id: string, name: string, price: number, blurb: string): Backdrop => ({
  id,
  name,
  src: `/backdrops/${id}.jpg`,
  price,
  blurb,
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
  venue('invitational', 'The Invitational'),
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
  room('ring-million', 'Million Ring'),
  room('ring-gold', 'Gold Ring'),
  room('venues', 'The Ladder'),
  room('side', 'Side Tables'),
  room('daily', 'The Daily'),
  room('custom', 'Your Table'),
  room('solitaire', 'Poker Solitaire'),
  room('ten-hands', 'Ten Hands'),
  room('mystery', 'Mystery Card'),
  // Places, earned by a streak. The first two are in the day 7 pick.
  place('campfire', 'The Campfire', 7, 'A fire, a tent, and more stars than you can count.'),
  place('lighthouse', 'The Lighthouse', 7, 'Somebody has to stay up.'),
  place('harbour', 'The Harbour', 18, 'Boats in, lamps on.'),
  place('night-train', 'The Night Train', 40, 'Every window lit, nobody asleep.'),
  place('observatory', 'The Observatory', 75, 'Seventy-five nights of looking up.'),
  place('aurora', 'Northern Lights', 90, 'Ninety days in. The sky noticed.'),
  place('bridge', 'The Bridge', 120, 'Strung with lights from one side to the other.'),
  place('balloons', 'The Balloons', 250, 'Up, quietly, at dusk.'),
  place('picture-house', 'The Picture House', 300, 'Your name is not on the marquee. It could be.'),
  // Places, sold at Pearl's counter.
  sold('cabin', 'The Cabin', 2_000, 'Snowed in, and not sorry.'),
  sold('motel', 'The Motel', 5_000, 'Vacancy. There is always vacancy.'),
  sold('pier', 'The Pier', 8_000, 'The big wheel, still turning after hours.'),
  sold('rooftop', 'The Rooftop', 12_000, 'Two chairs, a string of lights, the whole city.'),
  sold(
    'glasshouse',
    'The Glasshouse',
    20_000,
    'Warm inside. Somebody left the lights on for the plants.',
  ),
]

const byId = new Map(BACKDROPS.map((b) => [b.id, b]))

/** What `profile.owned` holds for an earned painting. */
export function backdropOwnedId(id: string): string {
  return `backdrop-${id}`
}

/** Can this player put it behind their profile? Free ones always; the rest once earned or bought. */
export function backdropUnlocked(b: Backdrop, owned: ReadonlySet<string>): boolean {
  return (b.streakDay === undefined && b.price === undefined) || owned.has(backdropOwnedId(b.id))
}

/** The painting behind an `owned` id (`backdrop-<id>`), for the shop's picture of it. */
export function backdropByOwnedId(ownedId: string): Backdrop | undefined {
  return byId.get(ownedId.replace(/^backdrop-/, ''))
}

/** The painting an id names, or undefined: none chosen, or one Pip no longer has. */
export function backdropById(id: string | null | undefined): Backdrop | undefined {
  return id ? byId.get(id) : undefined
}
