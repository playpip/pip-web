'use client'

// The three houses and what each one keeps, from the rules the table is dealt
// by (`HOUSE_RULES`). Loaded on its own (`next/dynamic` in TappedFor).

import { Facts, Stage } from '@/components/membership/Stage'
import { VenueArt } from '@/components/menu/VenueArt'
import { HOUSE_RULES } from '@/lib/blackjack/rules'

export function TappedBlackjack() {
  return (
    <Stage>
      <VenueArt id="casino" accent="#C9873D" className="h-52 w-full" />
      <Facts facts={HOUSE_RULES.map((house) => [house.name, `${house.edgePercent}%`] as const)} />
      <p className="border-t border-foreground/[0.08] bg-background/40 px-4 py-2.5 text-center text-sm text-muted-foreground">
        What each house keeps, told to you before you sit down.
      </p>
    </Stage>
  )
}
