'use client'

// A week of the daily reward, free beside member, from the ladder it pays by.

import { Stage } from '@/components/membership/Stage'
import { LADDER, MEMBER_MULTIPLIER } from '@/lib/dailyReward'

const MOST = Math.max(...LADDER) * MEMBER_MULTIPLIER

export function TappedDaily() {
  return (
    <Stage className="p-4">
      <div className="flex justify-center gap-5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-foreground/25" /> Free
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-pip" /> Member
        </span>
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-2">
        {LADDER.map((buyIns, i) => (
          <li key={i} className="flex flex-col items-center gap-1.5">
            <span className="text-sm font-semibold tabular-nums">{buyIns * MEMBER_MULTIPLIER}</span>
            <span aria-hidden className="flex h-32 w-full items-end justify-center gap-0.5">
              <span
                className="w-3 rounded-t-sm bg-foreground/25"
                style={{ height: `${(buyIns / MOST) * 100}%` }}
              />
              <span
                className="w-3 rounded-t-sm bg-pip"
                style={{ height: `${((buyIns * MEMBER_MULTIPLIER) / MOST) * 100}%` }}
              />
            </span>
            <span className="text-2xs text-muted-foreground">Day {i + 1}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        Buy-ins at the last table you beat
      </p>
    </Stage>
  )
}
