'use client'

// A rating over time, drawn by the app's own graphs: the Pip Rating's with its
// bands, and a drill's. The points are made up, and the picture says so.

import { Stage } from '@/components/membership/Stage'
import { BandLadder } from '@/components/rating/BandLadder'
import { RatingHistory } from '@/components/rating/RatingHistory'
import { LineGraph } from '@/components/RollGraph'

const PIP = [1040, 1065, 1050, 1090, 1130, 1115, 1160, 1205, 1190, 1240]
const DRILL = [1000, 1022, 1008, 1035, 1061, 1049, 1082, 1110, 1096, 1128]

export function TappedGraph({ of }: { of: 'rating' | 'drill' }) {
  const points = of === 'rating' ? PIP : DRILL
  return (
    <Stage className="p-4">
      <p className="text-sm text-muted-foreground">
        Example: {of === 'rating' ? 'ten days of play' : 'one drill, over a hundred spots'}
      </p>
      {of === 'rating' ? (
        <>
          <p className="mt-1 text-4xl font-semibold tabular-nums">
            {points.at(-1)?.toLocaleString()}
          </p>
          <RatingHistory
            points={points.map((rating, i) => ({
              date: `2026-12-${String(i + 10).padStart(2, '0')}`,
              rating,
            }))}
          />
          <BandLadder className="mt-4" rating={points.at(-1) ?? 0} />
        </>
      ) : (
        <LineGraph points={points.map((y, i) => ({ x: i * 11, y }))} minSpan={150} />
      )}
    </Stage>
  )
}
