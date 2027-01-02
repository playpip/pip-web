// The Chip Shop — where the Roll buys style, and only ever style. The rule
// that governs everything here (docs/shop.md): the shop sells STYLE AND STORY,
// NEVER EDGE. No odds, no information, no insurance, no re-buys — and award
// chips are never for sale. Spending trades progression for taste; that trade
// is the point.

import type { AwardDef } from '@/lib/awards'
import { AVATAR_RINGS, DEALER_BUTTONS, SOUND_PACKS, type Cosmetic } from './cosmetics'
import {
  MEMBER_BACKS,
  MEMBER_SHOP_BACKS,
  SHOP_BACKS,
  STREAK_BACKS,
  type CardBackDesign,
} from './cardBacks'
import { BACKDROPS, backdropOwnedId } from './backdrops'
import { FLAIRS } from './flairs'
import { membershipFor } from './membership'
import { KITCHEN_TABLE, SIDE_TABLES, THE_INVITATIONAL, VENUES } from './venues'

export type ShopItemKind =
  | 'back'
  | 'face'
  | 'finish'
  | 'souvenir'
  | 'ring'
  | 'button'
  | 'sound'
  | 'backdrop'
  | 'flair'
  /** A set of the others at one price (config/themes). Never in `SHOP_ITEMS`: its price moves. */
  | 'theme'

export interface ShopItem {
  id: string
  kind: ShopItemKind
  name: string
  /** One dry line under the name. */
  blurb: string
  /**
   * Chips. **Zero is a real price here**, and it was not before: the shelves
   * now carry free stock — the Hairline ring, the Hush pack, the Big Index
   * deck, the Baize finish — so that the new categories are not four more
   * things a free player can only look at. A zero-priced row shows "Use", never
   * a disabled Buy.
   */
  price: number
  /** Winning this venue unlocks the right to buy (souvenirs, hybrid backs). */
  requiresVenueWin?: string
  /**
   * The member shelf. With a `price`, the membership opens the right to buy and
   * chips still buy it; without one, it simply comes with the membership. See
   * the table on `Cosmetic` in config/cosmetics.ts — that is the whole economy.
   */
  membersOnly?: boolean
  /** Earned on this day of a streak by the daily reward, never bought (lib/dailyReward). */
  streakDay?: number
  /**
   * Given by something that came and went (`'chipmas'`, lib/chipmas), and held
   * in `owned` since. Never on a shelf: `listed` is what leaves it off.
   */
  gift?: string
  /** Display accent (finishes, souvenirs). */
  swatch?: string
  /** Souvenirs render as chips (AwardChip) — the motif stamped in the centre. */
  glyph?: string
}

// --- deck faces ----------------------------------------------------------------

