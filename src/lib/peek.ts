// The peel: where a face-down card folds when its corner is bent up to look.
//
// Pure geometry, so `components/table/PeekCard` only has to draw it. The card is
// one unit wide and `aspect` tall, y down. The near right corner lifts, and the
// fold is a straight line across the card. What is past the line comes off the
// back and is drawn as a flap: the card's face, reflected in the line.
//
// The face is the back turned over top to bottom, so the flap is a plain
// rotation of the face (two reflections) and the index on it is never mirrored.

/** How far the fold leans from level, in radians. Steeper is more of a corner, and harder to read. */
const LEAN = (24 * Math.PI) / 180

/** How deep the corner folds when it is fully up, in card widths. */
const DEPTH = 0.74

type Pt = readonly [number, number]

export interface Fold {
  /** `clip-path` for the back: what is still lying flat. */
  back: string
  /** `clip-path` for the flap, on the face before it is moved. */
  flap: string
  /** `transform` that puts the face where the flap is, from a `0 0` origin. */
  transform: string
  /** Where the fold is along the face's own gradient, in percent (see `FOLD_ANGLE`). */
  crease: number
}

/** The `linear-gradient` angle that runs square to the fold, towards the lifted corner. */
export const FOLD_ANGLE = `${((LEAN * 180) / Math.PI).toFixed(2)}deg`

const pct = (n: number) => `${(n * 100).toFixed(2)}%`

/** The part of the card on one side of the fold (Sutherland-Hodgman, one edge). */
function cut(aspect: number, side: (p: Pt) => number): Pt[] {
  const corners: Pt[] = [
    [0, 0],
    [1, 0],
    [1, aspect],
    [0, aspect],
  ]
  const out: Pt[] = []
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length]
    const a = side(p)
    const b = side(q)
    if (a >= 0) out.push(p)
    if (a * b < 0) {
      const t = a / (a - b)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  })
  return out
}

/** The fold at `progress`, from 0 (flat) to 1 (as far as it goes). */
export function foldAt(progress: number, aspect = 1.4): Fold {
  // The fold's normal, pointing at the lifted corner.
  const n: Pt = [Math.sin(LEAN), Math.cos(LEAN)]
  const depth = Math.max(0, progress) * DEPTH
  const reach = n[0] + n[1] * aspect
  /** How far past the fold a point is: positive is lifted. */
  const past = (p: Pt) => p[0] * n[0] + p[1] * n[1] - (reach - depth)

  const polygon = (points: Pt[]) =>
    `polygon(${points.map(([x, y]) => `${pct(x)} ${pct(y / aspect)}`).join(', ')})`

  // The face's top left corner lies under the back's bottom left one. Its
  // reflection in the fold is where the turned face starts.
  const s = past([0, aspect])
  const x = -2 * s * n[0]
  const y = aspect - 2 * s * n[1]

  return {
    back: polygon(cut(aspect, (p) => -past(p))),
    flap: polygon(cut(aspect, past).map(([px, py]) => [px, aspect - py] as const)),
    transform: `translate(${pct(x)}, ${pct(y / aspect)}) rotate(${((-2 * LEAN * 180) / Math.PI).toFixed(2)}deg)`,
    crease: ((reach - depth) / reach) * 100,
  }
}
