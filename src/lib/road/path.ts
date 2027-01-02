// Where a road goes: one smooth switchback, a bend to each place beside it,
// climbing from the bottom of the page to the top. Pure geometry, in pixels.
//
// `t` counts bends from the bottom: bend 0 runs from 0 to 1 and swings right,
// bend 1 from 1 to 2 and swings left. Whatever stands beside a bend stands on
// the other side of it.

export interface RoadShape {
  bends: number
  width: number
  /** Room over the last bend, for whatever is at the end of the road. */
  top: number
  /** Room under the first. */
  bottom: number
  /** How tall a bend is. */
  bend: number
  /** How far the road swings from the middle. */
  swing: number
  /** Flattens the crossings, so a wide road sweeps rather than climbs. */
  sweep: number
}

export type Point = readonly [x: number, y: number]

export const roadHeight = (s: RoadShape): number => s.top + s.bends * s.bend + s.bottom

/** Which way a bend swings: 1 is right, -1 left. */
export const sideOf = (bend: number): 1 | -1 => (bend % 2 === 0 ? 1 : -1)

/** The middle of the road at `t`. */
export function roadAt(s: RoadShape, t: number): Point {
  const climbed = t - s.sweep * Math.sin(2 * Math.PI * t)
  return [s.width / 2 + s.swing * Math.sin(Math.PI * t), s.top + (s.bends - climbed) * s.bend]
}

const SAMPLES = 40

/** `count` places along a bend, evenly spaced by the length of the road between them. */
export function placesOn(s: RoadShape, bend: number, count: number): number[] {
  const run = [0]
  for (let k = 1; k <= SAMPLES; k++) {
    const [ax, ay] = roadAt(s, bend + (k - 1) / SAMPLES)
    const [bx, by] = roadAt(s, bend + k / SAMPLES)
    run.push(run[k - 1] + Math.hypot(bx - ax, by - ay))
  }
  return Array.from({ length: count }, (_, j) => {
    const want = (run[SAMPLES] * (j + 0.5)) / count
    const k = run.findIndex((length) => length >= want)
    return bend + (k - (run[k] - want) / (run[k] - run[k - 1])) / SAMPLES
  })
}

/** The road from one `t` to another, as an SVG path. */
export function drawRoad(s: RoadShape, from: number, to: number): string {
  const steps = Math.max(1, Math.ceil((to - from) * SAMPLES))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const [x, y] = roadAt(s, from + ((to - from) * i) / steps)
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join('')
}

/** Which bend is level with a height on the page. */
export function bendAt(s: RoadShape, y: number): number {
  return Math.max(0, Math.min(s.bends - 1, Math.floor((s.top + s.bends * s.bend - y) / s.bend)))
}
