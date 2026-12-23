'use client'

// The Invitational, at the end of the ladder page: the one table past the top
// rung. Everybody sees it, locked, because a table nobody has heard of is not
// exclusive, it is missing.

import { useRouter } from 'next/navigation'
import { THE_INVITATIONAL, VENUES, tablePagePath, venueById } from '@/config/venues'
import { sound } from '@/lib/sound'
import { useMoney } from '@/lib/useMoney'
import { useSpendableRoll } from '@/lib/useSpendableRoll'
import { useProfile } from '@/store/profile'
import { VenueTile } from './venueCard'

export function InvitationalTile() {
  const router = useRouter()
  const money = useMoney()
  const spendable = useSpendableRoll()
  const gate = THE_INVITATIONAL.requiresWin ?? ''
  const invited = useProfile((s) => (s.venueRecords[gate]?.won ?? 0) > 0)
  const affordable = spendable >= THE_INVITATIONAL.buyIn
  return (
    <VenueTile
      model={{
        artId: THE_INVITATIONAL.id,
        accent: THE_INVITATIONAL.accent,
        name: THE_INVITATIONAL.name,
        tag: 'Invitation only',
        index: VENUES.length,
        line: `Buy-in ${money(THE_INVITATIONAL.buyIn)} · win ${money(THE_INVITATIONAL.prize)}`,
        playable: invited && affordable,
        lockedReason: invited
          ? `Need ${money(THE_INVITATIONAL.buyIn)}`
          : `Win ${venueById(gate)?.name}`,
        onOpen: () => {
          sound.play('tap')
          router.push(tablePagePath(THE_INVITATIONAL))
        },
      }}
    />
  )
}
