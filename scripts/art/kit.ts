// The house style for Pip's art, as code.
//
// Every painting is a 1000×1000 scene built from the same few things: a
// near-black room, one palette derived from one accent, one warm light source
// that cuts a cone through the dark, and flat shapes in two or three tones.
// Scenes (scenes/*.ts) only say what is in the room; everything that makes the
// set read as one family lives here. Change the look here and re-render all.

export const SIZE = 1000
export const INK = '#0A0A0A'
export const PAPER = '#F4EDE1'
const LAMP = '#FFE4B5'

type Attrs = Record<string, string | number | undefined>
export type Pt = readonly [number, number]
/** offset 0–1, colour, opacity (default 1). */
export type Stop = readonly [number, string, number?]

const r2 = (n: number) => Math.round(n * 100) / 100

function attrs(a: Attrs = {}): string {
  let out = ''
  for (const [k, v] of Object.entries(a)) {
    if (v !== undefined) out += ` ${k}="${typeof v === 'number' ? r2(v) : v}"`
  }
  return out
}

const el = (tag: string, a: Attrs, inner?: string) =>
  inner === undefined ? `<${tag}${attrs(a)}/>` : `<${tag}${attrs(a)}>${inner}</${tag}>`

// --- shapes -----------------------------------------------------------------

export const rect = (x: number, y: number, w: number, h: number, fill: string, a: Attrs = {}) =>
  el('rect', { x, y, width: w, height: h, fill, ...a })

export const circle = (cx: number, cy: number, r: number, fill: string, a: Attrs = {}) =>
  el('circle', { cx, cy, r, fill, ...a })

export const ellipse = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  a: Attrs = {},
) => el('ellipse', { cx, cy, rx, ry, fill, ...a })

export const poly = (pts: readonly Pt[], fill: string, a: Attrs = {}) =>
  el('polygon', { points: pts.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' '), fill, ...a })

export const path = (d: string, fill: string, a: Attrs = {}) => el('path', { d, fill, ...a })

export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: string,
  width: number,
  a: Attrs = {},
) => el('line', { x1, y1, x2, y2, stroke, 'stroke-width': width, 'stroke-linecap': 'round', ...a })

export const g = (children: readonly string[], a: Attrs = {}) => el('g', a, children.join(''))

/** `n` values from `from`, `step` apart. */
export const range = (n: number, from = 0, step = 1) =>
  Array.from({ length: n }, (_, i) => from + i * step)

/** Deterministic 0–1 noise from an integer, so a scene never changes between runs. */
export function rnd(i: number, salt = 0): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