// Cheapest first. The ones that print on another paper are in config/deckFaces.
export const DECK_FACES: readonly ShopItem[] = [
  {
    // **Free, and it has to be.** A bigger rank is the change somebody makes
    // because they cannot comfortably read the small one, and a readability
    // option behind a price is a toll on the players least able to skip it.
    // The same argument the Hush sound pack makes (config/cosmetics.ts), and
    // the reason neither of them is ever given a price "later".
    id: 'face-bigindex',
    kind: 'face',
    name: 'Big Index Deck',
    blurb: 'A larger rank in the corner. Free, and always will be.',
    price: 0,
  },
  {
    id: 'face-paperback',
    kind: 'face',
    name: 'Paperback Deck',
    blurb: 'Read twice. The spine has gone.',
    price: 1_000,
  },
  {
    id: 'face-sugarpaper',
    kind: 'face',
    name: 'Sugar Paper Deck',
    blurb: 'A colour for every suit. Cut out by hand, probably.',
    price: 2_000,
  },
  {
    id: 'face-contrast',
    kind: 'face',
    name: 'High-Contrast Deck',
    blurb: 'Ink like it means it.',
    price: 3_000,
  },
  {
    id: 'face-typewriter',
    kind: 'face',
    name: 'Typewriter Deck',
    blurb: 'Typed with two fingers. No delete key.',
    price: 4_000,
  },
  {
    id: 'face-fourcolor',
    kind: 'face',
    name: 'Four-Colour Deck',
    blurb: 'Diamonds blue, clubs green. Misread nothing.',
    price: 5_000,
  },
  {
    id: 'face-blush',
    kind: 'face',
    name: 'Blush Deck',
    blurb: 'Pink all the way through. Still bluffs.',
    price: 6_500,
  },
  {
    id: 'face-ledger',
    kind: 'face',
    name: 'Ledger Deck',
    blurb: 'Every card accounted for, twice.',
    price: 8_000,
  },
  {
    id: 'face-night',
    kind: 'face',
    name: 'Night Deck',
    blurb: 'Dark cards, for late ones.',
    price: 10_000,
  },
  {
    id: 'face-confetti',
    kind: 'face',
    name: 'Confetti Deck',
    blurb: 'Somebody won. It was a while ago.',
    price: 12_000,
  },
  {
    id: 'face-blueprint',
    kind: 'face',
    name: 'Blueprint Deck',
    blurb: 'Measured twice, dealt once.',
    price: 16_000,
  },
  {
    id: 'face-poster',
    kind: 'face',
    name: 'Poster Deck',
    blurb: 'The suit, at a size you cannot argue with.',
    price: 25_000,
  },
  {
    id: 'face-blacktie',
    kind: 'face',
    name: 'Black Tie Deck',
    blurb: 'Overdressed. Everybody else is underdressed.',
    price: 30_000,
  },
  {
    id: 'face-sunset',
    kind: 'face',
    name: 'Sunset Deck',
    blurb: 'Nine in the evening, on every card.',
    price: 40_000,
  },
  {
    // The gold is the card's edge and its stock. The rank and suit are the
    // plain deck's, in the plain deck's ink (rule 1).
    id: 'face-gilded',
    kind: 'face',
    name: 'Gilded Deck',
    blurb: 'Fifty-two cards, edged in gold. The threes too.',
    price: 50_000_000,
  },
  {
    id: 'face-minimal',
    kind: 'face',
    name: 'Minimal Deck',
    blurb: 'Light type, small suit, nothing shouting. Comes with the membership.',
    price: 0,
    membersOnly: true,
  },
] as const

// --- table finishes --------------------------------------------------------------

export interface TableFinish extends ShopItem {
  /**
   * The colour that glows behind the app's screens (`FeltBackdrop`), and the
   * cloth too, laid a third darker, unless `cloth` says otherwise. Text sits
   * straight on that glow, so a swatch is never a pale colour.
   */
  swatch: string
  /** A bright finish's cloth, drawn as the colour it is rather than taken down. */
  cloth?: string
  /** A CSS background for the table's rail, where it is not the house's dark one. */
  rail?: string
}

/**
 * Cheapest first, so the bright ones (those with a `cloth`) sit among the dark
 * ones. Will, 2027-01-02: the shelf was "very dark and old man like".
 */
