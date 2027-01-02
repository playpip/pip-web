'use client'

import { motion } from 'framer-motion'
import type { Card, Suit } from '@/lib/poker/cards'
import { SUIT_GLYPH, isRed } from '@/lib/poker/cards'
import { DECK_LOOKS, stockOf } from '@/config/deckFaces'
import { useProfile } from '@/store/profile'
import { cn } from '@/lib/utils'

// The four-colour deck (a Chip Shop purchase): hearts red, spades black,
// diamonds blue, clubs green — the poker-room standard for misreading nothing.
const FOUR_COLOUR_INK: Record<Suit, string> = {
  h: 'text-suit-red',
  s: 'text-cardface-ink',
  d: 'text-suit-blue',
  c: 'text-suit-green',
}

/**
 * How a card in this deck is printed: its paper, its ink, and its lettering.
 * Shared with the small faces elsewhere (quick/Solitaire), so a deck is the
 * same deck wherever it is dealt.
 */
export function printOf(
  suit: Suit,
  deckFace: string,
): { stock?: React.CSSProperties; ink: string; lettering?: React.CSSProperties } {
  const look = DECK_LOOKS[deckFace]
  if (look) {
    return {
      stock: stockOf(look, suit),
      ink: '',
      lettering: { color: look.ink[suit], fontFamily: look.font },
    }
  }
  return {
    stock: deckFace === 'face-gilded' ? GILT_STOCK : undefined,
    ink: inkFor(suit, deckFace),
  }
}

function inkFor(suit: Suit, deckFace: string): string {
  if (deckFace === 'face-fourcolor') return FOUR_COLOUR_INK[suit]
  return isRed(suit) ? 'text-suit-red' : 'text-cardface-ink'
}

// Ten displays as "10" on the face; the engine keeps 'T' internally.
const rankLabel = (rank: string): string => (rank === 'T' ? '10' : rank)

// A card face has to stay proportional to the card, whatever the text size
// setting is doing (lib/textScale). The rule for every entry below: if the box
// is sized in rem the type is too, so the two grow together; if the box is
// sized in vw (the mobile table, where the card is a fraction of the screen)
// the type is capped in vw so it can never outgrow the card it is drawn on.
// The caps are the size the type already has on the narrowest phone we support,
// so nothing moves at 100%.
export const SIZES = {
  xs: {
    w: 'w-8',
    h: 'h-11',
    rank: 'text-[0.8125rem]',
    suit: 'text-[0.6875rem]',
    pad: 'p-0.5',
    r: 'rounded-[5px]',
  },
  sm: { w: 'w-11', h: 'h-16', rank: 'text-lg', suit: 'text-base', pad: 'p-1.5', r: 'rounded-lg' },
  md: { w: 'w-16', h: 'h-24', rank: 'text-3xl', suit: 'text-xl', pad: 'p-2', r: 'rounded-xl' },
  lg: { w: 'w-20', h: 'h-28', rank: 'text-4xl', suit: 'text-2xl', pad: 'p-2.5', r: 'rounded-xl' },
  // Responsive table size — spans nearly the full width on mobile (vw-based),
  // and the full card size on desktop (CSS-only, no JS).
  board: {
    w: 'w-[18vw] sm:w-20',
    h: 'h-[25.2vw] sm:h-28',
    rank: 'text-[min(1.875rem,9.4vw)] sm:text-4xl',
    suit: 'text-[min(1.25rem,6.3vw)] sm:text-2xl',
    pad: 'p-[min(0.5rem,2.5vw)] sm:p-2.5',
    r: 'rounded-xl',
  },
  // The live table's board. The cards sit *on* the cloth now, inside the
  // oval's rail, so on a phone they give up a little of `board`'s width to
  // keep clear of it. Same card from `sm` up. Type caps scale with the box
  // (`board`'s caps × 14.5/18), per the card-face rule above.
  felt: {
    w: 'w-[14.5vw] sm:w-20',
    h: 'h-[20.3vw] sm:h-28',
    rank: 'text-[min(1.875rem,7.6vw)] sm:text-4xl',
    suit: 'text-[min(1.25rem,5.1vw)] sm:text-2xl',
    pad: 'p-[min(0.5rem,2vw)] sm:p-2.5',
    r: 'rounded-xl',
  },
  // The drill board — the table's five cards inside a padded content column
  // rather than full-bleed felt, so a touch narrower than `board` or the row
  // runs into the gutter on a small phone.
  drill: {
    w: 'w-[16vw] sm:w-16',
    h: 'h-[22.4vw] sm:h-24',
    rank: 'text-[min(1.6rem,8.3vw)] sm:text-3xl',
    suit: 'text-[min(1.05rem,5.6vw)] sm:text-xl',
    pad: 'p-[min(0.45rem,2.2vw)] sm:p-2',
    r: 'rounded-xl',
  },
  // Hero hole cards — oversized on mobile so they anchor the bottom of the
  // screen; matches the board size on desktop.
  hero: {
    w: 'w-[23vw] sm:w-20',
    h: 'h-[32.2vw] sm:h-28',
    rank: 'text-[min(2.25rem,11.3vw)] sm:text-4xl',
    suit: 'text-[min(1.5rem,7.5vw)] sm:text-2xl',
    pad: 'p-[min(0.625rem,3.2vw)] sm:p-2.5',
    r: 'rounded-xl',
  },
} as const

