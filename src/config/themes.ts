// Themes — a whole look for one price (Will, 2027-01-02: picking every piece
// "could be slow, but for one price you get a theme"). Each is a handful of
// things the shop already sells, chosen to go together.
//
// **A theme is not a thing you own.** Buying one puts its pieces in `owned`,
// the same as buying them one at a time, and you have a theme when you have all
// of its pieces. So nothing new is persisted, and a piece is yours to wear with
// anything else.
//
// **The price is a quarter off the pieces you do not have yet.** What you own
// comes off first, so nobody pays twice for a card back. Chips only, like every
// price in this shop (docs/shop.md rule 3), and only open stock: nothing in a
// theme needs the membership, a win or a streak (tests/themes.test.ts).

import { SHOP_ITEMS, type ShopItem } from './shop'

export interface Theme {
  id: string
  name: string
  blurb: string
  /** Shop item ids: one of a kind at most, always a back, a deck and a table. */
  pieces: readonly string[]
}

export const THEMES: readonly Theme[] = [
  {
    id: 'theme-picnic',
    name: 'Picnic',
    blurb: 'Bring a blanket. Somebody else has the cards.',
    pieces: ['back-gingham', 'face-paperback', 'finish-mint', 'button-bone', 'flair-cherries'],
  },
  {
    id: 'theme-seaside',
    name: 'Seaside',
    blurb: 'Sun, sea, and sand in the chips.',
    pieces: ['back-deckchair', 'face-sugarpaper', 'finish-sky', 'ring-enamel', 'flair-fish'],
  },
  {
    id: 'theme-sweetshop',
    name: 'Sweet Shop',
    blurb: 'A quarter of everything, please.',
    pieces: ['back-wobble', 'face-blush', 'finish-blush', 'button-bone', 'flair-cherries'],
  },
  {
    id: 'theme-study',
    name: 'The Study',
    blurb: 'The old one. Smells of books and being right.',
    pieces: [
      'back-penny',
      'face-paperback',
      'finish-walnut',
      'ring-brass',
      'button-oak',
      'flair-spade',
    ],
  },
  {
    id: 'theme-countinghouse',
    name: 'Counting House',
    blurb: 'Green lamps, sharp pencils, no small talk.',
    pieces: [
      'back-racing',
      'face-ledger',
      'finish-baize',
      'ring-brass',
      'button-bone',
      'flair-chips',
    ],
  },
  {
    id: 'theme-clubhouse',
    name: 'The Clubhouse',
    blurb: 'Jacket required. Winning is not mentioned.',
    pieces: [
      'back-argyle',
      'face-paperback',
      'finish-forest',
      'ring-rope',
      'button-bone',
      'flair-horseshoe',
    ],
  },
  {
    id: 'theme-lemonade',
    name: 'Lemonade',
    blurb: 'Homemade. Ask about the recipe and they go quiet.',
    pieces: ['back-lemons', 'face-poster', 'finish-butter', 'button-bone', 'flair-bee'],
  },
  {
    id: 'theme-nightshift',
    name: 'Night Shift',
    blurb: 'Everybody else went home.',
    pieces: ['back-nightsky', 'face-night', 'finish-midnight', 'button-perspex', 'flair-ghost'],
  },
  {
    id: 'theme-seventies',
    name: 'The Seventies',
    blurb: 'Found in a loft. Still works.',
    pieces: ['back-arches', 'face-typewriter', 'finish-tangerine', 'button-lacquer', 'flair-bolt'],
  },
  {
    id: 'theme-drawingboard',
    name: 'Drawing Board',
    blurb: 'Back to it, then.',
    pieces: ['back-indigo', 'face-blueprint', 'finish-navy', 'button-perspex', 'flair-rocket'],
  },
  {
    id: 'theme-lodge',
    name: 'The Lodge',
    blurb: 'A fire, a dog, and a very old deck.',
    pieces: [
      'back-tartan',
      'face-contrast',
      'finish-walnut',
      'ring-rope',
      'button-oak',
      'flair-fox',
    ],
  },
  {
    id: 'theme-pond',
    name: 'The Pond',
    blurb: 'Very still. Something is moving, though.',
    pieces: ['back-koi', 'face-paperback', 'finish-lagoon', 'ring-ivory', 'flair-frog'],
  },
  {
    id: 'theme-goldenhour',
    name: 'Golden Hour',
    blurb: 'It is twenty minutes, really.',
    pieces: ['back-sunset', 'face-sunset', 'finish-peach', 'ring-brass', 'flair-star'],
  },
  {
    id: 'theme-blacktie',
    name: 'Black Tie',
    blurb: 'The bow tie is real. It took twenty minutes.',
    pieces: [
      'back-deco',
      'face-blacktie',
      'finish-midnight',
      'ring-brass',
      'button-lacquer',
      'flair-gem',
    ],
  },
  {
    id: 'theme-oldmoney',
    name: 'Old Money',
    blurb: 'Never discussed. Framed in the hall, though.',
    pieces: [
      'back-crest',
      'face-paperback',
      'finish-oxblood',
      'ring-ivory',
      'button-oak',
      'flair-crown',
    ],
  },
  {
    id: 'theme-vault',
    name: 'The Vault',
    blurb: 'All of it, in gold. You could have bought a horse.',
    pieces: [
      'back-bullion',
      'face-gilded',
      'finish-gold',
      'ring-pave',
      'button-bullion',
      'flair-ingot',
    ],
  },
]

const itemById = new Map(SHOP_ITEMS.map((item) => [item.id, item]))

/** A theme's pieces, as shop items. */
export function themePieces(theme: Theme): ShopItem[] {
  return theme.pieces.flatMap((id) => itemById.get(id) ?? [])
}

/** What the pieces this player does not have would cost one at a time. */
export function piecesPrice(theme: Theme, owned: ReadonlySet<string>): number {
  return themePieces(theme)
    .filter((item) => !owned.has(item.id))
    .reduce((sum, item) => sum + item.price, 0)
}

/**
 * The theme's price today: a quarter off what is missing, rounded down to fifty
 * chips. Nought once every piece is yours.
 *
 * `owned` is what was bought, never a taster on loan (lib/loans): a borrowed
 * piece would come off the price and then go back.
 */
export function themePrice(theme: Theme, owned: ReadonlySet<string>): number {
  return Math.floor((piecesPrice(theme, owned) * 0.75) / 50) * 50
}

/** A theme as a row in the shop, at today's price. */
export function themeItem(theme: Theme, owned: ReadonlySet<string>): ShopItem {
  return {
    id: theme.id,
    kind: 'theme',
    name: theme.name,
    blurb: theme.blurb,
    price: themePrice(theme, owned),
  }
}

export function themeById(id: string | null | undefined): Theme | undefined {
  return THEMES.find((theme) => theme.id === id)
}