export const TABLE_FINISHES: readonly TableFinish[] = [
  {
    // The one everybody pictures when you say "card table", given away so that
    // the plain felt is a choice rather than the only thing a free player has.
    id: 'finish-baize',
    kind: 'finish',
    name: 'Baize',
    blurb: 'The green you were already imagining. Free.',
    price: 0,
    swatch: '#2F6B4F',
  },
  {
    id: 'finish-mint',
    kind: 'finish',
    name: 'Mint',
    blurb: 'Fresh. Will not help your breath.',
    price: 500,
    swatch: '#467F66',
    cloth: '#A6D9BF',
  },
  {
    id: 'finish-clay',
    kind: 'finish',
    name: 'Clay',
    blurb: 'Warm, plain, and the cheapest way to change the room.',
    price: 1_000,
    swatch: '#8A5A46',
  },
  {
    id: 'finish-slate',
    kind: 'finish',
    name: 'Slate',
    blurb: 'Cool, grey, all business.',
    price: 2_500,
    swatch: '#5C6672',
  },
  {
    id: 'finish-blush',
    kind: 'finish',
    name: 'Blush',
    blurb: 'The table has gone pink. You do not have to.',
    price: 3_000,
    swatch: '#A36176',
    cloth: '#F0B9C4',
  },
  {
    id: 'finish-lagoon',
    kind: 'finish',
    name: 'Lagoon',
    blurb: 'Deep water, seen from the side.',
    price: 4_000,
    swatch: '#2E6F74',
  },
  {
    id: 'finish-plum',
    kind: 'finish',
    name: 'Plum',
    blurb: 'Darker than it sounds, and better for it.',
    price: 5_000,
    swatch: '#5A3C63',
  },
  {
    id: 'finish-sky',
    kind: 'finish',
    name: 'Sky',
    blurb: 'Clear all day. No comment on the river.',
    price: 6_000,
    swatch: '#48799E',
    cloth: '#A3CDEB',
  },
  {
    id: 'finish-walnut',
    kind: 'finish',
    name: 'Walnut',
    blurb: 'The warm one. Someone’s study, somewhere.',
    price: 7_500,
    swatch: '#6B4A36',
  },
  {
    id: 'finish-lilac',
    kind: 'finish',
    name: 'Lilac',
    blurb: 'Smells of nothing. It is a table.',
    price: 8_000,
    swatch: '#7A66A8',
    cloth: '#C9B6EC',
  },
  {
    id: 'finish-dune',
    kind: 'finish',
    name: 'Dune',
    blurb: 'Sand at dusk. Hard to spill a drink on.',
    price: 10_000,
    swatch: '#9A8562',
  },
  {
    id: 'finish-navy',
    kind: 'finish',
    name: 'Navy',
    blurb: 'Pressed, buttoned, and a little too serious.',
    price: 12_000,
    swatch: '#263A5E',
  },
  {
    id: 'finish-butter',
    kind: 'finish',
    name: 'Butter',
    blurb: 'Soft, yellow, and best kept off the cards.',
    price: 14_000,
    swatch: '#857339',
    cloth: '#F3DD96',
  },
  {
    id: 'finish-midnight',
    kind: 'finish',
    name: 'Midnight',
    blurb: 'For all-nighters that stay classy.',
    price: 15_000,
    swatch: '#232936',
  },
  {
    id: 'finish-peach',
    kind: 'finish',
    name: 'Peach',
    blurb: 'Ripe. Handle the chips gently.',
    price: 18_000,
    swatch: '#A16645',
    cloth: '#F7BE9A',
  },
  {
    id: 'finish-rosewood',
    kind: 'finish',
    name: 'Rosewood',
    blurb: 'A red that has been polished for years.',
    price: 20_000,
    swatch: '#7A4250',
  },
  {
    id: 'finish-forest',
    kind: 'finish',
    name: 'Forest',
    blurb: 'A card room in the trees.',
    price: 25_000,
    swatch: '#33584A',
  },
  {
    id: 'finish-pool',
    kind: 'finish',
    name: 'Pool',
    blurb: 'The swimming kind. Wrong game otherwise.',
    price: 30_000,
    swatch: '#25787C',
    cloth: '#45C4C6',
  },
  {
    id: 'finish-tangerine',
    kind: 'finish',
    name: 'Tangerine',
    blurb: 'You will not lose this one in the dark.',
    price: 35_000,
    swatch: '#A85A24',
    cloth: '#F59A55',
  },
  {
    id: 'finish-bubblegum',
    kind: 'finish',
    name: 'Bubblegum',
    blurb: 'Loud and pink. It plays the same.',
    price: 40_000,
    swatch: '#A34873',
    cloth: '#F087B5',
  },
  {
    id: 'finish-oxblood',
    kind: 'finish',
    name: 'Oxblood',
    blurb: 'Old leather, older money.',
    price: 50_000,
    swatch: '#5E3138',
  },
  {
    id: 'finish-gold',
    kind: 'finish',
    name: 'The Gold Table',
    blurb: 'A solid gold rail. It took the wall down to get it in.',
    price: 100_000_000,
    swatch: '#7A5A16',
    rail: 'linear-gradient(115deg, #8F6715 0%, #E9C25A 16%, #FFF3C4 27%, #D4A437 38%, #8A6414 54%, #EBC765 70%, #FFF1B8 79%, #B98A24 90%, #8F6715 100%)',
  },
  {
    id: 'finish-embers',
    kind: 'finish',
    name: 'Embers',
    blurb: 'Sixty days in a row. The table has started to glow.',
    price: 0,
    streakDay: 60,
    swatch: '#7A3322',
  },
  {
    id: 'finish-smoke',
    kind: 'finish',
    name: 'Smoke',
    blurb: 'Grey with something violet in it. Comes with the membership.',
    price: 0,
    membersOnly: true,
    swatch: '#5A5566',
  },
  {
    id: 'finish-marble',
    kind: 'finish',
    name: 'Marble',
    blurb: 'Cold, pale and wildly impractical to play cards on.',
    price: 120_000,
    membersOnly: true,
    swatch: '#8E9AA6',
  },
] as const

