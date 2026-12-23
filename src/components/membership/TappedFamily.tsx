'use client'

// The twist somebody tapped, as its painting and its tables with what each
// costs, or all four twists where the tap named none.

import { Stage } from '@/components/membership/Stage'
import { VenueArt } from '@/components/menu/VenueArt'
import { SIDE_SHELF, type TableFamily } from '@/config/venues'
import { useMoney } from '@/lib/useMoney'

const TWISTS = SIDE_SHELF.filter((f) => f.section === 'twists')

export function TappedFamily({ family }: { family: TableFamily | null }) {
  const money = useMoney()
  if (!family)
    return (
      <Stage>
        <ul className="grid grid-cols-2 gap-px">
          {TWISTS.map((twist) => (
            <li key={twist.id}>
              <VenueArt id={twist.art} accent={twist.accent} className="h-28 w-full" />
              <p className="bg-background/40 px-3 py-2.5 text-sm font-semibold">{twist.name}</p>
            </li>
          ))}
        </ul>
      </Stage>
    )
  return (
    <Stage>
      <VenueArt id={family.art} accent={family.accent} className="h-52 w-full" />
      <ul className="divide-y divide-foreground/[0.08] bg-background/40">
        {family.rooms.slice(0, 4).map((room) => (
          <li key={room.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="font-semibold">{room.name}</span>
            <span className="tabular-nums text-muted-foreground">{money(room.buyIn)} to sit</span>
          </li>
        ))}
      </ul>
    </Stage>
  )
}
