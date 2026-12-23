'use client'

// A report, under the answer to a tap on the coaching padlock. The blurb above
// says what the report counts; this is one, read by `deepRead` from a made-up
// player's counts (`coachingSample`), drawn with the report's own pieces: the
// cost, the streets, and the leak with its band.
//
// Loaded on its own (`next/dynamic` in TappedFor), so the report's code
// reaches the browser only for somebody who tapped this padlock.

import { BandMeter } from '@/components/profile/BandMeter'
import { StreetBars } from '@/components/membership/Pictures'
import { Stage } from '@/components/membership/Stage'
import { coachingSample } from '@/lib/membership/coachingSample'

// Fixed, so the page is the same report for everybody and a reviewer can check it.
const read = coachingSample()
const drawn = read.leaks.find((l) => l.metric)

export function TappedCoaching() {
  return (
    <Stage>
      <div className="p-4">
        <p className="text-sm text-muted-foreground">An example, {read.hands} hands in</p>
        {read.cost && (
          <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">
            {read.cost.bbPer100.toFixed(1)}
            <span className="ml-2 text-sm font-normal tracking-normal text-muted-foreground">
              big blinds lost per 100 hands
            </span>
          </p>
        )}
        <div className="mt-4">
          <StreetBars streets={read.streets} />
        </div>
      </div>
      {drawn?.metric && (
        <div className="border-t border-foreground/[0.08] bg-background/40 p-4">
          <p className="font-semibold">{drawn.title}</p>
          <BandMeter className="mt-3" metric={drawn.metric} />
        </div>
      )}
    </Stage>
  )
}
