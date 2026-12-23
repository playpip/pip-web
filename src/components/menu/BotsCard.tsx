'use client'

// **Pick your opponent**: the third question the lobby answers, beside how far you
// have got (`NextUpCard`) and how long you have (`QuickPlayCard`): who do you want
// to play? It began as a tile on the shelf below, where the standing challenger
// was, and moved up with the other two (Will, 2026-12-23). The challenger waits on
// the page this opens.

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { VenueArt } from './VenueArt'
import { WideTableCard } from './wideTableCard'
import { FRIENDLY_TABLE, MAX_BOTS } from '@/config/bots'
import { characterById } from '@/config/cast'
import { avatarCutoutUri } from '@/lib/avatar'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

/** Three faces for the three levels, the middle one in front. */
const LINE_UP = [
  { id: 'doris', className: 'left-[24%] top-[26%] h-[82%] brightness-75' },
  { id: 'webb', className: 'left-[76%] top-[26%] h-[82%] brightness-75' },
  { id: 'ted', className: 'left-1/2 top-[14%] h-[94%]' },
] as const

export function BotsCard({ delay = 0 }: { delay?: number }) {
  const router = useRouter()
  return (
    <WideTableCard
      eyebrow="Pick your opponent"
      title="Play Bots"
      line={`Beginner to advanced · up\u00a0to\u00a0${MAX_BOTS}\u00a0at\u00a0once`}
      cover={<LineUp />}
      onOpen={() => {
        sound.play('tap')
        router.push('/game/bots')
      }}
      delay={delay}
    />
  )
}

/** Fixed dark values, not tokens: menu art stays dark (docs/design.md). */
function LineUp() {
  const faces = useMemo(
    () =>
      LINE_UP.flatMap(({ id, className }) => {
        const avatar = characterById(id)?.avatar
        return avatar
          ? [
              {
                id,
                className,
                src: avatarCutoutUri(avatar, 256),
              },
            ]
          : []
      }),
    [],
  )
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0A0A0A]">
      <VenueArt
        id="duel"
        accent={FRIENDLY_TABLE.accent}
        className="absolute inset-0 size-full scale-110 blur-[3px]"
      />
      <div aria-hidden className="absolute inset-0 bg-black/45" />
      <div
        aria-hidden
        className="absolute inset-0 opacity-45"
        style={{
          background: `radial-gradient(75% 65% at 50% 40%, ${FRIENDLY_TABLE.accent}, transparent 72%)`,
        }}
      />
      {faces.map((face) => (
        <img
          key={face.id}
          src={face.src}
          alt=""
          draggable={false}
          className={cn(
            'absolute w-auto max-w-none -translate-x-1/2 drop-shadow-[0_8px_16px_rgba(0,0,0,0.55)]',
            face.className,
          )}
        />
      ))}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent"
      />
    </div>
  )
}
