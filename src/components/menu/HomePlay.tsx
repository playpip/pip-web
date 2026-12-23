'use client'

// Play, at the top of Home on a phone (Will, 2026-12-20).
//
// The lobby already answers "what do I play?" with one card (`NextUpCard`, or
// `ResumeTableCard` for a table left open). On a phone that card sits under the
// number, the week, the day's reward, the shop and whatever else has something
// to say, which on most days is below the first screen: a poker app that opens
// on everything except a way to play. This is the same answer as that card, as
// one button under the number, and it goes exactly where the card goes.
//
// Below `lg` only. On a desktop the card is already on the first screen, and
// the same table offered twice a hand's width apart is the app repeating itself.

import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { tablePagePath, type Venue } from '@/config/venues'
import { track } from '@/lib/analytics'
import type { NextUp } from '@/lib/nextUp'
import { openTablePath } from '@/lib/openTable'
import { sound } from '@/lib/sound'
import type { TableSnapshot } from '@/store/game'

/** What the button says and where it goes: the hero card's own answer. */
export function homePlay(
  pick: NextUp | null,
  open: { venue: Venue; snapshot: TableSnapshot } | null,
): { label: string; href: string } | null {
  if (open)
    return { label: `Back to ${open.venue.name}`, href: openTablePath(open.snapshot.venueId) }
  if (!pick) return null
  const name = pick.challenge ? pick.challenge.character.name : pick.venue.name
  return { label: `Play ${name}`, href: tablePagePath(pick.venue, 'home') }
}

export function HomePlay({
  pick,
  open,
}: {
  pick: NextUp | null
  open: { venue: Venue; snapshot: TableSnapshot } | null
}) {
  const router = useRouter()
  const play = homePlay(pick, open)
  if (!play) return null
  return (
    <button
      type="button"
      onClick={() => {
        sound.play('tap')
        track('home-play-tapped')
        router.push(play.href)
      }}
      className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-base font-semibold text-primary-foreground shadow-lg shadow-black/20 transition hover:bg-primary/90 active:scale-[0.98] lg:hidden"
    >
      <Play className="size-4 shrink-0 fill-current" aria-hidden />
      <span className="truncate">{play.label}</span>
    </button>
  )
}