export function tableFinishById(id: string | null): TableFinish | undefined {
  return TABLE_FINISHES.find((f) => f.id === id)
}

/** A bright cloth or rail: light text drawn over it needs a dark ground of its own. */
export function isBrightFinish(finish: TableFinish | undefined): boolean {
  return finish?.cloth !== undefined || finish?.rail !== undefined
}

// --- souvenirs --------------------------------------------------------------------
// Win a venue and its souvenir appears in the shop; chips buy it; it sits on
// the shelf in your profile. Earned unlocks the item, bought completes it.
// Every table has one — including the side tables and the Kitchen Table
// (winning the freeroll deserves a memento more than most wins do).

const SOUVENIR_NAMES: Record<string, { name: string; blurb: string; glyph: string }> = {
  garage: { name: 'The Spare Key', blurb: 'Gus says you’ve earned a copy.', glyph: 'KEY' },
  pub: { name: 'A Beermat', blurb: 'Slightly damp. Deeply sentimental.', glyph: 'ALE' },
  poolhall: {
    name: 'The Cue Ball',
    blurb: 'Sofia never missed with it. You did once.',
    glyph: '○',
  },
  cardroom: { name: 'A Dealer Button', blurb: 'Position, to go.', glyph: 'D' },
  casino: { name: 'A Casino Die', blurb: 'Rolled once, framed forever.', glyph: '⚄' },
  riverboat: { name: 'The Brass Bell', blurb: 'Rings like the river provides.', glyph: '☸' },
  penthouse: { name: 'A Skyline Postcard', blurb: 'Wish you were still up here.', glyph: '✉' },
  montecarlo: { name: 'A Marble Chip', blurb: 'Cool to the touch, comme il faut.', glyph: '●' },
  vegas: { name: 'A Marquee Bulb', blurb: 'Still warm from the sign.', glyph: '✶' },
  mainevent: { name: 'The Bracelet', blurb: 'The one Kenji doesn’t have.', glyph: '◎' },
  invitational: {
    name: 'The Invitation',
    blurb: 'Heavy card, gold edge, no address.',
    glyph: '✉',
  },
  redeye: { name: 'A Boarding Pass', blurb: 'Window seat. No sleep.', glyph: '✈' },
  study: { name: 'The Bookmark', blurb: 'Page three hundred. Patience.', glyph: '§' },
  duel: { name: 'A Thrown Glove', blurb: 'Picked up, kept.', glyph: '⚔' },
  docks: { name: 'A Cargo Hook', blurb: 'Jun’s spare. Don’t ask.', glyph: '⚓' },
  allnighter: {
    name: 'An Empty Thermos',
    blurb: 'Astrid wants it back. She won’t get it.',
    glyph: '3AM',
  },
  chopshop: { name: 'A Kitchen Timer', blurb: 'Elaine’s. It still dings.', glyph: '✂' },
  vault: { name: 'The Cracked Lock', blurb: 'Sable almost smiled.', glyph: '×2' },
  kitchen: { name: 'A Tea Towel', blurb: 'Uncle Ray insisted.', glyph: 'TEA' },
}

const venueSouvenir = (venue: { id: string; buyIn: number; accent: string }): ShopItem => ({
  id: `souvenir-${venue.id}`,
  kind: 'souvenir' as const,
  name: SOUVENIR_NAMES[venue.id]?.name ?? venue.id,
  blurb: SOUVENIR_NAMES[venue.id]?.blurb ?? '',
  // Half the buy-in, floored so the freeroll's tea towel still costs something.
  price: Math.max(25, Math.round(venue.buyIn / 2)),
  requiresVenueWin: venue.id,
  swatch: venue.accent,
  glyph: SOUVENIR_NAMES[venue.id]?.glyph ?? '·',
})

