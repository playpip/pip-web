'use client'

// A whole look on one stretch of table: what the Style dialog shows while you
// choose, and what the shop shows for a theme.

import { motion } from 'framer-motion'
import { CardBack } from '@/components/CardBack'
import { Flair } from '@/components/Flair'
import { DealerDisc, FALLBACK_AVATAR } from '@/components/menu/ShopDialog'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayingCard } from '@/components/PlayingCard'
import { clothStyle } from '@/components/table/surface'
import { cardBackById } from '@/config/cardBacks'
import { avatarRingById } from '@/config/cosmetics'
import { tableFinishById } from '@/config/shop'
import { themeById, themePieces } from '@/config/themes'
import type { Card } from '@/lib/poker/cards'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'

/** Everything on the table at once: what is equipped, or what is being tried on. */
export interface Look {
  back: string
  face: string
  finish: string | null
  ring: string | null
  flair: string | null
  button: string
  sound: string
}

/** What the player has on. */
export function wornLook(profile: ReturnType<typeof useProfile.getState>): Look {
  return {
    back: profile.cardBack,
    face: profile.deckFace,
    finish: profile.tableFinish,
    ring: profile.avatarRing,
    flair: profile.flair,
    button: profile.dealerButton,
    sound: profile.soundPack,
  }
}

/** `look` with a theme put on over it. What the theme has no piece for stays as it was. */
export function themeLook(look: Look, id: string | null): Look {
  const theme = themeById(id)
  if (!theme) return look
  return {
    ...look,
    ...Object.fromEntries(themePieces(theme).map((piece) => [piece.kind, piece.id])),
  }
}

const SPRING = { type: 'spring', stiffness: 380, damping: 28 } as const

/** Your two cards in the preview: a diamond and a club, so a four-colour deck shows. */
const HOLE: readonly Card[] = [
  { rank: 'A', suit: 'd' },
  { rank: 'K', suit: 'c' },
]

/** A stretch of table wearing the whole look: cloth, cards, your face, the button. */
export function LookStage({ look, trying = false }: { look: Look; trying?: boolean }) {
  const avatar = useProfile((s) => s.avatar) ?? FALLBACK_AVATAR
  const name = useProfile((s) => s.name)
  const back = cardBackById(look.back)
  const ring = avatarRingById(look.ring)
  return (
    <div className="relative isolate h-36 overflow-hidden rounded-3xl bg-background sm:h-56 md:h-full md:min-h-72">
      <div
        aria-hidden
        className="absolute top-[30%] left-1/2 aspect-[2/1] w-[150%] -translate-x-1/2 rounded-[50%] p-3 md:top-[8%] md:w-[230%]"
        style={{
          background:
            tableFinishById(look.finish)?.rail ??
            'linear-gradient(to bottom, var(--color-table-rail-edge), var(--color-table-rail) 30%, var(--color-table-shade))',
          boxShadow:
            '0 40px 80px -30px var(--color-table-shade), inset 0 1px 0 color-mix(in oklab, var(--foreground) 12%, transparent)',
        }}
      >
        <motion.div
          key={look.finish ?? 'plain'}
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          className="size-full rounded-[50%]"
          style={clothStyle(tableFinishById(look.finish))}
        />
      </div>

      {trying && (
        <span className="absolute top-3 left-3 z-10 rounded-full bg-background/70 px-2.5 py-1 text-2xs font-medium text-muted-foreground backdrop-blur">
          Trying on
        </span>
      )}

      {/* A phone lays the three in a row; from md they stack down the cloth,
          the way a seat reads: the deck, your cards, then you. */}
      <div className="absolute inset-x-0 top-[34%] bottom-0 flex items-center justify-center gap-3.5 md:top-[12%] md:bottom-4 md:flex-col md:gap-5">
        <motion.div key={`back-${back.id}`} className="flex" {...POP}>
          <span className="-rotate-6">
            <CardBack design={back} size="sm" className="md:h-24 md:w-16" />
          </span>
          <span className="-ml-5 rotate-6 md:-ml-7">
            <CardBack design={back} size="sm" className="md:h-24 md:w-16" />
          </span>
        </motion.div>

        <motion.div key={`face-${look.face}`} className="flex gap-1.5" {...POP}>
          {HOLE.map((card) => (
            <span key={card.suit}>
              <PlayingCard card={card} face={look.face} size="sm" className="md:hidden" />
              <PlayingCard card={card} face={look.face} size="md" className="hidden md:flex" />
            </span>
          ))}
        </motion.div>

        <div className="relative">
          <motion.span
            key={`ring-${look.ring ?? 'none'}`}
            className="block rounded-full shadow-xl shadow-black/40"
            style={{ background: ring?.ring, padding: ring ? 4 : 0 }}
            {...POP}
          >
            <PlayerAvatar spec={avatar} size={192} className="size-14 md:size-24" />
          </motion.span>
          <motion.span
            key={`button-${look.button}`}
            className="absolute -top-1.5 -right-4 md:-right-6"
            initial={{ scale: 0.4, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={SPRING}
          >
            <DealerDisc
              id={look.button}
              className="size-7 text-xs shadow-lg shadow-black/40 md:size-10 md:text-base"
            />
          </motion.span>
        </div>
        <motion.p
          key={`flair-${look.flair ?? 'none'}`}
          // A phone has no room for the name beside the cards: the flair alone,
          // and nothing at all when there is none.
          className={cn(
            'items-center gap-1.5 rounded-full bg-background/70 px-2 py-1 text-sm font-semibold backdrop-blur md:flex md:px-3',
            look.flair ? 'flex' : 'hidden',
          )}
          {...POP}
        >
          <span className="hidden max-w-[10rem] truncate md:inline">{name || 'Player'}</span>
          <Flair id={look.flair} size={18} />
        </motion.p>
      </div>
    </div>
  )
}

/** A changed piece settles in rather than swapping. */
const POP = {
  initial: { opacity: 0, scale: 0.9, y: 6 },
  animate: { opacity: 1, scale: 1, y: 0 },
  transition: SPRING,
} as const