export type CardSize = keyof typeof SIZES

export function PlayingCard({
  card,
  size = 'md',
  faceDown = false,
  face,
  className,
}: {
  card?: Card | null
  size?: CardSize
  faceDown?: boolean
  /** Draw in this deck face instead of the equipped one (the Chip Shop's preview). */
  face?: string
  className?: string
}) {
  const s = SIZES[size]
  const hidden = faceDown || !card
  const equippedFace = useProfile((st) => st.deckFace)
  const deckFace = face ?? equippedFace
  // The High-Contrast deck: same colours, ink like it means it.
  const contrast = deckFace === 'face-contrast'
  // Big Index (free) and Minimal (the membership's) are weight-and-size
  // changes and nothing else. **Neither may take information off the card**:
  // the rank and the suit are both drawn by every face here, because a deck
  // that showed less would be the one thing docs/shop.md rule 1 forbids —
  // cosmetics that touch what you can know.
  const bigIndex = deckFace === 'face-bigindex'
  const minimal = deckFace === 'face-minimal'
  // The Gilded deck: gold round the edge and a warmer stock, under the same ink.
  const gilded = deckFace === 'face-gilded'
  const rankWeight = contrast ? 'font-black' : minimal ? 'font-light' : 'font-semibold'

  if (hidden) {
    return (
      <div
        className={cn(
          s.w,
          s.h,
          'rounded-xl border border-foreground/10 bg-foreground/[0.03] overflow-hidden',
          className,
        )}
        aria-hidden
      >
        <HatchPattern />
      </div>
    )
  }

  const { stock, ink, lettering } = printOf(card.suit, deckFace)

  // Tiny cards (showdown reveal) read better as a centred, compact index than
  // the spread top/bottom layout used at larger sizes.
  if (size === 'xs') {
    return (
      <div
        className={cn(
          s.w,
          s.h,
          s.r,
          'relative flex select-none flex-col items-center justify-center bg-cardface leading-none shadow-sm shadow-black/10 dark:shadow-md dark:shadow-black/40',
          className,
        )}
        style={stock}
      >
        {gilded && <GiltEdge small />}
        <Printed suit={card.suit} deckFace={deckFace} glyph="text-[2.5rem]" />
        <span
          className={cn(
            s.rank,
            contrast ? 'font-black' : minimal ? 'font-light' : 'font-bold',
            bigIndex && 'inline-block scale-110',
            ink,
          )}
          style={lettering}
        >
          {rankLabel(card.rank)}
        </span>
        <span
          className={cn(
            s.suit,
            ink,
            contrast && 'inline-block scale-110',
            minimal && 'inline-block scale-90 opacity-80',
          )}
          style={lettering}
        >
          {SUIT_GLYPH[card.suit]}
        </span>
      </div>
    )
  }

  return (
    <div
      className={cn(
        s.w,
        s.h,
        s.pad,
        s.r,
        // `text-left` is said out loud because a card is often inside a <button>,
        // which centres its text, and the index belongs in the corner.
        'relative bg-cardface flex flex-col justify-between text-left select-none',
        // Soft shadow in light mode; deeper shadow on the dark table.
        'shadow-sm shadow-black/10 dark:shadow-lg dark:shadow-black/40',
        className,
      )}
      style={stock}
    >
      {gilded && <GiltEdge />}
      <Printed suit={card.suit} deckFace={deckFace} glyph={s.rank} scale />
      <span
        className={cn(
          s.rank,
          'leading-none tracking-tight',
          rankWeight,
          // The whole of the Big Index deck: the corner rank, a fifth larger,
          // anchored to its own corner so nothing else on the card moves.
          bigIndex && 'inline-block origin-top-left scale-[1.2]',
          ink,
        )}
        style={lettering}
      >
        {rankLabel(card.rank)}
      </span>
      <span
        className={cn(
          s.suit,
          'leading-none',
          ink,
          contrast && 'inline-block scale-110',
          minimal && 'inline-block scale-90 opacity-80',
        )}
        style={lettering}
      >
        {SUIT_GLYPH[card.suit]}
      </span>
    </div>
  )
}

