'use client'

import { useRouter } from 'next/navigation'
import { TableCover } from './TableCover'
import { WideTableCard } from './wideTableCard'
import { characterById } from '@/config/cast'
import type { Venue } from '@/config/venues'
import { isChallengeTable } from '@/lib/challenge'
import type { TableSnapshot } from '@/store/game'
import { useMoney } from '@/lib/useMoney'
import { openTablePath } from '@/lib/openTable'
import { sound } from '@/lib/sound'

/**
 * **Your table** — a table this device left unfinished, in the hero slot.
 *
 * The buy-in is out of the Roll while a table is open, and the play page only
 * resumes it when you land on that venue's route. A refresh does; reopening the
 * app does not, because an installed app starts at `/game` (iOS relaunches a
 * home-screen app there every time it is closed). Without this card the lobby
 * showed a Roll short by the buy-in, the venue you were at priced out, and no
 * way back to the chips sitting on it.
 *
 * No info dialog: the buy-in was confirmed when you sat down, so one tap goes
 * straight back to the felt. The line says what you bought in for, because the
 * Roll above is short by exactly that and nothing else on Home says why.
 */
export function ResumeTableCard({
  venue,
  snapshot,
  delay = 0,
}: {
  venue: Venue
  snapshot: TableSnapshot
  delay?: number
}) {
  const router = useRouter()
  const money = useMoney()
  const stack = snapshot.seats.find((s) => s.isHuman)?.stack
  const boughtIn = snapshot.cashInvested ?? venue.buyIn
  const line = [
    boughtIn > 0 && `Bought in for ${money(boughtIn)}`,
    stack !== undefined && `Your stack: ${money(stack)}`,
  ]
    .filter(Boolean)
    .join(' · ')
  // A challenge is one person's: the table wears their face, as it did on the way in.
  const opponent = isChallengeTable(venue)
    ? snapshot.seats.find((s) => !s.isHuman)?.characterId
    : undefined

  return (
    <WideTableCard
      eyebrow="Game in progress"
      title={venue.name}
      line={line}
      cover={
        <TableCover venue={venue} challenger={opponent ? characterById(opponent) : undefined} />
      }
      cta="Back to table"
      onOpen={() => {
        sound.play('tap')
        router.push(openTablePath(snapshot.venueId))
      }}
      delay={delay}
    />
  )
}
