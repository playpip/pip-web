'use client'

// Moving along a road. You come back from a table or a lesson with steps done,
// and the road shows it: your piece walks from where you last saw it to where
// you are, a deep knock under each step (sound `step`, and its buzz), a small
// burst as each chip turns, and a fuller one as you leave a place behind you.
//
// Where you last saw it is this device's own (`pip.road.<name>`), not the
// profile's: it is about what this screen has shown you, and a second device
// walks the same steps the first time you open the road there. The first visit
// ever walks nothing, or a player with forty steps behind them would sit
// through all of them.

import { useEffect, useRef, useState } from 'react'
import { sound } from '@/lib/sound'

/** Between one step and the next, in ms: long enough to hear each. */
const PACE = 620
/** Before the first, so the road is on the screen when it starts. */
const SETTLE = 550
/** The most steps walked at once. Further back than this starts closer. */
const MOST = 6

const keyFor = (road: string) => `pip.road.${road}`

function lastSeen(road: string): number | null {
  try {
    const raw = localStorage.getItem(keyFor(road))
    const n = raw === null ? Number.NaN : Number(raw)
    return Number.isInteger(n) && n >= 0 ? n : null
  } catch {
    return null
  }
}

function see(road: string, at: number) {
  try {
    localStorage.setItem(keyFor(road), String(at))
  } catch {
    // Private mode: the walk plays again next time, which is no harm.
  }
}

/** Where a walk to `to` starts from. Pure, for the tests. */
export function walkFrom(seen: number | null, to: number): number {
  if (seen === null || seen >= to) return to
  return Math.max(seen, to - MOST)
}

export interface Walk {
  /** The step your piece is on now. */
  at: number
  /** The step just done, while it is being shown. Null once you are still. */
  burst: number | null
}

/**
 * Your piece's place on the road, walking to `to` when there is somewhere to
 * walk. `ends(i)` says whether step `i` is the last of its place. Call it only
 * once the profile has been read: it reads the device's copy as it mounts.
 */
export function useWalk(road: string, to: number, ends: (step: number) => boolean): Walk {
  const [walk, setWalk] = useState<Walk>(() => ({ at: walkFrom(lastSeen(road), to), burst: null }))
  const endsRef = useRef(ends)
  useEffect(() => {
    endsRef.current = ends
  })

  const { at, burst } = walk
  useEffect(() => {
    if (at === to) {
      see(road, to)
      if (burst === null) return
      const done = setTimeout(() => setWalk({ at, burst: null }), 1200)
      return () => clearTimeout(done)
    }
    const next = setTimeout(
      () => {
        sound.play(endsRef.current(at) ? 'arrive' : 'step')
        // Kept as it goes, so leaving half way does not replay the half you saw.
        see(road, at + 1)
        // A road that got shorter (a lesson retired) is not walked backwards.
        setWalk({ at: at < to ? at + 1 : to, burst: at })
      },
      burst === null ? SETTLE : PACE,
    )
    return () => clearTimeout(next)
  }, [road, at, to, burst])

  return walk
}
