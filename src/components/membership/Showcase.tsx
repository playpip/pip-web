'use client'

// The other games, the bots and the things to wear, as a row of pictures: a
// strip you swipe on a phone, a grid from `md` up. Which ones and in what order
// is `MEMBERSHIP_SHOWCASE`; the words are each feature's own `line`.

import { CardBack } from '@/components/CardBack'
import { VenueArt } from '@/components/menu/VenueArt'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayingCard } from '@/components/PlayingCard'
import { BOTS } from '@/config/bots'
import { CARD_BACKS, MEMBER_BACKS } from '@/config/cardBacks'
import { characterById } from '@/config/cast'
import type { MembershipFeature } from '@/config/membership'
import { cardFromString } from '@/lib/poker/cards'

/** A painting for the things you sit down at. The paintings are the venues' own. */
export const ART: Record<string, { art: string; accent: string }> = {
  'side-tables': { art: 'redeye', accent: '#E06D8C' },
  rooms: { art: 'deepstack-750', accent: '#B5835A' },
  bots: { art: 'duel', accent: '#8F9DB8' },
  omaha: { art: 'bigpot', accent: '#5B7FC7' },
  shortdeck: { art: 'shortdeck-1000', accent: '#D95F43' },
  hilo: { art: 'hilo-2000', accent: '#4FB477' },
  blackjack: { art: 'casino', accent: '#C9873D' },
}

/** Every seventh bot, so the faces run from the softest to the strongest. */
const BOT_FACES = BOTS.filter((_, i) => i % 7 === 0)
  .map((bot) => characterById(bot.id))
  .filter((c) => c !== undefined)
const SHELF_BACKS = MEMBER_BACKS.slice(0, 3)

function Picture({ id }: { id: string }) {
  if (id === 'bots')
    return (
      <span className="grid size-full grid-cols-3 place-items-center gap-1 px-4 py-3">
        {BOT_FACES.slice(0, 6).map((face) => (
          <PlayerAvatar key={face.id} spec={face.avatar} size={52} />
        ))}
      </span>
    )
  if (id === 'cosmetics')
    return (
      <span className="flex size-full items-center justify-center -space-x-4">
        {SHELF_BACKS.map((back, i) => (
          <span key={back.id} style={{ rotate: `${(i - 1) * 9}deg` }}>
            <CardBack design={back} />
          </span>
        ))}
      </span>
    )
  if (id === 'avatar') {
    const face = characterById('vivienne')
    return (
      <span className="flex size-full items-center justify-center">
        {face && <PlayerAvatar spec={face.avatar} size={104} />}
      </span>
    )
  }
  if (id === 'quick-games')
    // Mystery Card: one of your two stays face down, to you too.
    return (
      <span className="flex size-full items-center justify-center gap-2">
        <PlayingCard card={cardFromString('Ah')} />
        <CardBack design={CARD_BACKS[0]} />
      </span>
    )
  const art = ART[id]
  return art ? <VenueArt id={art.art} accent={art.accent} className="size-full" /> : null
}

export function Showcase({ features }: { features: MembershipFeature[] }) {
  return (
    <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden">
      {features.map((feature) => (
        <li
          key={feature.id}
          className="w-52 shrink-0 snap-start overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.03] md:w-auto"
        >
          <div data-mirror="skip" aria-hidden className="h-36 bg-foreground/[0.04]">
            <Picture id={feature.id} />
          </div>
          <div className="p-3.5">
            <h3 className="text-sm font-semibold leading-snug">{feature.title}</h3>
            <p className="mt-1 text-sm leading-snug text-muted-foreground">{feature.line}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
