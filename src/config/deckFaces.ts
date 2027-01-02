// How a deck's faces are printed: the stock, the ink, the lettering. Only the
// decks that change those are here. The plain deck and the ones that are a
// weight or a size (Big Index, High-Contrast, Four-Colour, Minimal, Gilded) are
// drawn in components/PlayingCard from theme tokens.
//
// **A deck may not cost you information** (docs/shop.md rule 1). Every face
// draws its rank and its suit, in an ink that reads on its own stock, and a red
// suit never passes for a black one: `tests/deckFaces.test.ts` measures both.
//
// Fixed colours rather than tokens, as a card back's are: the picture is the item.

import type { Suit } from '@/lib/poker/cards'

export interface DeckLook {
  ink: Record<Suit, string>
  /** The paper, as its flat colours: one, or the stops of a gradient down the card. */
  stock: Record<Suit, readonly string[]>
  /** Printed on the paper, under the ink: CSS background layers. Kept faint, or off the index. */
  print?: string
  /** The card's edge, as an inset box-shadow. */
  edge?: string
  font?: string
  /** A second, huge suit behind the index, at this opacity: a wide rank runs over it. */
  poster?: number
}

const SERIF = 'Georgia, "Times New Roman", serif'
const MONO = 'ui-monospace, "Courier New", monospace'

const twoInk = (red: string, black: string): Record<Suit, string> => ({
  h: red,
  d: red,
  s: black,
  c: black,
})
const paper = (...stops: string[]): Record<Suit, readonly string[]> => ({
  h: stops,
  d: stops,
  s: stops,
  c: stops,
})
/** A speck of confetti at a point on the card. */
const speck = (x: number, y: number, r: number, colour: string) =>
  `radial-gradient(circle at ${x}% ${y}%, ${colour} ${r}%, transparent ${r + 0.6}%)`

export const DECK_LOOKS: Readonly<Record<string, DeckLook>> = {
  'face-paperback': {
    ink: twoInk('#A8321F', '#33261A'),
    stock: paper('#F6EBD3'),
    edge: 'inset 0 0 0 1px rgba(120,86,40,0.28)',
    font: SERIF,
  },
  'face-sugarpaper': {
    ink: { h: '#B3224F', s: '#2E2340', d: '#155E9A', c: '#1B6B3E' },
    stock: { h: ['#FFDCE4'], s: ['#E2DBFA'], d: ['#D3EBFB'], c: ['#D5F2DE'] },
  },
  'face-typewriter': {
    ink: twoInk('#BE2F26', '#2A2A2E'),
    stock: paper('#F4F3EF'),
    print:
      'repeating-linear-gradient(to bottom, transparent 0 11.5%, rgba(70,110,160,0.16) 11.5% 12.5%)',
    font: MONO,
  },
  'face-blush': {
    ink: twoInk('#B0103E', '#4A1F3D'),
    stock: paper('#FFC9D6'),
  },
  'face-ledger': {
    ink: twoInk('#A3271F', '#1F3328'),
    stock: paper('#E3EBD6'),
    // Feint rules, and a red margin down the right where the index never goes.
    print:
      'linear-gradient(to right, transparent 78%, rgba(163,39,31,0.45) 78% 79.5%, transparent 79.5% 82%, rgba(163,39,31,0.45) 82% 83.5%, transparent 83.5%), repeating-linear-gradient(to bottom, transparent 0 9%, rgba(40,110,80,0.22) 9% 10%)',
    font: SERIF,
  },
  'face-night': {
    ink: twoInk('#FF8A7D', '#F4EFE1'),
    stock: paper('#1C1F2B'),
    edge: 'inset 0 0 0 1px rgba(244,239,225,0.32)',
  },
  'face-confetti': {
    ink: twoInk('#C22A3A', '#24242C'),
    stock: paper('#FFFFFF'),
    // Down the right and through the middle: the index has the left to itself.
    print: [
      speck(86, 10, 4, '#F0574E'),
      speck(70, 22, 3, '#3D8FD1'),
      speck(92, 34, 3.4, '#F2B933'),
      speck(74, 46, 4, '#4FB477'),
      speck(90, 60, 3, '#A77BD6'),
      speck(66, 66, 3, '#F2B933'),
      speck(82, 78, 4, '#3D8FD1'),
      speck(64, 90, 3.4, '#F0574E'),
      speck(93, 92, 3, '#4FB477'),
    ].join(', '),
  },
  'face-blueprint': {
    ink: twoInk('#FFC2B5', '#FFFFFF'),
    stock: paper('#1F4E8C'),
    print:
      'repeating-linear-gradient(to right, rgba(255,255,255,0.13) 0 1px, transparent 1px 16.66%), repeating-linear-gradient(to bottom, rgba(255,255,255,0.13) 0 1px, transparent 1px 11.9%)',
    edge: 'inset 0 0 0 1.5px rgba(255,255,255,0.55)',
    font: MONO,
  },
  'face-poster': {
    ink: twoInk('#A81C14', '#1D2A4D'),
    stock: paper('#FFE9A8'),
    poster: 0.16,
  },
  'face-blacktie': {
    ink: twoInk('#FF6B5E', '#F0D58C'),
    stock: paper('#121216'),
    edge: 'inset 0 0 0 1px rgba(232,200,119,0.75), inset 0 0 0 3px #121216, inset 0 0 0 3.5px rgba(232,200,119,0.4)',
    font: SERIF,
  },
  'face-sunset': {
    ink: twoInk('#9C0F3A', '#2E1A4A'),
    stock: paper('#FFE3A8', '#FFBFA0', '#F7AFCB'),
  },
}

/** A deck's paper for a suit, as a CSS background. */
export function stockOf(look: DeckLook, suit: Suit): React.CSSProperties {
  const stops = look.stock[suit]
  const wash = stops.length > 1 ? `linear-gradient(to bottom, ${stops.join(', ')})` : undefined
  return {
    backgroundColor: stops[0],
    backgroundImage: [look.print, wash].filter(Boolean).join(', ') || undefined,
  }
}