export const SOUVENIRS: readonly ShopItem[] = [
  ...[...VENUES, THE_INVITATIONAL, ...SIDE_TABLES, KITCHEN_TABLE].map(venueSouvenir),
  // The one absurdity on the souvenir shelf — no win required, just means.
  {
    id: 'souvenir-goldenpip',
    kind: 'souvenir',
    name: 'The Golden Pip',
    blurb: 'It’s a pip. It’s gold. It does nothing at all.',
    price: 5_000_000,
    swatch: '#CDAA3D',
    glyph: '♦',
  },
  // The streak's last milestone: a hundred days, earned, never sold.
  {
    id: 'souvenir-hundred',
    kind: 'souvenir',
    name: 'The Hundred',
    blurb: 'A hundred days in a row at the table.',
    price: 0,
    streakDay: 100,
    swatch: '#E2683C',
    glyph: '100',
  },
  {
    id: 'souvenir-year',
    kind: 'souvenir',
    name: 'The Year',
    blurb: 'Three hundred and sixty-five days in a row. Every one of them.',
    price: 0,
    streakDay: 365,
    swatch: '#F0B44C',
    glyph: '365',
  },
]

// --- backgrounds ----------------------------------------------------------------
// Paintings to put behind a profile (config/backdrops). The game's own are
// free and are not shop items; the priced places are, and are held in `owned`
// as `backdrop-<id>` once bought. Streak ones are earned (lib/dailyReward).

export const SHOP_BACKDROPS: readonly ShopItem[] = BACKDROPS.filter(
  (b) => b.price !== undefined || b.streakDay !== undefined,
).map((b) => ({
  id: backdropOwnedId(b.id),
  kind: 'backdrop' as const,
  name: b.name,
  blurb: b.blurb ?? '',
  price: b.price ?? 0,
  streakDay: b.streakDay,
}))

/**
 * Souvenirs wear the award-chip template (docs/awards.md's "one chip, many
 * faces") — bought chips on the same shelf as the earned ones, visually
 * distinct only by their venue accents and motifs.
 */
export function souvenirAward(item: ShopItem): AwardDef {
  const venue = item.requiresVenueWin
    ? [...VENUES, THE_INVITATIONAL, ...SIDE_TABLES, KITCHEN_TABLE].find(
        (v) => v.id === item.requiresVenueWin,
      )
    : undefined
  return {
    id: item.id,
    kind: 'moment',
    name: item.name,
    how: item.streakDay
      ? `Keep a ${item.streakDay}-day streak`
      : venue
        ? `Win ${venue.name}, then buy it at the Chip Shop`
        : 'Sold at the Chip Shop. No win required — just means',
    color: item.swatch ?? '#CDAA3D',
    glyph: item.glyph ?? '·',
  }
}

// --- shop backs (from the card-back set) --------------------------------------------

