'use client'

// Webb's week and After hours, for a tap on either (docs/membership.md, "The page
// shows rather than tells").

import { Check } from 'lucide-react'
import { Stage } from '@/components/membership/Stage'
import { PlaceArt } from '@/components/road/RoadPanel'
import { LATE_TABLES } from '@/config/venues'
import { PLAN_ANSWERS, PLAN_TABLES } from '@/lib/plan'
import { formatChips } from '@/lib/useMoney'

const WEEK = [
  { title: 'A lesson: Ranges', have: 1, need: 1 },
  { title: 'Calling the river, practised', have: 14, need: PLAN_ANSWERS },
  { title: 'Tournaments to use it in', have: 1, need: PLAN_TABLES },
] as const

export function TappedWeek() {
  return (
    <Stage className="p-5">
      <div className="flex items-center gap-4">
        <PlaceArt name="learn-5" className="mx-0 h-24 w-28 shrink-0" />
        <div className="min-w-0 text-left">
          <p className="text-xs font-medium text-pip">This week</p>
          <p className="mt-0.5 text-lg font-semibold leading-snug tracking-tight">
            You call too many bets
          </p>
        </div>
      </div>
      <ul className="mt-4 flex flex-col gap-2">
        {WEEK.map(({ title, have, need }) => (
          <li
            key={title}
            className="flex items-center gap-3 rounded-2xl bg-foreground/[0.05] px-3.5 py-3 text-left text-sm font-medium"
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full ${have >= need ? 'bg-pip text-cardface' : 'border-2 border-foreground/20'}`}
            >
              {have >= need && <Check className="size-3.5" strokeWidth={4} />}
            </span>
            <span className="flex-1">{title}</span>
            <span className="tabular-nums text-muted-foreground">
              {have} of {need}
            </span>
          </li>
        ))}
      </ul>
    </Stage>
  )
}

/** Three of the ten, cheapest to dearest. */
const SHOWN = [LATE_TABLES[0], LATE_TABLES[5], LATE_TABLES[9]]

export function TappedLate() {
  return (
    <Stage className="p-5">
      <ul className="grid grid-cols-3 gap-2">
        {SHOWN.map((room) => (
          <li key={room.id} className="flex flex-col items-center gap-2 text-center">
            <PlaceArt name={room.id} className="h-28" />
            <span className="text-sm font-semibold leading-tight">{room.name}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {formatChips(room.buyIn)}, {room.seats} seats
            </span>
          </li>
        ))}
      </ul>
    </Stage>
  )
}