// --- colour -----------------------------------------------------------------

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** `a` moved `t` of the way to `b`. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgb(a)
  const [br, bg, bb] = rgb(b)
  const ch = (x: number, y: number) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, '0')
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`
}

function toHsl(hex: string): [number, number, number] {
  const [r, g2, b] = rgb(hex).map((v) => v / 255)
  const max = Math.max(r, g2, b)
  const min = Math.min(r, g2, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g2 - b) / d) % 6 : max === g2 ? (b - r) / d + 2 : (r - g2) / d + 4
  return [(h * 60 + 360) % 360, s, l]
}

function fromHsl(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

/**
 * The accent sinking into the dark, `t` of it surviving. Golds and ambers lean
 * toward red as they darken, the way a painter shades yellow: straight to
 * black they go olive, and a card room should be brown.
 */
function shade(accent: string, t: number): string {
  const [h, s, l] = toHsl(accent)
  const warm = h >= 25 && h <= 70 ? (1 - t) * 18 : 0
  return mix(INK, fromHsl(h - warm, s, l), t)
}

export interface Palette {
  /** The venue's accent, untouched. */
  a: string
  /** Accent sinking into the dark: d1 is barely there, d5 is nearly the accent. */
  d1: string
  d2: string
  d3: string
  d4: string
  d5: string
  /** Accent rising to paper: where the light lands. */
  l1: string
  l2: string
  paper: string
  ink: string
  /** The light itself: warm, leaning a little toward the accent. */
  lamp: string
}

export function palette(accent: string): Palette {
  return {
    a: accent,
    d1: shade(accent, 0.1),
    d2: shade(accent, 0.2),
    d3: shade(accent, 0.34),
    d4: shade(accent, 0.52),
    d5: shade(accent, 0.74),
    l1: mix(accent, PAPER, 0.35),
    l2: mix(accent, PAPER, 0.68),
    paper: PAPER,
    ink: INK,
    lamp: mix(LAMP, accent, 0.12),
  }
}

// --- the kit ----------------------------------------------------------------

const SUITS = {
  spade:
    'M0,-.5 C.34,-.16 .5,.04 .5,.2 C.5,.42 .2,.47 .07,.3 L.15,.5 L-.15,.5 L-.07,.3 C-.2,.47 -.5,.42 -.5,.2 C-.5,.04 -.34,-.16 0,-.5 Z',
  heart:
    'M0,.48 C-.5,.1 -.5,-.14 -.5,-.22 C-.5,-.5 -.1,-.56 0,-.26 C.1,-.56 .5,-.5 .5,-.22 C.5,-.14 .5,.1 0,.48 Z',
  diamond: 'M0,-.5 L.38,0 L0,.5 L-.38,0 Z',
  club: 'M0,-.5 A.23,.23 0 1 1 .2,-.08 A.23,.23 0 1 1 .06,.24 L.14,.5 L-.14,.5 L-.06,.24 A.23,.23 0 1 1 -.2,-.08 A.23,.23 0 1 1 0,-.5 Z',
} as const
export type Suit = keyof typeof SUITS

export class Kit {
  readonly c: Palette
  private readonly defs: string[] = []
  private n = 0

  constructor(
    readonly accent: string,
    private readonly prefix: string,
  ) {
    this.c = palette(accent)
  }

  private id(): string {
    this.n += 1
    return `${this.prefix}-${this.n}`
  }

  private stops(stops: readonly Stop[]): string {
    return stops
      .map(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a ?? 1 }))
      .join('')
  }

  /** Linear gradient across the shape's own box. `v` top→bottom, `h` left→right. */
  lin(stops: readonly Stop[], dir: 'v' | 'h' | readonly [number, number, number, number] = 'v') {
    const id = this.id()
    const [x1, y1, x2, y2] = dir === 'v' ? [0, 0, 0, 1] : dir === 'h' ? [0, 0, 1, 0] : dir
    this.defs.push(el('linearGradient', { id, x1, y1, x2, y2 }, this.stops(stops)))
    return `url(#${id})`
  }

  /** Radial gradient across the shape's own box. */
  rad(stops: readonly Stop[], cx = 0.5, cy = 0.5, r = 0.5) {
    const id = this.id()
    this.defs.push(el('radialGradient', { id, cx, cy, r }, this.stops(stops)))
    return `url(#${id})`
  }

  blur(sd: number) {
    const id = this.id()
    this.defs.push(
      el(
        'filter',
        { id, x: '-50%', y: '-50%', width: '200%', height: '200%' },
        el('feGaussianBlur', { stdDeviation: sd }),
      ),
    )
    return `url(#${id})`
  }

  clip(shape: string) {
    const id = this.id()
    this.defs.push(el('clipPath', { id }, shape))
    return `url(#${id})`
  }

  // --- light ---

  /** A soft round glow: a bulb, a moon's halo, a lit doorway's spill. */
  glow(x: number, y: number, r: number, color = this.c.lamp, o = 0.5) {
    return circle(
      x,
      y,
      r,
      this.rad([
        [0, color, o],
        [0.45, color, o * 0.35],
        [1, color, 0],
      ]),
    )
  }

  /** Light pooled on a floor or a table top. */
  pool(x: number, y: number, rx: number, ry: number, color = this.c.lamp, o = 0.4) {
    return ellipse(
      x,
      y,
      rx,
      ry,
      this.rad([
        [0, color, o],
        [0.6, color, o * 0.4],
        [1, color, 0],
      ]),
    )
  }

  /** The cone a lamp cuts through the dark: hard edges, fading as it falls. */
  cone(
    x: number,
    y: number,
    topW: number,
    botY: number,
    botW: number,
    color = this.c.lamp,
    o = 0.3,
  ) {
    return poly(
      [
        [x - topW / 2, y],
        [x + topW / 2, y],
        [x + botW / 2, botY],
        [x - botW / 2, botY],
      ],
      this.lin([
        [0, color, o],
        [0.55, color, o * 0.42],
        [1, color, o * 0.08],
      ]),
    )
  }

  /**
   * A pendant lamp on a cord, with its cone and nothing else. `w` is the shade's
   * width; the cone lands `spread` wide at `floorY`. Shapes: a flat-topped
   * `cone` shade, a round `dome`, or a wide flat `disc`.
   */
  pendant(
    x: number,
    y: number,
    w: number,
    floorY: number,
    spread: number,
    opts: { shape?: 'cone' | 'dome' | 'disc'; o?: number; cord?: number; shade?: string } = {},
  ) {
    const { c } = this
    const shape = opts.shape ?? 'cone'
    const shade = opts.shade ?? c.d4
    const h = shape === 'disc' ? w * 0.16 : shape === 'dome' ? w * 0.46 : w * 0.52
    const top = y - h
    const body =
      shape === 'dome'
        ? path(`M${x - w / 2},${y} A${w / 2},${h} 0 0 1 ${x + w / 2},${y} Z`, shade)
        : poly(
            [
              [x - w * (shape === 'disc' ? 0.4 : 0.14), top],
              [x + w * (shape === 'disc' ? 0.4 : 0.14), top],
              [x + w / 2, y],
              [x - w / 2, y],
            ],
            shade,
          )
    return g([
      this.cone(x, y, w * 0.86, floorY, spread, c.lamp, opts.o ?? 0.3),
      line(x, opts.cord ?? 0, x, top, c.d3, 4, { 'stroke-linecap': 'butt' }),
      rect(x - w * 0.07, top - w * 0.1, w * 0.14, w * 0.12, c.d3),
      this.glow(x, y, w * 1.1, c.lamp, 0.55),
      body,
      // The lit underside of the shade, and the bulb inside it.
      ellipse(x, y, w / 2, w * 0.07, c.lamp),
      ellipse(x, y, w * 0.22, w * 0.045, c.paper),
    ])
  }

  // --- the furniture of a card game ---

  /** A suit pip centred on (x, y), `s` tall. No letters, ever: pips only. */
  suit(suit: Suit, x: number, y: number, s: number, fill: string, a: Attrs = {}) {
    return path(SUITS[suit], fill, {
      transform: `translate(${r2(x)} ${r2(y)}) scale(${r2(s)})`,
      ...a,
    })
  }

  /** An upright playing card centred on (x, y): a face with one pip, or a back. */
  card(
    x: number,
    y: number,
    w: number,
    opts: { rot?: number; suit?: Suit; back?: boolean; pip?: string; fill?: string } = {},
  ) {
    const { c } = this
    const h = w * 1.4
    const r = w * 0.1
    const face = opts.back
      ? [
          rect(-w / 2, -h / 2, w, h, opts.fill ?? c.d5, { rx: r }),
          rect(-w / 2 + w * 0.1, -h / 2 + w * 0.1, w * 0.8, h - w * 0.2, 'none', {
            rx: r * 0.6,
            stroke: c.l1,
            'stroke-width': w * 0.035,
            opacity: 0.7,
          }),
          this.suit('diamond', 0, 0, w * 0.34, c.l1, { opacity: 0.7 }),
        ]
      : [
          rect(-w / 2, -h / 2, w, h, opts.fill ?? c.paper, { rx: r }),
          this.suit(opts.suit ?? 'spade', 0, 0, w * 0.46, opts.pip ?? c.d2),
          this.suit(opts.suit ?? 'spade', -w * 0.3, -h * 0.34, w * 0.15, opts.pip ?? c.d2),
          this.suit(opts.suit ?? 'spade', w * 0.3, h * 0.34, w * 0.15, opts.pip ?? c.d2, {
            transform: `translate(${r2(w * 0.3)} ${r2(h * 0.34)}) scale(${r2(-w * 0.15)})`,
          }),
        ]
    return g(face, { transform: `translate(${r2(x)} ${r2(y)}) rotate(${opts.rot ?? 0})` })
  }

  /** A card lying on a table, seen from our raised seat: squashed, not upright. */
  flatCard(x: number, y: number, w: number, rot = 0, fill = this.c.paper, squash = 0.42) {
    const h = w * 1.4
    return g(
      [
        rect(-w / 2, -h / 2, w, h, fill, { rx: w * 0.1 }),
        ...(fill === this.c.paper
          ? []
          : [
              rect(-w * 0.36, -h / 2 + w * 0.14, w * 0.72, h - w * 0.28, 'none', {
                rx: w * 0.06,
                stroke: this.c.l1,
                'stroke-width': w * 0.05,
                opacity: 0.6,
              }),
            ]),
      ],
      { transform: `translate(${r2(x)} ${r2(y)}) scale(1 ${squash}) rotate(${rot})` },
    )
  }

  /**
   * A stack of chips standing on (x, base), `n` high. Alternating bands with
   * edge marks, a lit top. `rx` is the chip's half-width.
   */
  chips(
    x: number,
    base: number,
    n: number,
    rx: number,
    opts: { a?: string; b?: string; top?: string; mark?: string } = {},
  ) {
    const { c } = this
    const ry = rx * 0.34
    const h = rx * 0.3
    const colA = opts.a ?? c.a
    const colB = opts.b ?? c.d4
    const out: string[] = [
      ellipse(x, base + ry * 0.5, rx * 1.25, ry * 1.1, c.ink, { opacity: 0.45 }),
    ]
    for (let i = 0; i < n; i++) {
      const y = base - i * h
      const col = i % 2 ? colB : colA
      out.push(
        path(
          `M${x - rx},${y - h} L${x - rx},${y} A${rx},${ry} 0 0 0 ${x + rx},${y} L${x + rx},${y - h} Z`,
          col,
        ),
        // Edge marks: the stripes on a chip's rim, catching the light.
        rect(x - rx * 0.16, y - h * 0.9 + ry * 0.95, rx * 0.32, h * 0.8, opts.mark ?? c.paper, {
          opacity: i % 2 ? 0.35 : 0.75,
        }),
        rect(x - rx * 0.82, y - h * 0.9 + ry * 0.5, rx * 0.2, h * 0.8, opts.mark ?? c.paper, {
          opacity: i % 2 ? 0.2 : 0.45,
        }),
        // The shaded side, away from the light.
        path(
          `M${x + rx * 0.45},${y - h} L${x + rx * 0.45},${y + ry * 0.88} A${rx},${ry} 0 0 0 ${x + rx},${y} L${x + rx},${y - h} Z`,
          c.ink,
          { opacity: 0.28 },
        ),
      )
    }
    const topY = base - n * h
    out.push(
      ellipse(x, topY, rx, ry, opts.top ?? c.l1),
      ellipse(x, topY, rx * 0.62, ry * 0.62, 'none', {
        stroke: c.paper,
        'stroke-width': rx * 0.07,
        opacity: 0.55,
      }),
    )
    return g(out)
  }

  /** One chip lying flat. */
  chip(x: number, y: number, rx: number, fill = this.c.a) {
    const ry = rx * 0.38
    return g([
      ellipse(x, y + rx * 0.16, rx, ry, this.c.d2),
      ellipse(x, y, rx, ry, fill),
      ellipse(x, y, rx * 0.62, ry * 0.62, 'none', {
        stroke: this.c.paper,
        'stroke-width': rx * 0.09,
        opacity: 0.6,
      }),
    ])
  }

  /**
   * A round table from our raised seat: a felt top with a rail, on a pedestal.
   * (x, y) is the centre of the top. Things on the table are drawn by the scene.
   */
  roundTable(
    x: number,
    y: number,
    rx: number,
    opts: { ry?: number; legH?: number; felt?: string; rail?: string; lit?: number } = {},
  ) {
    const { c } = this
    const ry = opts.ry ?? rx * 0.3
    const legH = opts.legH ?? rx * 0.75
    const thick = rx * 0.09
    return g([
      // Shadow on the floor, then the pedestal.
      ellipse(x, y + legH + ry * 0.25, rx * 1.05, ry * 0.75, c.ink, { opacity: 0.55 }),
      ellipse(x, y + legH, rx * 0.42, ry * 0.36, c.d2),
      rect(x - rx * 0.09, y + thick, rx * 0.18, legH - thick, c.d2),
      rect(x + rx * 0.02, y + thick, rx * 0.07, legH - thick, c.d1),
      // The apron, the rail, the felt.
      path(
        `M${x - rx},${y} L${x - rx},${y + thick} A${rx},${ry} 0 0 0 ${x + rx},${y + thick} L${x + rx},${y} Z`,
        this.lin(
          [
            [0, c.d3],
            [0.55, c.d2],
            [1, c.d1],
          ],
          'h',
        ),
      ),
      ellipse(x, y, rx, ry, opts.rail ?? c.d4),
      ellipse(x, y, rx * 0.9, ry * 0.86, opts.felt ?? c.d3),
      this.pool(x, y, rx * 0.86, ry * 0.82, c.lamp, opts.lit ?? 0.3),
    ])
  }

  /**
   * A chair seen from the side, facing `dir` (1 = facing right). (x, y) is the
   * floor under the middle of the seat.
   */
  chairSide(x: number, y: number, s: number, dir: 1 | -1, fill = this.c.d3, dark = this.c.d2) {
    const seatY = y - s * 0.46
    return g(
      [
        // Back legs + back, front legs, seat.
        poly(
          [
            [-s * 0.26, -s],
            [-s * 0.19, -s],
            [-s * 0.16, 0],
            [-s * 0.23, 0],
          ],
          dark,
        ),
        rect(-s * 0.27, -s, s * 0.09, s * 0.5, fill, { rx: s * 0.02 }),
        rect(s * 0.17, -s * 0.46, s * 0.06, s * 0.46, dark),
        rect(-s * 0.27, seatY - y - s * 0.03, s * 0.54, s * 0.08, fill, { rx: s * 0.02 }),
      ],
      { transform: `translate(${r2(x)} ${r2(y)}) scale(${dir} 1)` },
    )
  }

  /**
   * A chair seen from behind, pulled up to a table further from us. (x, y) is
   * the floor under it.
   */
  chairBack(x: number, y: number, s: number, fill = this.c.d2, dark = this.c.d1) {
    return g(
      [
        rect(-s * 0.24, -s * 0.44, s * 0.05, s * 0.44, dark),
        rect(s * 0.19, -s * 0.44, s * 0.05, s * 0.44, dark),
        rect(-s * 0.27, -s * 0.5, s * 0.54, s * 0.09, dark, { rx: s * 0.02 }),
        rect(-s * 0.25, -s, s * 0.5, s * 0.5, fill, { rx: s * 0.06 }),
        rect(-s * 0.17, -s * 0.92, s * 0.34, s * 0.3, dark, { rx: s * 0.03, opacity: 0.6 }),
      ],
      { transform: `translate(${r2(x)} ${r2(y)})` },
    )
  }

  // --- buildings ---

  /**
   * A lit window: warm glass, dark glazing bars, a little light leaking out.
   * `arch` rounds the head. `lit: false` leaves the glass dark.
   */
  window(
    x: number,
    y: number,
    w: number,
    h: number,
    opts: {
      cols?: number
      rows?: number
      arch?: boolean
      lit?: boolean
      bar?: string
      glow?: number
    } = {},
  ) {
    const { c } = this
    const lit = opts.lit ?? true
    const cols = opts.cols ?? 2
    const rows = opts.rows ?? 2
    const bar = opts.bar ?? c.d2
    const t = Math.max(3, w * 0.045)
    const shape = (fill: string, a: Attrs = {}) =>
      opts.arch
        ? path(
            `M${x},${y + h} L${x},${y + w / 2} A${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2} L${x + w},${y + h} Z`,
            fill,
            a,
          )
        : rect(x, y, w, h, fill, a)
    return g([
      ...(lit
        ? [this.glow(x + w / 2, y + h / 2, Math.max(w, h) * (opts.glow ?? 1), c.lamp, 0.22)]
        : []),
      shape(
        lit
          ? this.lin([
              [0, c.paper],
              [0.35, c.lamp],
              [1, mix(c.lamp, c.a, 0.3)],
            ])
          : c.d1,
      ),
      ...range(cols - 1, 1).map((i) => rect(x + (w * i) / cols - t / 2, y, t, h, bar)),
      ...range(rows - 1, 1).map((i) => rect(x, y + (h * i) / rows - t / 2, w, t, bar)),
      shape('none', { stroke: bar, 'stroke-width': t * 1.4 }),
    ])
  }

  /** A five-pointed star centred on (x, y). */
  star(x: number, y: number, r: number, fill: string, a: Attrs = {}) {
    const pts = range(10).map((i): Pt => {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5
      const rad = i % 2 ? r * 0.42 : r
      return [x + Math.cos(ang) * rad, y + Math.sin(ang) * rad]
    })
    return poly(pts, fill, a)
  }

  /** A row of marquee bulbs between two points, each with its own small halo. */
  bulbs(x1: number, y1: number, x2: number, y2: number, n: number, r = 5, sag = 0) {
    const { c } = this
    return g(
      range(n).map((i) => {
        const t = n === 1 ? 0.5 : i / (n - 1)
        const x = x1 + (x2 - x1) * t
        const y = y1 + (y2 - y1) * t + sag * 4 * t * (1 - t)
        return g([circle(x, y, r * 2.6, c.lamp, { opacity: 0.16 }), circle(x, y, r, c.paper)])
      }),
    )
  }

  /**
   * A band of city: towers standing on `base`, between `x1` and `x2`, in one
   * tone, some windows lit. Layer two or three for depth, far tone first.
   */
  skyline(
    x1: number,
    x2: number,
    base: number,
    opts: {
      minH: number
      maxH: number
      w: number
      fill: string
      salt: number
      lit?: number
      win?: string
    },
  ) {
    const { c } = this
    const out: string[] = []
    let x = x1
    let i = 0
    while (x < x2) {
      const w = opts.w * (0.6 + rnd(i, opts.salt) * 0.9)
      const h = opts.minH + rnd(i, opts.salt + 1) * (opts.maxH - opts.minH)
      out.push(rect(x, base - h, w, h, opts.fill))
      if (rnd(i, opts.salt + 2) > 0.62) {
        out.push(rect(x + w * 0.42, base - h - h * 0.12, w * 0.16, h * 0.12, opts.fill))
        out.push(
          line(x + w / 2, base - h - h * 0.12, x + w / 2, base - h - h * 0.3, opts.fill, 2.5),
        )
      }
      const cols = Math.max(2, Math.floor(w / 13))
      const rows = Math.floor(h / 17)
      for (let r = 0; r < rows; r++) {
        for (let cl = 0; cl < cols; cl++) {
          if (rnd(i * 97 + r * 13 + cl, opts.salt + 3) < (opts.lit ?? 0.3)) {
            out.push(
              rect(
                x + 5 + (cl * (w - 10)) / cols,
                base - h + 9 + r * 17,
                (w - 10) / cols - 4,
                7,
                opts.win ?? c.l2,
                {
                  opacity: 0.35 + rnd(i + r + cl, opts.salt + 4) * 0.6,
                },
              ),
            )
          }
        }
      }
      x += w + 3 + rnd(i, opts.salt + 5) * 10
      i += 1
    }
    return g(out)
  }

  // --- the room ---

  /**
   * The ground every scene stands on: a floor below `horizon` that lifts a
   * little out of the dark toward the middle, and a wall above it that barely
   * does. Scenes that are outdoors pass their own sky instead of a wall.
   */
  room(horizon: number, opts: { wall?: string; floor?: string } = {}) {
    const { c } = this
    return g([
      rect(0, 0, SIZE, horizon, opts.wall ?? c.d1),
      rect(
        0,
        0,
        SIZE,
        horizon,
        this.rad(
          [
            [0, c.a, 0.1],
            [1, c.a, 0],
          ],
          0.5,
          0.62,
          0.62,
        ),
      ),
      rect(0, horizon, SIZE, SIZE - horizon, opts.floor ?? c.d2),
      rect(
        0,
        horizon,
        SIZE,
        SIZE - horizon,
        this.lin([
          [0, c.ink, 0.1],
          [1, c.ink, 0.75],
        ]),
      ),
      rect(0, horizon - 2, SIZE, 4, c.ink, { opacity: 0.5 }),
    ])
  }

  /** A night sky: ink at the top, the accent rising faintly from the horizon. */
  sky(horizon: number, o = 0.42) {
    const { c } = this
    return g([
      rect(0, 0, SIZE, horizon, c.ink),
      rect(
        0,
        0,
        SIZE,
        horizon,
        this.lin([
          [0, c.d1, 0],
          [0.55, c.d2, o * 0.5],
          [1, c.d4, o],
        ]),
      ),
    ])
  }

  /** A scatter of stars above `maxY`. */
  stars(n: number, maxY: number, salt = 1) {
    return g(
      range(n).map((i) =>
        circle(
          40 + rnd(i, salt) * 920,
          30 + rnd(i, salt + 1) * (maxY - 30),
          0.8 + rnd(i, salt + 2) * 1.6,
          this.c.paper,
          { opacity: 0.25 + rnd(i, salt + 3) * 0.5 },
        ),
      ),
    )
  }

  /** The whole document. Every scene ends the same way: the dark closes in. */
  svg(layers: readonly string[]): string {
    const vignette = rect(
      0,
      0,
      SIZE,
      SIZE,
      this.rad(
        [
          [0, INK, 0],
          [0.62, INK, 0],
          [0.86, INK, 0.55],
          [1, INK, 0.92],
        ],
        0.5,
        0.5,
        0.74,
      ),
    )
    const body = [rect(0, 0, SIZE, SIZE, INK), ...layers, vignette].join('\n')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}"><defs>${this.defs.join('')}</defs>\n${body}\n</svg>`
  }
}

/** A scene: given the kit for its accent, the layers back to front. */
export type SceneFn = (k: Kit) => string[]