const BACK_BLURBS: Record<string, string> = {
  // The four that come with the membership. They are not *sold*, but they are
  // listed: every other category shows its included item on the members' shelf
  // reading "With the membership", and four card backs missing from that shelf
  // made the membership look smaller than it is (Will, 2026-09-22).
  'back-lockin': 'The door is shut and nobody is going home.',
  'back-backroom': 'Quieter than the room you came from.',
  'back-rematch': 'One more, then bed. Allegedly.',
  'back-lastorders': 'The bell went twenty minutes ago.',
  'back-oyster': 'Pale grey, faintly iridescent.',
  'back-cask': 'Stored somewhere dark for a long time.',
  'back-eclipse': 'Rings round a hole. The expensive one.',
  ocean: 'The deep end, gently.',
  rose: 'A soft touch at the table.',
  slate: 'Cool, grey, all business.',
  lilac: 'Quiet, and in no hurry.',
  midnight: 'Lights low, focus high.',
  'back-penny': 'Everyone’s first splurge.',
  'back-terracotta': 'Baked, and still warm.',
  'back-lagoon': 'Rings on still water.',
  'back-plum': 'Ripe. Possibly overripe.',
  'back-mustard': 'Loud, on purpose.',
  'back-frost': 'Cold hands, clear head.',
  'back-indigo': 'The colour of a long night going well.',
  'back-coral': 'Bright enough to be seen across the room.',
  'back-powder': 'Soft as a fold.',
  'back-noir': 'Black on black. Says nothing, loudly.',
  'back-racing': 'Goes faster. (It doesn’t.)',
  'back-gingham': 'A picnic, with betting.',
  'back-deckchair': 'Folds easily. Try not to.',
  'back-daisies': 'She loves me. She calls me.',
  'back-terrazzo': 'A very good floor, on a card.',
  'back-scallops': 'Like a roof, or a fish.',
  'back-zigzag': 'Takes the long way across.',
  'back-lemons': 'Sour, if the river is.',
  'back-wobble': 'The printer was fine. This is on purpose.',
  'back-arches': 'No gold at the end. We checked.',
  'back-nightsky': 'Clear, with a chance of one more hand.',
  'back-sunset': 'The same one every evening.',
  'back-koi': 'Two fish. Neither of them is you.',
  'back-argyle': 'A jumper somebody’s grandfather won in.',
  'back-tartan': 'No clan in particular. Do not ask.',
  'back-deco': 'Built in 1929. Terrible timing.',
  'back-crest': 'The family motto is “check”.',
  'back-goldleaf': 'Won on the river, gilded on land.',
  'back-kindling': 'Fourteen days running. Catches if you breathe on it.',
  'back-phoenix': 'Two hundred days. It keeps coming back, like you.',
  'back-millionaire': 'Costs a million. Does nothing else.',
  'back-bullion': 'Not gold-coloured. Gold.',
}

const backItem = (design: CardBackDesign): ShopItem => ({
  id: design.id,
  kind: 'back',
  name: design.name,
  blurb: BACK_BLURBS[design.id] ?? '',
  price: design.unlock?.price ?? 0,
  requiresVenueWin: design.unlock?.venueWin,
  membersOnly: design.unlock?.membersOnly,
  streakDay: design.unlock?.streakDay,
  swatch: design.color,
})

// --- rings, buttons and packs ------------------------------------------------
//
// The three categories added on 2026-09-21 live in config/cosmetics.ts as their
// own registries and become shop rows here. The registry is the source of truth
// and this is a projection of it: a ring's price is written once, next to the
// ring, and the shop reads it. The alternative — a second list of the same
// items with their own prices — is the failure docs/membership.md already
// names about the price living in four files.

const cosmeticItem =
  (kind: ShopItemKind) =>
  (item: Cosmetic): ShopItem => ({
    id: item.id,
    kind,
    name: item.name,
    blurb: item.blurb,
    price: item.price,
    membersOnly: item.membersOnly,
    streakDay: item.streakDay,
    gift: item.gift,
  })

export const SHOP_ITEMS: readonly ShopItem[] = [
  ...SHOP_BACKS.map(backItem),
  // Included first, then the ones with a price: the members' shelf reads
  // "here is what comes with it" before "here is what it lets you buy", which
  // is the order somebody weighing the membership wants them in.
  ...MEMBER_BACKS.map(backItem),
  ...MEMBER_SHOP_BACKS.map(backItem),
  ...STREAK_BACKS.map(backItem),
  ...DECK_FACES,
  ...TABLE_FINISHES,
  ...AVATAR_RINGS.map(cosmeticItem('ring')),
  ...DEALER_BUTTONS.map(cosmeticItem('button')),
  ...SOUND_PACKS.map(cosmeticItem('sound')),
  ...FLAIRS.map(cosmeticItem('flair')),
  ...SOUVENIRS,
  ...SHOP_BACKDROPS,
]

/**
 * What comes with the membership rather than being bought with it: priceless
 * and members-only. When a membership lapses these come off (`takeOffIncluded`
 * in store/profile); anything bought with chips stays, as `cosmeticUnlocked`
 * says.
 */
export const INCLUDED_ITEM_IDS: ReadonlySet<string> = new Set(
  SHOP_ITEMS.filter((item) => item.price === 0 && item.membersOnly === true).map((item) => item.id),
)

// --- where an item stands ------------------------------------------------------

