// The models beside the road (components/road), drawn in isometric 3D: boxes,
// cylinders and cones in one accent and two darker tones of it, lit warm.
//
//   pnpm art:road                 write public/road/*.svg and their sizes
//   pnpm art:road --out /tmp/x    write the pictures somewhere else to look
//
// A model is a list of solids, drawn back to front. x runs down to the right,
// y down to the left, z up; the floor is about 120 across, and its middle is
// the origin. `src/components/road/art.ts` says where that origin falls in each
// picture, so the road can stand a model on a spot.
//
// Deterministic, like the paintings: a diff in a picture is a diff here.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const outArg = process.argv.indexOf('--out')
const OUT = outArg === -1 ? path.join(ROOT, 'public/road') : path.resolve(process.argv[outArg + 1])

type N = number
type C = string
type P3 = [N, N, N]
const hx = (h: C) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: C, b: C, t: N) =>
  '#' +
  hx(a)
    .map((v, i) =>
      Math.round(v + (hx(b)[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
const dk = (c: C, t: N) => mix(c, '#07070a', t),
  lt = (c: C, t: N) => mix(c, '#fff6e0', t)
const WARM = '#ffe9b0',
  INK = '#101015',
  IVORY = '#f4efe1'
let out: string[] = []
let bb: [N, N, N, N] = [0, 0, 0, 0]
const r1 = (n: N) => Math.round(n * 10) / 10
const P = (x: N, y: N, z: N): [N, N] => {
  const p: [N, N] = [(x - y) * 0.866, (x + y) * 0.5 - z]
  bb = [Math.min(bb[0], p[0]), Math.min(bb[1], p[1]), Math.max(bb[2], p[0]), Math.max(bb[3], p[1])]
  return p
}
const poly = (pts: P3[], f: C, o = 1) =>
  out.push(
    `<path d="M${pts
      .map((p) =>
        P(...p)
          .map(r1)
          .join(' '),
      )
      .join(
        'L',
      )}Z" fill="${f}"${o < 1 ? ` opacity="${o}"` : ` stroke="${f}" stroke-width=".8" stroke-linejoin="round"`}/>`,
  )
// box at corner x,y,z sized w (x), d (y), h (z)
const box = (x: N, y: N, z: N, w: N, d: N, h: N, c: C, t?: C) => {
  const X = x + w,
    Y = y + d,
    Z = z + h
  poly(
    [
      [x, Y, z],
      [X, Y, z],
      [X, Y, Z],
      [x, Y, Z],
    ],
    dk(c, 0.28),
  )
  poly(
    [
      [X, y, z],
      [X, Y, z],
      [X, Y, Z],
      [X, y, Z],
    ],
    dk(c, 0.55),
  )
  poly(
    [
      [x, y, Z],
      [X, y, Z],
      [X, Y, Z],
      [x, Y, Z],
    ],
    t ?? lt(c, 0.12),
  )
}
// 2D drawing on a face: L (front-left, at y), R (front-right, at x), T (top, at z). origin = bottom-left of the face as seen; v is up
type Plane = 'L' | 'R' | 'T'
const face = (pl: Plane, x: N, y: N, z: N, s: string) => {
  const [a, b] = P(x, y, z)
  const m = { L: '.866 .5 0 -1', R: '.866 -.5 0 -1', T: '.866 .5 -.866 .5' }[pl]
  out.push(`<g transform="matrix(${m} ${r1(a)} ${r1(b)})">${s}</g>`)
}
const rect = (x: N, y: N, w: N, h: N, f: C, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" rx="${r}"/>`
const grid = (
  nx: N,
  ny: N,
  w: N,
  h: N,
  gx: N,
  gy: N,
  f: C,
  x0 = 0,
  y0 = 0,
  skip: (i: N, j: N) => boolean = () => false,
) => {
  let s = ''
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      s += rect(x0 + i * gx, y0 + j * gy, w, h, skip(i, j) ? '#1a1a24' : f, 0.6)
  return s
}
const ell = (x: N, y: N, z: N, r: N, f: C, o = 1) => {
  const [a, b] = P(x, y, z)
  P(x - r, y + r, z)
  P(x + r, y - r, z)
  out.push(
    `<ellipse cx="${r1(a)}" cy="${r1(b)}" rx="${r1(r * 1.2247)}" ry="${r1(r * 0.7071)}" fill="${f}" opacity="${o}"/>`,
  )
}
const ext = (a: N, b: N, rx: N, ry: N) => {
  bb = [
    Math.min(bb[0], a - rx),
    Math.min(bb[1], b - ry),
    Math.max(bb[2], a + rx),
    Math.max(bb[3], b + ry),
  ]
}
const cyl = (x: N, y: N, z: N, r: N, h: N, c: C, t?: C) => {
  const [a, b] = P(x, y, z),
    rx = r * 1.2247,
    ry = r * 0.7071
  ext(a, b, rx, ry)
  ext(a, b - h, rx, ry)
  out.push(
    `<path d="M${r1(a - rx)} ${r1(b - h)}V${r1(b)}A${r1(rx)} ${r1(ry)} 0 0 0 ${r1(a + rx)} ${r1(b)}V${r1(b - h)}Z" fill="${dk(c, 0.38)}"/><path d="M${r1(a + rx * 0.25)} ${r1(b - h)}V${r1(b + ry * 0.968)}A${r1(rx)} ${r1(ry)} 0 0 0 ${r1(a + rx)} ${r1(b)}V${r1(b - h)}Z" fill="${dk(c, 0.55)}"/>`,
  )
  ell(x, y, z + h, r, t ?? lt(c, 0.1))
}
const cone = (x: N, y: N, z: N, r: N, h: N, c: C) => {
  const [a, b] = P(x, y, z),
    rx = r * 1.2247,
    ry = r * 0.7071
  ext(a, b, rx, ry)
  P(x, y, z + h)
  out.push(
    `<path d="M${r1(a - rx)} ${r1(b)}L${r1(a)} ${r1(b - h)}L${r1(a + rx)} ${r1(b)}A${r1(rx)} ${r1(ry)} 0 0 1 ${r1(a - rx)} ${r1(b)}Z" fill="${dk(c, 0.25)}"/><path d="M${r1(a + rx * 0.15)} ${r1(b + ry * 0.98)}L${r1(a)} ${r1(b - h)}L${r1(a + rx)} ${r1(b)}A${r1(rx)} ${r1(ry)} 0 0 1 ${r1(a + rx * 0.15)} ${r1(b + ry * 0.98)}Z" fill="${dk(c, 0.5)}"/>`,
  )
}
const ball = (x: N, y: N, z: N, r: N, c: C) => {
  const [a, b] = P(x, y, z)
  bb[1] = Math.min(bb[1], b - 2 * r)
  out.push(
    `<circle cx="${r1(a)}" cy="${r1(b - r)}" r="${r}" fill="${dk(c, 0.3)}"/><circle cx="${r1(a - r * 0.18)}" cy="${r1(b - r * 1.18)}" r="${r1(r * 0.76)}" fill="${c}"/>`,
  )
}
const line = (a: P3, b: P3, c: C, w = 1.5) => {
  const p = P(...a),
    q = P(...b)
  out.push(
    `<path d="M${p.map(r1).join(' ')}L${q.map(r1).join(' ')}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`,
  )
}
let gid = 0
const glow = (x: N, y: N, z: N, r: N, c: C = WARM, o = 0.5) => {
  const [a, b] = P(x, y, z)
  ext(a, b, r, r)
  const id = 'g' + gid++
  out.push(
    `<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><circle cx="${r1(a)}" cy="${r1(b)}" r="${r}" fill="url(#${id})"/>`,
  )
}
const pool = (x: N, y: N, z: N, r: N, c: C = WARM, o = 0.35) => {
  const id = 'g' + gid++
  const [a, b] = P(x, y, z)
  ext(a, b, r * 1.2247, r * 0.7071)
  out.push(
    `<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><ellipse cx="${r1(a)}" cy="${r1(b)}" rx="${r * 1.2247}" ry="${r * 0.7071}" fill="url(#${id})"/>`,
  )
}
const gable = (x: N, y: N, z: N, w: N, d: N, h: N, c: C) => {
  // ridge runs along y
  const m = x + w / 2,
    Y = y + d
  poly(
    [
      [x, y, z],
      [m, y, z + h],
      [m, Y, z + h],
      [x, Y, z],
    ],
    lt(c, 0.05),
  )
  poly(
    [
      [x, Y, z],
      [x + w, Y, z],
      [m, Y, z + h],
    ],
    dk(c, 0.3),
  )
  poly(
    [
      [x + w, y, z],
      [x + w, Y, z],
      [m, Y, z + h],
      [m, y, z + h],
    ],
    dk(c, 0.45),
  )
}
const SP =
  'M0 9C-3 5-8 3-8-1.500-8-4-6-6-4-6c1.500 0 2.500.7 3.200 1.700C-1-6.500-1.800-8-3-9.500H3C1.800-8 1-6.500.8-4.300 1.500-5.300 2.500-6 4-6 6-6 8-4 8-1.500 8 3 3 5 0 9Z'
const HE =
  'M0-9C-3-5-8.500-2-8.500 3.500-8.500 6.500-6.500 8.500-4 8.500-2 8.500-.8 7.500 0 6 .8 7.500 2 8.500 4 8.500 6.500 8.500 8.500 6.500 8.500 3.500 8.500-2 3-5 0-9Z'
const DI = 'M0-10L7 0 0 10-7 0Z'
const CL =
  'M-3-9.500H3C1.700-7.500 1-6 .8-4 1.700-5 3-5.600 4.300-5.600 6.700-5.600 8.300-3.800 8.300-1.600 8.300.7 6.500 2.500 4 2.500 3.700 2.500 3.500 2.500 3.200 2.400 3.800 3.200 4.100 4 4.100 5 4.100 7.300 2.200 9 0 9S-4.100 7.300-4.100 5C-4.100 4-3.800 3.200-3.200 2.400-3.500 2.500-3.700 2.500-4 2.500-6.500 2.500-8.300.7-8.300-1.600-8.300-3.800-6.700-5.600-4.300-5.600-3-5.600-1.700-5-.8-4-1-6-1.700-7.500-3-9.500Z'
const suit = (d: string, x: N, y: N, s: N, f: C) =>
  `<path d="${d}" transform="translate(${x} ${y}) scale(${s})" fill="${f}"/>`
const STAR = (x: N, y: N, s: N, f: C) =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="${f}" d="M0 10L2.400 3.300 9.500 3.100 3.800-1.200 5.900-8.100 0-4-5.900-8.100-3.800-1.200-9.500 3.100-2.400 3.300Z"/>`
const stack = (x: N, y: N, z: N, n: N, c: C, r = 5) => {
  for (let i = 0; i < n; i++) cyl(x, y, z + i * 2.6, r, 2.3, i % 2 ? IVORY : c)
}
const ground = (c: C, s = 62, t?: C) => {
  box(-s, -s, -12, 2 * s, 2 * s, 12, dk(c, 0.62), t ?? dk(c, 0.66))
}
const bush = (x: N, y: N, r: N, c: C = '#3a8f5f') => {
  ball(x, y, 0, r, dk(c, 0.35))
}
const pine = (x: N, y: N, s = 1, c: C = '#2f7d5b') => {
  cyl(x, y, 0, 2 * s, 6 * s, '#6b4a35')
  cone(x, y, 5 * s, 11 * s, 18 * s, dk(c, 0.1))
  cone(x, y, 14 * s, 8.5 * s, 16 * s, c)
  cone(x, y, 23 * s, 6 * s, 13 * s, lt(c, 0.08))
}
const palm = (x: N, y: N, s = 1, c: C = '#3f9a63') => {
  for (let i = 0; i < 5; i++)
    cyl(x + i * 0.5 * s, y, i * 8 * s, 2.2 * s - i * 0.2, 8 * s, '#8a6242')
  const [a, b] = P(x + 2.5 * s, y, 40 * s)
  P(x, y, 56 * s)
  ext(a, b, 29 * s, 17 * s)
  let g = ''
  for (const [q, f] of [
    [-160, 0.35],
    [-20, 0.45],
    [-120, 0.2],
    [-60, 0.3],
    [170, 0.1],
    [10, 0.2],
  ])
    g += `<path transform="rotate(${q}) scale(${s})" d="M0 0Q12-9 27 3 12-1 0 0Z" fill="${dk(c, f)}"/>`
  out.push(`<g transform="translate(${r1(a)} ${r1(b)})">${g}</g>`)
}
const lamp = (x: N, y: N, h = 38, c: C = '#4a4c5a') => {
  pool(x, y, 0, 20, WARM, 0.3)
  cyl(x, y, 0, 2.5, 2, c)
  cyl(x, y, 2, 1, h, c)
  ball(x, y, h + 1, 4.5, WARM)
  glow(x, y, h + 5, 20, WARM, 0.45)
}
const hang = (x: N, y: N, z: N, c: C, r = 13) => {
  line([x, y, z + 14], [x, y, z + 50], '#4a4c5a', 1.2)
  glow(x, y, z, 34, WARM, 0.45)
  cone(x, y, z, r, 15, c)
  ell(x, y, z, r * 0.9, WARM)
}
const room = (c: C, s = 62, h = 58) => {
  // cut-away room: floor and two back walls
  ground(c, s, dk(c, 0.58))
  poly(
    [
      [-s, -s, 0],
      [s, -s, 0],
      [s, -s, h],
      [-s, -s, h],
    ],
    dk(c, 0.62),
  )
  poly(
    [
      [-s, -s, 0],
      [-s, s, 0],
      [-s, s, h],
      [-s, -s, h],
    ],
    dk(c, 0.5),
  )
  poly(
    [
      [-s, -s, h],
      [s, -s, h],
      [s, -s - 5, h],
      [-s - 5, -s - 5, h],
      [-s - 5, s, h],
      [-s, s, h],
    ],
    dk(c, 0.25),
  )
  poly(
    [
      [-s, s, 0],
      [-s - 5, s, 0],
      [-s - 5, s, h],
      [-s, s, h],
    ],
    dk(c, 0.35),
  )
  poly(
    [
      [s, -s, 0],
      [s, -s - 5, 0],
      [s, -s - 5, h],
      [s, -s, h],
    ],
    dk(c, 0.72),
  )
}
const chair = (x: N, y: N, c: C, back?: 'x' | 'y') => {
  box(x - 5, y - 5, 0, 10, 10, 11, dk(c, 0.35))
  if (back === 'x') box(x - 7, y - 5, 0, 2.5, 10, 24, dk(c, 0.25))
  if (back === 'y') box(x - 5, y - 7, 0, 10, 2.5, 24, dk(c, 0.25))
}
const table = (x: N, y: N, r: N, c: C, felt: C, z = 14) => {
  pool(x, y, 0, r * 1.7, '#000000', 0.5)
  cyl(x, y, 0, r * 0.3, z, dk(c, 0.3))
  cyl(x, y, z, r, 4, c)
  ell(x, y, z + 4, r * 0.84, felt)
}
const card = (pl: Plane, x: N, y: N, z: N, w: N, h: N, s: string, f: C, r = 'A') =>
  face(
    pl,
    x,
    y,
    z,
    rect(0, 0, w, h, '#fafafa', w * 0.1) +
      suit(s, w / 2, h * 0.42, w / 30, f) +
      `<text transform="translate(${w * 0.1} ${h * 0.78}) scale(1 -1)" font-family="Arial,sans-serif" font-weight="700" font-size="${w * 0.28}" fill="${f}">${r}</text>`,
  )

const S: Record<string, () => void> = {
  garage() {
    const c = '#7C8CF0'
    ground(c)
    pool(0, 45, 0, 46, WARM, 0.55)
    box(-44, -46, 0, 66, 62, 38, c)
    gable(-49, -50, 38, 76, 70, 24, dk(c, 0.12))
    face(
      'L',
      -36,
      16,
      0,
      rect(0, 0, 50, 30, WARM, 1) +
        rect(0, 24, 50, 6, dk(c, 0.3)) +
        rect(0, 20, 50, 2.5, dk(c, 0.3)) +
        rect(14, 0, 3, 10, INK) +
        rect(33, 0, 3, 10, INK) +
        rect(9, 10, 32, 3, INK) +
        rect(4, 0, 3, 15, INK) +
        rect(43, 0, 3, 15, INK),
    )
    face(
      'R',
      22,
      0,
      14,
      rect(0, 0, 14, 14, WARM, 1) +
        rect(6.3, 0, 1.4, 14, dk(c, 0.5)) +
        rect(0, 6.3, 14, 1.4, dk(c, 0.5)),
    )
    cyl(38, -6, 0, 6, 13, '#6f7488')
    cyl(38, -6, 13, 6.8, 2, '#8b90a6')
    pine(46, -40, 0.95)
    stack(44, 34, 0, 4, c, 6)
    bush(-52, 40, 7)
  },
  pub() {
    const c = '#5AA9E6'
    ground(c)
    pool(-10, 40, 0, 44, WARM, 0.4)
    box(-46, -44, 0, 76, 54, 56, c)
    box(-50, -48, 56, 84, 62, 5, dk(c, 0.35))
    box(-36, -34, 61, 11, 11, 15, dk(c, 0.3))
    box(8, -34, 61, 11, 11, 15, dk(c, 0.3))
    face(
      'L',
      -46,
      10,
      0,
      rect(5, 5, 24, 17, WARM, 1) +
        rect(33, 0, 13, 23, dk(c, 0.65), 1) +
        rect(36, 10, 7, 10, WARM, 1) +
        rect(50, 5, 22, 17, WARM, 1) +
        rect(8, 34, 13, 14, WARM, 1) +
        rect(33, 34, 13, 14, '#1a2433', 1) +
        rect(56, 34, 13, 14, WARM, 1),
    )
    box(-48, 10, 25, 80, 7, 5, lt(c, 0.25))
    face('L', -48, 17, 25, suit(CL, 40, 2.6, 0.2, '#fff'))
    face(
      'R',
      30,
      2,
      0,
      rect(6, 30, 13, 15, WARM, 1) +
        rect(28, 30, 13, 15, WARM, 1) +
        rect(6, 7, 13, 15, '#1a2433', 1) +
        rect(28, 7, 13, 15, WARM, 1),
    )
    line([30, 14, 50], [30, 32, 50], '#8fa6bd', 2)
    face('R', 31, 32, 30, rect(0, 0, 14, 17, lt(c, 0.1), 2) + suit(SP, 7, 8, 0.55, '#fff'))
    cyl(-46, 32, 0, 7, 15, '#9a6a42')
    cyl(-34, 40, 0, 6, 13, '#8a5c38')
    box(6, 36, 0, 24, 10, 9, '#8a5c38')
    lamp(50, -30, 40)
  },
  // Not a place on the road but the way back to it: the freeroll, for a player
  // who cannot cover the Garage.
  kitchen() {
    const c = '#64B98C'
    room(c)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++)
        if ((i + j) % 2)
          face('T', -62 + i * 20.66, -62 + j * 20.66, 0.2, rect(0, 0, 20.66, 20.66, dk(c, 0.68)))
    face(
      'R',
      -62,
      44,
      26,
      rect(-3, -3, 40, 30, dk(c, 0.15), 1) +
        rect(0, 0, 34, 24, '#1b2340') +
        `<circle cx="25" cy="16" r="4" fill="${IVORY}"/>` +
        rect(16, 0, 2, 24, dk(c, 0.15)) +
        rect(0, 11, 34, 2, dk(c, 0.15)),
    )
    // The worktop, along the far wall, and the cupboards over it.
    box(-58, -60, 0, 114, 18, 24, dk(c, 0.12))
    box(-60, -61, 24, 118, 21, 3, lt(c, 0.5))
    for (const x of [-34, -11, 12, 35]) line([x, -41.8, 2], [x, -41.8, 22], dk(c, 0.55), 1)
    for (const x of [-38, -30, 8, 16]) ball(x, -41, 16, 1.1, lt(c, 0.6))
    for (const x of [-20, 20]) {
      box(x, -61, 40, 36, 10, 16, dk(c, 0.05))
      line([x + 18, -50.8, 41], [x + 18, -50.8, 55], dk(c, 0.5), 1)
    }
    cyl(-44, -50, 27, 5.5, 9, '#c9574f')
    ball(-44, -50, 37.5, 1.6, INK)
    box(28, -56, 27, 15, 9, 8, '#b9bec9')
    box(31, -53.5, 35, 9, 3, 3, '#d99a55')
    chair(-34, 12, '#a8794d', 'x')
    chair(8, -22, '#a8794d', 'y')
    table(8, 14, 27, '#a8794d', '#d8b98a', 17)
    cyl(-6, 6, 21, 3, 5, '#fafafa', '#5b3a24')
    cyl(24, 8, 21, 3, 5, '#7C8CF0', '#5b3a24')
    face('T', 2, 12, 21.4, rect(0, 0, 7, 10, '#fafafa', 1))
    face('T', 11, 14, 21.4, rect(0, 0, 7, 10, '#fafafa', 1))
    stack(2, 32, 21, 3, c, 4)
    stack(20, 26, 21, 2, '#F0574E', 4)
    hang(8, 14, 66, c, 15)
  },
  poolhall() {
    const c = '#4FB477'
    room(c)
    face(
      'R',
      -62,
      10,
      20,
      [0, 7, 14, 21].map((i) => rect(i, 0, 1.6, 32, lt(c, 0.35))).join('') +
        rect(-3, 6, 28, 2, dk(c, 0.2)),
    )
    face(
      'L',
      -20,
      -62,
      26,
      rect(0, 0, 52, 24, dk(c, 0.35), 2) +
        `<path d="M14 5H34L24 20Z" fill="none" stroke="${lt(c, 0.3)}" stroke-width="2"/>`,
    )
    pool(6, 8, 0, 66, '#000000', 0.45)
    for (const [x, y] of [
      [-32, -14],
      [40, -14],
      [-32, 28],
      [40, 28],
    ])
      box(x - 3, y - 3, 0, 7, 7, 18, dk('#7a4b2c', 0.15))
    box(-38, -20, 18, 88, 56, 7, '#8a5733')
    box(-32, -14, 25, 76, 44, 0.6, c, lt(c, 0.08))
    for (const [x, y] of [
      [-33, -15],
      [6, -16],
      [45, -15],
      [-33, 31],
      [6, 32],
      [45, 31],
    ])
      ell(x, y, 25.6, 3.6, INK)
    line([-30, 40, 31], [14, 12, 28], '#e8c792', 2.4)
    ball(18, 9, 25.6, 3.2, '#fafafa')
    ball(30, 4, 25.6, 3.2, '#F0574E')
    ball(33, 11, 25.6, 3.2, '#E8B923')
    ball(26, 14, 25.6, 3.2, '#3d6fc4')
    hang(6, 8, 68, c, 15)
  },
  cardroom() {
    const c = '#E0A458'
    room(c)
    face(
      'L',
      -50,
      -62,
      12,
      rect(0, 0, 24, 38, dk(c, 0.45), 1) +
        rect(34, 0, 24, 38, dk(c, 0.45), 1) +
        rect(68, 0, 24, 38, dk(c, 0.45), 1),
    )
    face(
      'R',
      -62,
      48,
      12,
      rect(0, 0, 24, 38, dk(c, 0.35), 1) +
        rect(34, 0, 24, 38, dk(c, 0.35), 1) +
        rect(68, 0, 24, 38, dk(c, 0.35), 1),
    )
    pool(0, 0, 0, 60, lt(c, 0.1), 0.22)
    chair(-34, 0, c, 'x')
    chair(0, -34, c, 'y')
    table(0, 0, 31, '#8a5733', dk('#4FB477', 0.35))
    stack(-15, 6, 18, 5, c)
    stack(-4, -16, 18, 7, '#c9574f')
    stack(18, -6, 18, 4, c)
    for (let i = 0; i < 5; i++)
      face('T', -9 + i * 5.5, 8 - i * 0.3, 18.4, rect(0, 0, 4.4, 6.5, '#fafafa', 0.7))
    chair(36, 10, c)
    chair(8, 38, c)
    hang(0, 0, 66, c, 16)
  },
  casino() {
    const c = '#D9534F'
    ground(c)
    pool(-6, 46, 0, 42, WARM, 0.45)
    box(-44, -48, 0, 82, 58, 60, c)
    box(-38, -42, 60, 70, 46, 8, dk(c, 0.2))
    face(
      'L',
      -44,
      10,
      0,
      grid(5, 2, 8, 9, 15, 15, WARM, 8, 32, (i, j) => (i * 3 + j) % 4 === 1) +
        rect(20, 0, 42, 20, WARM, 1) +
        [30, 41, 52].map((x) => rect(x - 0.7, 0, 1.4, 20, dk(c, 0.5))).join(''),
    )
    face(
      'R',
      38,
      10,
      0,
      grid(3, 3, 9, 9, 17, 16, WARM, 7, 9, (i, j) => (i + j) % 3 === 1),
    )
    poly(
      [
        [-30, 10, 0],
        [18, 10, 0],
        [26, 60, 0],
        [-38, 60, 0],
      ],
      lt(c, 0.05),
    )
    box(-34, 10, 23, 62, 16, 5, lt(c, 0.1))
    for (let i = 0; i < 9; i++) {
      const [a, b] = P(-31 + i * 7, 26.5, 25.5)
      out.push(`<circle cx="${r1(a)}" cy="${r1(b)}" r="1.500" fill="${WARM}"/>`)
    }
    box(-58, -2, 0, 13, 13, 84, dk(c, 0.25))
    face(
      'L',
      -58,
      11,
      18,
      [SP, HE, CL, DI].map((d, i) => suit(d, 6.5, 8 + i * 16, 0.55, '#fff')).join(''),
    )
    glow(-51, 10, 52, 44, c, 0.28)
    for (const x of [-42, 32])
      for (const y of [34, 54]) {
        cyl(x, y, 0, 1.3, 11, '#e6b64c')
        ball(x, y, 10, 2.2, '#f2cf73')
      }
    line([-42, 34, 9], [-42, 54, 9], c, 2)
    line([32, 34, 9], [32, 54, 9], c, 2)
    palm(52, -8, 0.9)
  },
  riverboat() {
    const c = '#17A2B8'
    ground(c, 66, dk(c, 0.5))
    for (const [x, y, l] of [
      [-50, 48, 26],
      [-10, 56, 34],
      [30, 46, 22],
      [-56, 20, 16],
      [40, 58, 18],
      [46, -50, 16],
    ])
      line([x, y, 0], [x + l, y, 0], lt(c, 0.2), 1.3)
    pool(0, 10, 0, 62, '#000000', 0.4)
    poly(
      [
        [-62, 2, 0],
        [-50, -14, 0],
        [46, -14, 0],
        [46, 20, 0],
        [-50, 20, 0],
      ],
      dk(c, 0.6),
    )
    poly(
      [
        [-64, 3, 13],
        [-50, 20, 13],
        [-50, 20, 0],
        [-60, 3, 0],
      ],
      IVORY,
    )
    poly(
      [
        [-50, 20, 0],
        [46, 20, 0],
        [46, 20, 13],
        [-50, 20, 13],
      ],
      dk(IVORY, 0.12),
    )
    poly(
      [
        [46, -14, 0],
        [46, 20, 0],
        [46, 20, 13],
        [46, -14, 13],
      ],
      dk(IVORY, 0.4),
    )
    poly(
      [
        [-64, 3, 13],
        [-50, -14, 13],
        [46, -14, 13],
        [46, 20, 13],
        [-50, 20, 13],
      ],
      lt(c, 0.15),
    )
    face('L', -50, 20, 3, rect(0, 0, 96, 2.5, c))
    box(-36, -9, 13, 72, 24, 15, IVORY)
    face('L', -36, 15, 13, grid(8, 1, 5, 9, 8.7, 9, WARM, 3.5, 2.5))
    box(-40, -12, 28, 80, 30, 2.5, c)
    box(-28, -7, 30.5, 56, 20, 14, IVORY)
    face('L', -28, 13, 30.5, grid(6, 1, 5, 8.5, 9, 9, WARM, 3, 2.5))
    box(-31, -10, 44.5, 62, 26, 2.5, c)
    box(-20, -3, 47, 24, 13, 12, IVORY)
    face('L', -20, 10, 47, grid(3, 1, 5, 6.5, 7, 9, WARM, 2, 3))
    box(-23, -5, 59, 30, 17, 2.5, c)
    cyl(14, 0, 47, 3.5, 34, dk(c, 0.1))
    cyl(14, 0, 78, 4.3, 4, '#1b1b22')
    cyl(24, 0, 47, 3.5, 34, dk(c, 0.1))
    cyl(24, 0, 78, 4.3, 4, '#1b1b22')
    ball(13, -4, 90, 5, '#3d4450')
    ball(8, -10, 101, 7, '#353b46')
    face(
      'R',
      50,
      19,
      -3,
      `<circle cx="17" cy="17" r="17" fill="${dk('#F0574E', 0.15)}"/><circle cx="17" cy="17" r="12" fill="${dk(c, 0.55)}"/>` +
        [0, 45, 90, 135]
          .map(
            (a) =>
              `<rect x="0" y="15.800" width="34" height="2.400" fill="#F0574E" transform="rotate(${a} 17 17)"/>`,
          )
          .join(''),
    )
    glow(0, 16, 30, 56, WARM, 0.16)
  },
  penthouse() {
    const c = '#C049D4'
    ground(c)
    const tw = (x: N, y: N, w: N, d: N, h: N, k: N, s: N) => {
      box(x, y, 0, w, d, h, dk(c, k))
      face(
        'L',
        x,
        y + d,
        0,
        grid(
          Math.floor(w / 7),
          Math.floor(h / 10),
          3.6,
          5,
          7,
          9.5,
          mix(c, WARM, 0.7),
          2.2,
          4,
          (i, j) => (i * 5 + j * 3 + s) % 4 === 0,
        ),
      )
      face(
        'R',
        x + w,
        y + d,
        0,
        grid(
          Math.floor(d / 7),
          Math.floor(h / 10),
          3.6,
          5,
          7,
          9.5,
          mix(c, WARM, 0.55),
          2.2,
          4,
          (i, j) => (i * 3 + j * 5 + s) % 3 === 0,
        ),
      )
    }
    tw(-56, -56, 26, 26, 64, 0.5, 1)
    tw(28, -56, 28, 24, 50, 0.55, 2)
    tw(-56, 10, 20, 22, 38, 0.55, 0)
    tw(-26, -34, 58, 54, 84, 0.15, 3)
    box(-30, -38, 84, 66, 62, 4, lt(c, 0.05), dk(c, 0.35))
    box(-28, -36, 88, 62, 2, 7, lt(c, 0.3))
    box(-28, -34, 88, 2, 56, 7, lt(c, 0.3))
    box(-20, -28, 88, 26, 9, 5, '#f0d9f4')
    box(-20, -30, 88, 26, 3, 11, '#f0d9f4')
    box(-20, -20, 88, 8, 16, 5, '#f0d9f4')
    cyl(4, -8, 88, 8, 5, lt(c, 0.2))
    stack(4, -8, 93, 3, IVORY, 3)
    box(-20, 6, 88, 42, 14, 1, '#5AC8E6', '#7fe0f4')
    cyl(28, -26, 88, 1, 26, '#dcdce6')
    cone(28, -26, 110, 9, 9, c)
    glow(28, -26, 110, 34, WARM, 0.45)
    tw(38, 26, 20, 18, 30, 0.5, 1)
    lamp(-40, 48, 28)
  },
  montecarlo() {
    const c = '#E8B923'
    ground(c)
    pool(0, 40, 0, 48, WARM, 0.5)
    box(-52, -44, 0, 104, 50, 6, lt(c, 0.2))
    box(-46, -40, 6, 92, 42, 42, c)
    box(-50, -44, 48, 100, 50, 5, lt(c, 0.25))
    face('L', -46, 2, 6, grid(6, 1, 9, 28, 15.3, 1, WARM, 4, 4))
    face('R', 46, 2, 6, grid(2, 1, 9, 26, 18, 1, WARM, 8, 5))
    for (let i = 0; i < 7; i++) cyl(-44 + i * 14.6, 7, 6, 2.6, 42, IVORY)
    const g = (x0: N, x1: N, y: N, z: N, h: N) => {
      poly(
        [
          [x0, y, z],
          [x1, y, z],
          [(x0 + x1) / 2, y, z + h],
        ],
        lt(c, 0.1),
      )
    }
    box(-28, -40, 53, 56, 48, 2, lt(c, 0.2))
    poly(
      [
        [0, -40, 75],
        [0, 8, 75],
        [28, 8, 55],
        [28, -40, 55],
      ],
      dk(c, 0.4),
    )
    g(-28, 28, 8, 55, 20)
    face('L', -28, 8, 55, `<circle cx="28" cy="7" r="4.500" fill="${WARM}"/>`)
    for (const x of [-40, 40]) {
      cyl(x, -14, 53, 9, 10, c)
      ball(x, -14, 61, 9.5, lt(c, 0.1))
      cyl(x, -14, 78, 1, 9, IVORY)
    }
    box(-20, 8, 0, 40, 7, 4, lt(c, 0.2))
    box(-24, 15, 0, 48, 7, 2, lt(c, 0.2))
    cyl(0, 42, 0, 15, 4, IVORY, '#6fd3ea')
    cyl(0, 42, 4, 3, 8, IVORY)
    ell(0, 42, 12, 7, IVORY)
    ell(0, 42, 13, 5, '#9be6f5')
    glow(0, 42, 14, 18, '#9be6f5', 0.4)
    palm(-50, 38, 0.9)
    palm(50, 34, 0.85)
  },
  vegas() {
    const c = '#FF7A45'
    ground(c)
    pool(0, 42, 0, 50, c, 0.4)
    const w = (x: N, y: N, z: N, W: N, d: N, h: N, k: N, s: N) => {
      box(x, y, z, W, d, h, dk(c, k))
      face(
        'L',
        x,
        y + d,
        z,
        grid(
          Math.floor(W / 7),
          Math.floor(h / 8.5),
          3.6,
          4.6,
          7,
          8.3,
          WARM,
          2,
          3,
          (i, j) => (i * 5 + j * 3 + s) % 5 === 0,
        ),
      )
      face(
        'R',
        x + W,
        y + d,
        z,
        grid(
          Math.floor(d / 7),
          Math.floor(h / 8.5),
          3.6,
          4.6,
          7,
          8.3,
          WARM,
          2,
          3,
          (i, j) => (i * 3 + j * 2 + s) % 4 === 0,
        ),
      )
    }
    w(-58, -50, 0, 30, 34, 56, 0.4, 1)
    w(32, -50, 0, 26, 34, 44, 0.45, 2)
    w(-24, -44, 0, 50, 44, 76, 0.08, 3)
    w(-15, -36, 76, 32, 28, 18, 0, 0)
    box(-6, -28, 94, 14, 12, 9, lt(c, 0.15))
    cyl(1, -22, 103, 1.2, 18, IVORY)
    ball(1, -22, 120, 3.6, '#fff')
    glow(1, -22, 124, 26, c, 0.7)
    box(-36, 14, 8, 70, 5, 30, dk(c, 0.35))
    cyl(-28, 17, 0, 2, 10, '#55505a')
    cyl(26, 17, 0, 2, 10, '#55505a')
    face(
      'L',
      -36,
      19,
      8,
      rect(2, 2, 66, 26, lt(c, 0.12), 3) +
        STAR(35, 15, 1, '#fff') +
        STAR(16, 14, 0.55, '#ffe') +
        STAR(54, 14, 0.55, '#ffe') +
        Array.from(
          { length: 12 },
          (_, i) =>
            `<circle cx="${4 + i * 5.64}" cy="1.300" r="1" fill="${WARM}"/><circle cx="${4 + i * 5.64}" cy="28.700" r="1" fill="${WARM}"/>`,
        ).join(''),
    )
    glow(0, 20, 22, 52, c, 0.3)
    palm(-52, 46, 1)
    palm(50, 30, 1.05)
    stack(20, 48, 0, 5, c, 6)
  },
  mainevent() {
    const c = '#F0574E'
    ground(c, 64)
    pool(0, 0, 0, 76, c, 0.3)
    cyl(0, 0, 0, 54, 7, dk(c, 0.35))
    cyl(0, 0, 7, 45, 6, dk(c, 0.15))
    for (const [x, y] of [
      [-48, -48],
      [48, -48],
      [-48, 48],
    ]) {
      cyl(x, y, 0, 2, 74, '#565866')
    }
    line([-48, -48, 74], [48, -48, 74], '#787a8a', 4)
    line([-48, -48, 74], [-48, 48, 74], '#787a8a', 4)
    const beam = (x: N, y: N) => {
      const [a, b] = P(x, y, 70),
        [p, q] = P(0, 0, 26)
      const id = 'g' + gid++
      out.push(
        `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${WARM}" stop-opacity=".5"/><stop offset="1" stop-color="${WARM}" stop-opacity=".04"/></linearGradient><path d="M${r1(a - 3)} ${r1(b)}L${r1(p - 24)} ${r1(q + 10)}L${r1(p + 24)} ${r1(q + 10)}L${r1(a + 3)} ${r1(b)}Z" fill="url(#${id})"/>`,
      )
      cyl(x, y, 68, 4, 6, '#2a2b34')
    }
    beam(-48, 20)
    beam(-36, -48)
    beam(20, -48)
    cyl(0, 0, 13, 15, 13, IVORY)
    cyl(0, 0, 26, 11, 4, dk('#E8B923', 0.2))
    cyl(0, 0, 30, 3.5, 9, '#E8B923')
    {
      const [a, b] = P(0, 0, 39)
      P(0, 0, 82)
      out.push(
        `<path d="M${a - 15} ${b - 36}C${a - 32} ${b - 36} ${a - 28} ${b - 12} ${a - 9} ${b - 12}M${a + 15} ${b - 36}C${a + 32} ${b - 36} ${a + 28} ${b - 12} ${a + 9} ${b - 12}" fill="none" stroke="#E8B923" stroke-width="4"/><path d="M${a - 18} ${b - 38}C${a - 18} ${b - 10} ${a - 8} ${b} ${a} ${b}S${a + 18} ${b - 10} ${a + 18} ${b - 38}Z" fill="#E8B923"/><path d="M${a + 4} ${b - 38}C${a + 6} ${b - 14} ${a + 3} ${b - 3} ${a} ${b} ${a + 9} ${b} ${a + 18} ${b - 10} ${a + 18} ${b - 38}Z" fill="#b98d12"/><ellipse cx="${a}" cy="${b - 38}" rx="18" ry="6" fill="#ffe28a"/><g transform="translate(${a - 3} ${b - 19}) scale(.75 -.75)">${STAR(0, 0, 1, '#fff')}</g>`,
      )
    }
    glow(0, 0, 60, 62, '#ffdf7a', 0.28)
    stack(-30, 20, 13, 6, c, 5)
    stack(20, 30, 13, 8, c, 5)
    stack(32, 8, 13, 4, '#E8B923', 5)
    const q: [C, N, N][] = [
      ['#F0574E', -50, -20],
      ['#fff', -36, -40],
      ['#E8B923', 30, -64],
      ['#7c8cf0', 52, -30],
      ['#fff', 44, 2],
      ['#4FB477', -58, 4],
      ['#E8B923', -24, -70],
      ['#5AA9E6', 16, -82],
    ]
    for (const [f, x, y] of q)
      out.push(
        `<rect x="${x}" y="${y}" width="4" height="2.400" rx=".6" fill="${f}" transform="rotate(${x * 7} ${x} ${y})"/>`,
      )
  },
  invitational() {
    const c = '#C9A24B'
    room(c, 66, 74)
    // The window, with the moon and the mountains in it.
    face(
      'L',
      -30,
      -66,
      14,
      rect(0, 0, 60, 52, dk(c, 0.1), 2) +
        rect(3, 3, 54, 46, '#16213a', 1) +
        `<path d="M3 3L16 20 24 11 38 27 57 6V3Z" fill="#2c3a5c"/><path d="M34 22.500L38 27 42 22Z" fill="${IVORY}"/><circle cx="17" cy="38" r="6" fill="${WARM}"/>` +
        rect(29, 3, 2, 46, dk(c, 0.1)),
    )
    for (const [x, y] of [
      [-56, -56],
      [44, -56],
      [-56, 44],
    ] as const) {
      cyl(x, y, 0, 8, 4, c)
      cyl(x, y, 4, 5.5, 62, IVORY)
      cyl(x, y, 66, 8, 4, c)
    }
    pool(4, 4, 0, 62, lt(c, 0.2), 0.3)
    cyl(4, 4, 0, 40, 3, dk(c, 0.35))
    table(4, 4, 33, c, '#15151c')
    ell(4, 4, 18.3, 20, 'none')
    stack(-14, 2, 18, 9, c, 5)
    stack(-4, -14, 18, 6, '#1c1c24', 5)
    stack(18, -10, 18, 11, c, 5)
    stack(26, 8, 18, 5, '#1c1c24', 5)
    for (let i = 0; i < 5; i++)
      face('T', -3 + i * 5.5, 12, 18.4, rect(0, 0, 4.4, 6.5, '#fafafa', 0.7))
    // The chandelier: three rings of lights, smaller as they go up.
    glow(4, 4, 74, 62, WARM, 0.4)
    line([4, 4, 70], [4, 4, 112], c, 1.4)
    for (const [z, r, n] of [
      [70, 21, 14],
      [80, 14, 10],
      [89, 7, 6],
    ] as const) {
      const [a, b] = P(4, 4, z)
      ext(a, b, r * 1.2247, r * 0.7071)
      out.push(
        `<ellipse cx="${r1(a)}" cy="${r1(b)}" rx="${r1(r * 1.2247)}" ry="${r1(r * 0.7071)}" fill="none" stroke="${c}" stroke-width="2"/>`,
      )
      for (let i = 0; i < n; i++) {
        const q = (2 * Math.PI * i) / n
        out.push(
          `<circle cx="${r1(a + Math.cos(q) * r * 1.2247)}" cy="${r1(b + Math.sin(q) * r * 0.7071)}" r="1.900" fill="${WARM}"/>`,
        )
      }
    }
    // The envelope everybody is here because of.
    face(
      'T',
      30,
      42,
      0.5,
      rect(0, 0, 26, 17, IVORY, 1) +
        `<path d="M1 1L13 10 25 1" fill="none" stroke="${dk(c, 0.2)}" stroke-width="1.200"/><circle cx="13" cy="10" r="3.200" fill="${c}"/>`,
    )
  },
  // --- Webb's course -----------------------------------------------------------
  'learn-1'() {
    const c = '#7C8CF0'
    room(c, 58, 62)
    face(
      'L',
      -44,
      -58,
      16,
      rect(0, 0, 84, 40, '#a8794d', 2) +
        rect(3, 3, 78, 34, '#23463a', 1) +
        suit(SP, 16, 21, 0.9, '#eef4ee') +
        suit(HE, 34, 21, 0.9, '#F0574E') +
        suit(CL, 52, 21, 0.9, '#eef4ee') +
        suit(DI, 69, 21, 0.9, '#F0574E'),
    )
    face(
      'R',
      -58,
      40,
      20,
      rect(0, 0, 30, 34, WARM, 1) + rect(14, 0, 2, 34, dk(c, 0.5)) + rect(0, 16, 30, 2, dk(c, 0.5)),
    )
    pool(0, 10, 0, 48, '#000000', 0.4)
    box(-34, -2, 0, 6, 30, 16, '#8a5733')
    box(26, -2, 0, 6, 30, 16, '#8a5733')
    box(-38, -6, 16, 74, 38, 4, '#b07a48')
    card('L', -26, 14, 20, 17, 25, SP, '#16161d')
    card('L', -6, 14, 20, 17, 25, HE, '#F0574E')
    stack(24, 16, 20, 5, c, 5)
    box(18, -4, 20, 14, 10, 3, '#c9574f')
    box(19, -3, 23, 13, 9, 3, '#4FB477')
  },
  'learn-2'() {
    const c = '#4FB477'
    ground(c, 60)
    pool(0, 0, 0, 60, c, 0.25)
    pine(-46, -46, 0.9)
    pine(-20, -52, 1.1)
    const t = (x: N, y: N, s: string, f: C, r: string) => {
      box(x, y, 0, 34, 4, 50, '#e6e6ea')
      card('L', x, y + 4, 0, 34, 50, s, f, r)
    }
    t(8, -34, DI, '#F0574E', 'K')
    t(-14, -14, SP, '#16161d', 'A')
    poly(
      [
        [-30, 10, 0],
        [-4, 10, 0],
        [-4, 58, 0],
        [-30, 58, 0],
      ],
      dk(c, 0.35),
    )
    cyl(26, 24, 0, 1.8, 34, '#8a5733')
    box(12, 22, 24, 30, 3, 9, '#b07a48')
    box(18, 22, 12, 26, 3, 9, '#a06a3c')
    cyl(-44, 26, 0, 11, 4, IVORY)
    face(
      'T',
      -49,
      23,
      4.2,
      `<text font-family="Arial" font-weight="800" font-size="10" fill="#16161d">D</text>`,
    )
    bush(46, -10, 8)
    bush(48, 46, 6)
  },
  'learn-3'() {
    const c = '#E0A458'
    ground(c, 60)
    pool(0, 0, 0, 62, c, 0.25)
    box(-56, 8, 0, 24, 18, 5, '#3d6fc4')
    box(-54, 9, 5, 22, 17, 5, '#c9574f')
    box(-55, 8, 10, 22, 16, 5, IVORY)
    cyl(0, 0, 0, 20, 6, dk(c, 0.2))
    cyl(0, 0, 6, 2.6, 64, c)
    ball(0, 0, 69, 5, lt(c, 0.2))
    line([-40, 0, 62], [40, 0, 72], lt(c, 0.1), 4.5)
    for (const [x, z] of [
      [-40, 62],
      [40, 72],
    ]) {
      line([x, 0, z], [x - 11, 9, z - 32], '#c9c3b2', 1)
      line([x, 0, z], [x + 11, -9, z - 32], '#c9c3b2', 1)
      line([x, 0, z], [x + 11, 9, z - 32], '#c9c3b2', 1)
      cyl(x, 0, z - 36, 17, 3.5, lt(c, 0.15))
    }
    stack(-44, -3, 29.5, 8, c, 6)
    stack(-34, 5, 29.5, 5, '#c9574f', 6)
    card('L', 30, 2, 39.5, 14, 20, HE, '#F0574E', '9')
    card('L', 40, 8, 39.5, 14, 20, HE, '#F0574E', '4')
    stack(-40, 44, 0, 4, '#4FB477', 7)
    stack(44, 42, 0, 6, c, 7)
  },
  'learn-4'() {
    const c = '#D9534F'
    ground(c, 60)
    pool(0, 0, 0, 60, c, 0.28)
    ;[
      [-40, -34, 15],
      [-22, -14, 10],
      [-4, 6, 6],
      [14, 26, 3],
      [32, 46, 1],
    ].forEach(([x, y, n]) => {
      stack(x, y, 0, n, c, 11)
    })
    cyl(34, -28, 0, 12, 5, dk(c, 0.3))
    cyl(34, -28, 5, 2.5, 22, '#565866')
    {
      const [a, b] = P(34, -28, 46)
      P(34, -28, 72)
      out.push(
        `<circle cx="${r1(a + 4)}" cy="${r1(b + 2)}" r="21" fill="#2a2b34"/><circle cx="${r1(a)}" cy="${r1(b)}" r="21" fill="${c}"/><circle cx="${r1(a)}" cy="${r1(b)}" r="17" fill="#fafafa"/><path d="M${r1(a)} ${r1(b - 12)}V${r1(b)}L${r1(a + 8)} ${r1(b + 5)}" fill="none" stroke="#16161d" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>`,
      )
    }
    lamp(-48, 36, 30)
  },
  'learn-5'() {
    const c = '#C049D4'
    room(c, 62, 50)
    face(
      'L',
      -46,
      -62,
      12,
      rect(0, 0, 26, 30, dk(c, 0.3), 1) +
        rect(34, 0, 26, 30, dk(c, 0.3), 1) +
        rect(68, 0, 26, 30, dk(c, 0.3), 1),
    )
    pool(0, 0, 0, 58, c, 0.22)
    const man = (x: N, y: N, f: C, h: C = '#e9c6a4') => {
      cyl(x, y, 0, 7, 24, f)
      ball(x, y, 23, 7.5, h)
    }
    man(-38, -6, '#5AA9E6')
    man(-10, -38, '#E0A458', '#c98f66')
    man(24, -34, '#4FB477')
    table(0, 0, 31, '#8a5733', dk(c, 0.35))
    stack(-16, 4, 18, 6, '#5AA9E6')
    stack(-2, -16, 18, 4, '#E0A458')
    stack(18, -8, 18, 8, '#4FB477')
    for (let i = 0; i < 5; i++)
      face('T', -9 + i * 5.5, 8, 18.4, rect(0, 0, 4.4, 6.5, '#fafafa', 0.7))
    man(40, 8, '#F0574E', '#c98f66')
    man(6, 42, '#fafafa')
    hang(0, 0, 64, c, 15)
  },
  // --- props -----------------------------------------------------------------------
  pine() {
    pool(0, 0, 0, 16, '#000000', 0.5)
    pine(0, 0, 1, '#2b6b55')
  },
  lamp() {
    lamp(0, 0, 40)
  },
  palm() {
    pool(0, 0, 0, 16, '#000000', 0.5)
    palm(0, 0, 1)
  },
  chips() {
    pool(6, 0, 0, 26, '#000000', 0.5)
    stack(-10, -8, 0, 7, '#7C8CF0', 9)
    stack(12, -4, 0, 4, '#c9574f', 9)
    stack(0, 14, 0, 2, '#4FB477', 9)
  },
  dice() {
    pool(0, 0, 0, 24, '#000000', 0.5)
    const d = (x: N, y: N, z: N, s: N) => {
      box(x, y, z, s, s, s, '#f4efe1')
      const o = (a: N, b: N) =>
        `<circle cx="${a * s}" cy="${b * s}" r="${s * 0.1}" fill="#16161d"/>`
      face('L', x, y + s, z, o(0.25, 0.25) + o(0.5, 0.5) + o(0.75, 0.75))
      face('R', x + s, y + s, z, o(0.3, 0.3) + o(0.7, 0.7))
      face('T', x, y, z + s, o(0.5, 0.5))
    }
    d(-18, -10, 0, 18)
    d(6, 2, 0, 15)
  },
  cards() {
    pool(0, 0, 0, 24, '#000000', 0.5)
    box(0, -12, 0, 24, 3, 34, '#dcdce2')
    card('L', 0, -9, 0, 24, 34, HE, '#F0574E', 'K')
    box(-14, 4, 0, 24, 3, 34, '#dcdce2')
    card('L', -14, 7, 0, 24, 34, SP, '#16161d', 'A')
  },
  bench() {
    pool(0, 0, 0, 22, '#000000', 0.4)
    box(-18, -6, 0, 3, 10, 7, '#4a4c5a')
    box(14, -6, 0, 3, 10, 7, '#4a4c5a')
    box(-20, -7, 7, 40, 11, 2.5, '#a06a3c')
    box(-20, -9, 9, 40, 2, 11, '#8a5733')
  },
  books() {
    pool(0, 0, 0, 24, '#000000', 0.5)
    box(-16, -11, 0, 32, 22, 6, '#3d6fc4')
    box(-14, -12, 6, 30, 21, 6, '#c9574f')
    box(-15, -10, 12, 28, 20, 6, '#4FB477')
    box(-4, -4, 18, 9, 9, 9, IVORY)
  },
  trees() {
    pool(0, 0, 0, 30, '#000000', 0.5)
    pine(-14, -14, 1.15, '#2b6b55')
    pine(12, -10, 0.8, '#33775f')
    pine(-4, 12, 0.95, '#2f7d5b')
  },
  barrel() {
    pool(0, 0, 0, 20, '#000000', 0.5)
    cyl(-7, -5, 0, 8, 17, '#9a6a42')
    cyl(10, 3, 0, 8, 17, '#8a5c38')
  },
}
const meta: Record<string, number[]> = {}
mkdirSync(OUT, { recursive: true })
for (const [k, f] of Object.entries(S)) {
  out = []
  bb = [1e9, 1e9, -1e9, -1e9]
  gid = 0
  f()
  const m = 3,
    x = Math.floor(bb[0] - m),
    y = Math.floor(bb[1] - m),
    w = Math.ceil(bb[2] + m - x),
    h = Math.ceil(bb[3] + m - y)
  meta[k] = [w, h, -x, -y]
  writeFileSync(
    `${OUT}/${k}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="${x} ${y} ${w} ${h}">${out.join('')}</svg>`,
  )
}
// After hours: the ladder's rooms with the lights down. Every colour goes two
// fifths of the way to midnight except the ones that are lit, so the windows and
// the lamps are what is left.
const NIGHT = '#141a44'
const LIT = new Set([WARM, IVORY, '#ffffff', '#fafafa'])
const ROOMS = [
  'garage',
  'pub',
  'poolhall',
  'cardroom',
  'casino',
  'riverboat',
  'penthouse',
  'montecarlo',
  'vegas',
  'mainevent',
]
for (const name of ROOMS) {
  const day = readFileSync(`${OUT}/${name}.svg`, 'utf-8')
  const night = day.replace(/#[0-9a-fA-F]{6}/g, (c) => (LIT.has(c) ? c : mix(c, NIGHT, 0.42)))
  writeFileSync(`${OUT}/late-${name}.svg`, night)
  meta[`late-${name}`] = meta[name]
}

const sizes = Object.entries(meta)
  .map(([name, m]) => `  ${/^\w+$/.test(name) ? name : `'${name}'`}: [${m.join(', ')}],`)
  .join('\n')
if (outArg === -1)
  writeFileSync(
    path.join(ROOT, 'src/components/road/art.ts'),
    `// Written by \`pnpm art:road\` (scripts/art/road.ts). Do not edit by hand.

type Size = readonly [width: number, height: number, x: number, y: number]

/** Each model's width and height, and where the middle of its floor is in it. */
export const ROAD_ART: Readonly<Record<string, Size>> = {
${sizes}
}
`,
  )
console.log(`${Object.keys(meta).length} models`)