/**
 * The face as it shows on a corner bent up to look (`table/PeekCard`): the suit
 * and the rank side by side in the top right. The usual face keeps its suit at
 * the foot, which a bent corner never reaches, and the bent part is wider than
 * it is tall, so a suit under the rank would be lost in the crease. Every deck
 * draws both, as above.
 */
export function CornerFace({ card, size }: { card: Card; size: CardSize }) {
  const s = SIZES[size]
  const deckFace = useProfile((st) => st.deckFace)
  const { stock, ink, lettering } = printOf(card.suit, deckFace)
  const weight =
    deckFace === 'face-contrast'
      ? 'font-black'
      : deckFace === 'face-minimal'
        ? 'font-light'
        : 'font-semibold'
  const gilded = deckFace === 'face-gilded'
  return (
    <div
      className={cn(
        s.w,
        s.h,
        s.pad,
        s.r,
        'relative flex select-none flex-col items-end bg-cardface',
      )}
      style={stock}
    >
      {gilded && <GiltEdge />}
      <Printed suit={card.suit} deckFace={deckFace} glyph={s.rank} scale />
      <span
        className={cn(
          'flex items-center leading-none',
          deckFace === 'face-bigindex' ? 'gap-2.5' : 'gap-0.5',
          ink,
        )}
        style={lettering}
      >
        <span className={cn(s.suit, 'leading-none')}>{SUIT_GLYPH[card.suit]}</span>
        <span
          className={cn(
            s.rank,
            'leading-none tracking-tight',
            weight,
            deckFace === 'face-bigindex' && 'inline-block origin-top-right scale-[1.2]',
          )}
        >
          {rankLabel(card.rank)}
        </span>
      </span>
    </div>
  )
}

/** What a deck prints besides the index: its edge, and the Poster deck's second suit. */
function Printed({
  suit,
  deckFace,
  glyph,
  scale = false,
}: {
  suit: Suit
  deckFace: string
  /** The type size the big suit is drawn from, so it keeps to the card's own. */
  glyph: string
  scale?: boolean
}) {
  const look = DECK_LOOKS[deckFace]
  if (!look?.edge && !look?.poster) return null
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      style={{ boxShadow: look.edge }}
    >
      {look.poster && (
        <span
          className={cn(
            'absolute right-0 bottom-0 translate-x-1/4 translate-y-1/4 leading-none',
            glyph,
            scale && 'origin-bottom-right scale-[2.6]',
          )}
          style={{ color: look.ink[suit], opacity: look.poster }}
        >
          {SUIT_GLYPH[suit]}
        </span>
      )}
    </span>
  )
}

/** Fixed colours, as a card back's are: the picture is the item. */
const GILT_STOCK = { backgroundImage: 'linear-gradient(150deg, #FFFDF6, #F7E9C3)' }

function GiltEdge({ small = false }: { small?: boolean }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit]"
      style={{
        boxShadow: small
          ? 'inset 0 0 0 1.5px #C99A2E'
          : 'inset 0 0 0 2px #C99A2E, inset 0 0 0 3px #F6DD94, inset 0 0 0 4px rgba(154,112,24,0.45)',
      }}
    />
  )
}

function HatchPattern() {
  return (
    <svg className="h-full w-full text-foreground/15" aria-hidden>
      <defs>
        <pattern
          id="card-hatch"
          width="8"
          height="8"
          patternTransform="rotate(45)"
          patternUnits="userSpaceOnUse"
        >
          <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#card-hatch)" />
    </svg>
  )
}

/** A card that deals in with a subtle spring + fade (respects reduced motion). */
export function DealtCard({
  index = 0,
  ...props
}: React.ComponentProps<typeof PlayingCard> & { index?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -14, rotate: -4, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26, delay: index * 0.06 }}
    >
      <PlayingCard {...props} />
    </motion.div>
  )
}