/**
 * Where one shop item stands for this player, as the one thing the shop says
 * about it. The refusals come in the order `lib/sitDown` refuses in: the
 * membership, then the win, then the money, so the first true thing is the one
 * shown.
 */
export type ShopStatus = 'usable' | 'buy' | 'short' | 'members' | 'win' | 'streak'

export interface ShopContext {
  owned: ReadonlySet<string>
  member: boolean
  wonVenues: ReadonlySet<string>
  roll: number
}

export function shopStatus(item: ShopItem, ctx: ShopContext): ShopStatus {
  // Streak items are earned by the daily reward and nothing else opens them.
  if (item.streakDay !== undefined) return ctx.owned.has(item.id) ? 'usable' : 'streak'
  // A gift is yours or it is not shown (`listed`), so the second answer is
  // only for a caller that forgot to ask: locked, and not for sale.
  if (item.gift !== undefined) return ctx.owned.has(item.id) ? 'usable' : 'streak'
  // Free things are not bought, and a free thing is never in `owned`.
  const free = item.price === 0 && !item.membersOnly
  const included = item.price === 0 && item.membersOnly === true
  if (free || ctx.owned.has(item.id) || (included && ctx.member)) return 'usable'
  if (item.membersOnly && !ctx.member) return 'members'
  if (item.requiresVenueWin && !ctx.wonVenues.has(item.requiresVenueWin)) return 'win'
  return ctx.roll >= item.price ? 'buy' : 'short'
}

/**
 * Does this item belong in a list this player is shown? Everything does except
 * a gift they were not given: that was only ever handed out, and a locked tile
 * for something that can no longer be had is a taunt.
 */
export function listed(item: { id: string; gift?: string }, owned: ReadonlySet<string>): boolean {
  return item.gift === undefined || owned.has(item.id)
}

// --- the locked tap ------------------------------------------------------------
//
// "The members' shelf" on `/membership` covers sixteen things in six kinds, so
// a tap on one padlocked row names which, the same as a drill or a lesson
// (`membershipFor` in config/membership.ts), and says which of the two deals it
// is: it comes with the membership, or the membership lets you buy it with
// chips.

const SHOP_NOUNS: Record<ShopItemKind, string | null> = {
  back: 'card back',
  // "Minimal Deck" says what it is already.
  face: null,
  finish: 'table finish',
  souvenir: null,
  ring: 'ring',
  button: 'dealer button',
  sound: 'sound pack',
  backdrop: 'profile background',
  flair: 'flair',
  theme: 'theme',
}

/** What kind of thing an item is, for a line that names it outside its shelf. */
export const SHOP_KIND_LABELS: Record<ShopItemKind, string> = {
  back: 'Card back',
  face: 'Deck',
  finish: 'Table finish',
  souvenir: 'Souvenir',
  ring: 'Avatar ring',
  button: 'Dealer button',
  sound: 'Sound pack',
  backdrop: 'Profile background',
  flair: 'Flair',
  theme: 'Theme',
}

export function membershipForShopItem(id: string): string {
  return `${membershipFor('cosmetics')}&item=${encodeURIComponent(id)}`
}

/**
 * The members' shelf item a `/membership?for=cosmetics&item=<id>` names, or
 * null for anything else: an item anybody can buy, another feature, or a typed
 * URL.
 */
export function tappedShopItem(search: string): ShopItem | null {
  const params = new URLSearchParams(search)
  if (params.get('for') !== 'cosmetics') return null
  const item = SHOP_ITEMS.find((entry) => entry.id === params.get('item'))
  return item?.membersOnly ? item : null
}

/**
 * What the page says about a tapped item, after its name. Some blurbs end
 * "Comes with the membership." for the shop's own row; here that would be said
 * twice, so the deal is said once, at the end.
 */
export function tappedShopLine(item: ShopItem, money: (chips: number) => string): string {
  const noun = SHOP_NOUNS[item.kind]
  const blurb = item.blurb.replace(/\s*Comes with the membership\.$/, '')
  const deal =
    item.price > 0
      ? `The membership lets you buy it for ${money(item.price)} chips you won, and it stays yours, membership or not.`
      : 'It comes with the membership.'
  return `${noun ? `, a ${noun}` : ''}. ${blurb} ${deal}`
}
