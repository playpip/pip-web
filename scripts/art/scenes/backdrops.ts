// Profile backgrounds: places that are not venues. Nobody plays here, so there
// is no table in any of them; they are somewhere to be from. Same kit, same
// rules: one accent, one warm light, no text, no people.
//
// A profile crops these hard: a wide band across the middle. So the subject
// sits between y 380 and 640, and nothing that matters is near the top or the
// bottom.

import { circle, ellipse, g, type Kit, line, mix, path, poly, range, rect, rnd } from '../kit'

// --- shared pieces ------------------------------------------------------------

/** A moon with a bite of shadow, and its halo. */
function moon(k: Kit, x: number, y: number, r: number): string {
  const { c } = k
  return g([
    k.glow(x, y, r * 4, c.paper, 0.22),
    circle(x, y, r, c.paper),
    circle(x + r * 0.34, y - r * 0.24, r * 0.9, mix(c.paper, c.d4, 0.16)),
  ])
}

/** Still water from `y` down, the accent on its surface sinking to ink. */
function water(k: Kit, y: number, o = 0.22): string {
  const { c } = k
  return g([
    rect(0, y, 1000, 1000 - y, c.d2),
    rect(
      0,
      y,
      1000,
      1000 - y,
      k.lin([
        [0, c.a, o],
        [0.25, c.ink, 0.2],
        [1, c.ink, 0.9],
      ]),
    ),
  ])
}

/** A light's broken reflection going down the water from (x, y). */
function shimmer(k: Kit, x: number, y: number, n: number, w: number, salt: number): string {
  const { c } = k
  return g(
    range(n).map((i) => {
      const ww = w * (1 - i / (n * 1.4)) * (0.6 + rnd(i, salt) * 0.6)
      return rect(x - ww / 2 + (rnd(i, salt + 1) - 0.5) * 10, y + 10 + i * 13, ww, 3, c.lamp, {
        rx: 1.5,
        opacity: 0.55 * (1 - i / n),
      })
    }),
  )
}

/** A pine standing on (x, base), `h` tall: three stacked tiers and a trunk. */
function pine(x: number, base: number, h: number, fill: string): string {
  const w = h * 0.42
  return g([
    rect(x - h * 0.03, base - h * 0.14, h * 0.06, h * 0.14, fill),
    ...range(3).map((i) => {
      const top = base - h + i * h * 0.24
      const half = (w / 2) * (0.5 + i * 0.25)
      return poly(
        [
          [x, top],
          [x + half, top + h * 0.42],
          [x - half, top + h * 0.42],
        ],
        fill,
      )
    }),
  ])
}

/** A ridge of hills: a smooth line through `ys`, evenly spaced, filled to `floor`. */
function ridge(ys: readonly number[], floor: number, fill: string, a = {}): string {
  const step = 1000 / (ys.length - 1)
  let d = `M0,${floor} L0,${ys[0]}`
  for (let i = 1; i < ys.length; i++) {
    const x0 = (i - 1) * step
    const x1 = i * step
    d += ` C${x0 + step / 2},${ys[i - 1]} ${x1 - step / 2},${ys[i]} ${x1},${ys[i]}`
  }
  return path(`${d} L1000,${floor} Z`, fill, a)
}

/** A sharp range of peaks through `pts`, filled to `floor`. */
function peaks(pts: readonly (readonly [number, number])[], floor: number, fill: string): string {
  return poly([[0, floor], ...pts, [1000, floor]], fill)
}

/** Warm glass: paper at the top, the lamp's colour below. */
const glass = (k: Kit) =>
  k.lin([
    [0, k.c.paper],
    [1, k.c.lamp],
  ])

// --- the paintings ------------------------------------------------------------

/** A lighthouse on its rock, the beam going out both ways over the sea. */
export function lighthouse(k: Kit): string[] {
  const { c } = k
  const sea = 650
  const x = 500
  return [
    k.sky(sea, 0.5),
    k.stars(70, 420, 21),
    moon(k, 800, 210, 34),
    // The beam, behind the tower.
    poly(
      [
        [x, 352],
        [1000, 250],
        [1000, 400],
      ],
      k.lin(
        [
          [0, c.lamp, 0.5],
          [1, c.lamp, 0.02],
        ],
        'h',
      ),
    ),
    poly(
      [
        [x, 352],
        [0, 280],
        [0, 410],
      ],
      k.lin(
        [
          [0, c.lamp, 0.02],
          [1, c.lamp, 0.4],
        ],
        'h',
      ),
    ),
    water(k, sea, 0.3),
    shimmer(k, x, sea, 14, 120, 5),
    // The rock.
    path(`M250,${sea + 30} Q300,600 400,596 Q470,560 560,586 Q680,580 760,${sea + 30} Z`, c.d3),
    path(`M250,${sea + 30} Q300,618 400,612 Q500,600 560,610 Q680,600 760,${sea + 30} Z`, c.d2),
    // The keeper's house.
    rect(560, 548, 110, 50, c.d4),
    poly(
      [
        [550, 550],
        [680, 550],
        [615, 510],
      ],
      c.d5,
    ),
    k.window(585, 562, 26, 24, { cols: 2, rows: 1, glow: 0.4 }),
    // The tower: tapered, banded.
    poly(
      [
        [x - 44, 596],
        [x + 44, 596],
        [x + 26, 380],
        [x - 26, 380],
      ],
      c.l2,
    ),
    poly(
      [
        [x + 6, 596],
        [x + 44, 596],
        [x + 26, 380],
        [x + 4, 380],
      ],
      mix(c.l2, c.d3, 0.35),
    ),
    ...[430, 500, 570].map((y) => {
      const half = 26 + ((y - 380) / 216) * 18
      return rect(x - half, y, half * 2, 26, c.a)
    }),
    rect(x - 8, 560, 16, 36, c.d2, { rx: 8 }),
    // The gallery and the lamp room.
    rect(x - 40, 372, 80, 10, c.d5),
    ...range(9).map((i) => rect(x - 38 + i * 9.5, 356, 2, 16, c.d5)),
    rect(x - 40, 354, 80, 3, c.d5),
    k.glow(x, 350, 150, c.lamp, 0.75),
    rect(x - 22, 328, 44, 46, glass(k)),
    rect(x - 2, 328, 4, 46, c.d4),
    poly(
      [
        [x - 30, 330],
        [x + 30, 330],
        [x, 296],
      ],
      c.d5,
    ),
    circle(x, 292, 6, c.d5),
  ]
}

/** A cabin in the snow under the mountains, one window lit, smoke going up. */
export function cabin(k: Kit): string[] {
  const { c } = k
  const snow = mix(c.l2, c.paper, 0.4)
  return [
    k.sky(700, 0.5),
    k.stars(80, 400, 31),
    moon(k, 210, 200, 38),
    peaks(
      [
        [0, 520],
        [150, 380],
        [260, 470],
        [420, 300],
        [560, 450],
        [700, 340],
        [860, 480],
        [1000, 400],
      ],
      700,
      c.d3,
    ),
    // Snow caps.
    ...(
      [
        [420, 300, 46],
        [700, 340, 40],
        [150, 380, 34],
      ] as const
    ).map(([x, y, w]) =>
      poly(
        [
          [x, y],
          [x + w, y + w * 0.9],
          [x + w * 0.3, y + w * 0.6],
          [x, y + w * 0.95],
          [x - w * 0.4, y + w * 0.6],
          [x - w, y + w * 0.9],
        ],
        snow,
        { opacity: 0.8 },
      ),
    ),
    ridge([600, 560, 590, 570, 600], 1000, c.d2),
    ...range(9).map((i) =>
      pine(60 + i * 44 + rnd(i, 3) * 20, 600 + rnd(i, 4) * 20, 110 + rnd(i, 5) * 70, c.d1),
    ),
    ...range(7).map((i) =>
      pine(690 + i * 46 + rnd(i, 6) * 16, 606 + rnd(i, 7) * 20, 120 + rnd(i, 8) * 80, c.d1),
    ),
    // The snowfield, lit a little where the window falls.
    ridge([640, 624, 632, 626, 640], 1000, mix(c.d4, snow, 0.3)),
    rect(
      0,
      620,
      1000,
      380,
      k.lin([
        [0, c.ink, 0],
        [1, c.ink, 0.85],
      ]),
    ),
    k.pool(500, 660, 200, 34, c.lamp, 0.45),
    // Smoke.
    path('M566,470 Q540,430 580,400 Q612,372 590,330', 'none', {
      stroke: c.l1,
      'stroke-width': 18,
      opacity: 0.25,
      'stroke-linecap': 'round',
    }),
    // The cabin.
    rect(556, 474, 22, 50, c.d4),
    rect(410, 540, 200, 96, c.d4),
    ...range(6).map((i) => rect(410, 552 + i * 14, 200, 2, c.d2)),
    poly(
      [
        [390, 546],
        [630, 546],
        [510, 470],
      ],
      c.d5,
    ),
    poly(
      [
        [390, 546],
        [630, 546],
        [622, 536],
        [510, 466],
        [398, 536],
      ],
      snow,
    ),
    poly(
      [
        [404, 540],
        [616, 540],
        [510, 478],
      ],
      c.d5,
    ),
    k.glow(470, 590, 110, c.lamp, 0.5),
    k.window(444, 566, 52, 46, { cols: 2, rows: 2, glow: 0.5 }),
    rect(540, 574, 36, 62, c.d2, { rx: 3 }),
    circle(568, 606, 3, c.l2),
  ]
}

/** The night train crossing a viaduct, every window lit. */
export function nightTrain(k: Kit): string[] {
  const { c } = k
  const deck = 520
  const car = (x: number, w: number) =>
    g([
      rect(x, deck - 62, w, 56, c.d5, { rx: 8 }),
      rect(x, deck - 62, w, 14, c.a, { rx: 7 }),
      ...range(Math.floor((w - 20) / 34)).map((i) =>
        rect(x + 14 + i * 34, deck - 42, 24, 20, glass(k), { rx: 3 }),
      ),
      rect(x + 6, deck - 8, w - 12, 6, c.d2),
      ...[0.2, 0.8].map((t) => circle(x + w * t, deck - 2, 9, c.d2)),
    ])
  return [
    k.sky(760, 0.5),
    k.stars(80, 380, 41),
    moon(k, 760, 190, 42),
    ridge([560, 470, 540, 450, 560], 1000, c.d2),
    ridge([640, 600, 650, 590, 640], 1000, c.d1),
    // The valley floor and its river.
    rect(0, 760, 1000, 240, c.d1),
    path(
      'M380,1000 Q470,860 440,800 Q420,770 520,760 L560,760 Q520,790 560,840 Q640,900 620,1000 Z',
      c.d3,
    ),
    path(
      'M380,1000 Q470,860 440,800 Q420,770 520,760 L560,760 Q520,790 560,840 Q640,900 620,1000 Z',
      k.lin([
        [0, c.a, 0.3],
        [1, c.ink, 0.6],
      ]),
    ),
    // The viaduct: a deck on tall arches.
    rect(0, deck, 1000, 26, c.d4),
    rect(0, deck, 1000, 5, c.d5),
    ...range(6).map((i) => {
      const x = -40 + i * 200
      return g([
        rect(x, deck + 26, 40, 300, c.d4),
        rect(x + 26, deck + 26, 14, 300, c.d3),
        path(
          `M${x + 40},${deck + 110} A80,84 0 0 1 ${x + 200},${deck + 110} L${x + 200},${deck + 26} L${x + 40},${deck + 26} Z`,
          c.d4,
        ),
      ])
    }),
    // The light the windows throw down the stonework.
    rect(
      0,
      deck + 26,
      1000,
      120,
      k.lin([
        [0, c.lamp, 0.16],
        [1, c.lamp, 0],
      ]),
    ),
    // The train: an engine and four cars.
    k.glow(870, deck - 34, 120, c.lamp, 0.6),
    k.cone(880, deck - 34, 10, deck - 34, 10, c.lamp, 0),
    poly(
      [
        [880, deck - 44],
        [1000, deck - 80],
        [1000, deck + 6],
        [880, deck - 26],
      ],
      k.lin(
        [
          [0, c.lamp, 0.5],
          [1, c.lamp, 0],
        ],
        'h',
      ),
    ),
    car(110, 170),
    car(288, 170),
    car(466, 170),
    car(644, 150),
    path(
      `M800,${deck - 6} L800,${deck - 62} Q800,${deck - 70} 808,${deck - 70} L850,${deck - 70} Q884,${deck - 60} 892,${deck - 6} Z`,
      c.d5,
    ),
    rect(812, deck - 56, 30, 20, glass(k), { rx: 3 }),
    circle(880, deck - 34, 7, c.paper),
    ...[820, 868].map((x) => circle(x, deck - 2, 9, c.d2)),
    rect(280, deck - 22, 8, 6, c.d3),
    rect(458, deck - 22, 8, 6, c.d3),
    rect(636, deck - 22, 8, 6, c.d3),
    rect(794, deck - 22, 8, 6, c.d3),
  ]
}

/** The big wheel at the end of the pier, lit, over the water. */
export function pier(k: Kit): string[] {
  const { c } = k
  const sea = 690
  const cx = 500
  const cy = 420
  const r = 190
  return [
    k.sky(sea, 0.55),
    k.stars(60, 300, 51),
    k.glow(cx, cy, 420, c.a, 0.22),
    water(k, sea, 0.32),
    shimmer(k, cx, sea, 16, 260, 7),
    shimmer(k, 250, sea, 8, 60, 9),
    shimmer(k, 760, sea, 8, 60, 11),
    // The wheel: legs, rim, spokes, cars, bulbs.
    line(cx, cy, cx - 120, 640, c.d5, 12),
    line(cx, cy, cx + 120, 640, c.d5, 12),
    circle(cx, cy, r, 'none', { stroke: c.d5, 'stroke-width': 8 }),
    circle(cx, cy, r - 26, 'none', { stroke: c.d4, 'stroke-width': 3 }),
    ...range(12).map((i) => {
      const a = (i * Math.PI) / 6
      return line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, c.d5, 3)
    }),
    ...range(12).map((i) => {
      const a = (i * Math.PI) / 6 + Math.PI / 12
      const x = cx + Math.cos(a) * r
      const y = cy + Math.sin(a) * r
      return g([
        line(x, y, x, y + 14, c.d5, 2),
        rect(x - 13, y + 12, 26, 20, i % 2 ? c.a : c.l1, { rx: 6 }),
        rect(x - 13, y + 12, 26, 7, c.d5, { rx: 4 }),
      ])
    }),
    ...range(36).map((i) => {
      const a = (i * Math.PI) / 18
      return g([
        circle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 9, c.lamp, { opacity: 0.25 }),
        circle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.5, c.paper),
      ])
    }),
    k.glow(cx, cy, 60, c.lamp, 0.7),
    circle(cx, cy, 18, c.l2),
    // The pier, its huts and its lamps.
    rect(0, 640, 1000, 22, c.d4),
    rect(0, 640, 1000, 5, c.d5),
    ...range(13).map((i) => rect(30 + i * 78, 662, 12, 60, c.d3)),
    ...range(12).map((i) => line(36 + i * 78, 700, 114 + i * 78, 668, c.d3, 3)),
    ...[
      [200, 70, 54],
      [300, 56, 42],
      [700, 64, 48],
      [790, 80, 58],
    ].map(([x, w, h]) =>
      g([
        rect(x, 640 - h, w, h, c.d4),
        poly(
          [
            [x - 8, 640 - h],
            [x + w + 8, 640 - h],
            [x + w / 2, 640 - h - 26],
          ],
          c.a,
        ),
        rect(x + w * 0.25, 640 - h + 14, w * 0.5, h * 0.4, glass(k), { rx: 2 }),
      ]),
    ),
    k.bulbs(0, 600, 380, 600, 14, 3.5, 18),
    k.bulbs(620, 600, 1000, 600, 14, 3.5, 18),
  ]
}

/** The northern lights over a frozen lake, and one hut with its lamp on. */
export function aurora(k: Kit): string[] {
  const { c } = k
  const ice = 660
  const curtain = (d: string, w: number, o: number) =>
    path(d, 'none', {
      stroke: k.lin([
        [0, c.l2, 0],
        [0.35, c.a, o],
        [1, c.a, 0],
      ]),
      'stroke-width': w,
      'stroke-linecap': 'round',
      filter: k.blur(14),
    })
  return [
    k.sky(ice, 0.4),
    k.stars(110, 560, 61),
    curtain('M-40,300 Q200,140 420,300 T900,240 T1100,300', 190, 0.55),
    curtain('M-40,420 Q260,300 520,400 T1060,340', 150, 0.4),
    curtain('M100,200 Q400,80 700,190 T1100,140', 120, 0.3),
    // Rays inside the curtains.
    ...range(26).map((i) => {
      const x = 30 + i * 37 + rnd(i, 3) * 14
      const y = 250 + Math.sin(i * 0.55) * 60
      return rect(x, y - 110, 5, 200 + rnd(i, 4) * 90, c.l2, {
        opacity: 0.1 + rnd(i, 5) * 0.14,
        rx: 2.5,
      })
    }),
    ridge([600, 520, 590, 500, 610], ice + 10, c.d2),
    ridge([640, 610, 644, 600, 640], ice + 10, c.d1),
    // The lake, holding the sky.
    rect(0, ice, 1000, 340, c.d2),
    rect(
      0,
      ice,
      1000,
      340,
      k.lin([
        [0, c.a, 0.4],
        [0.3, c.a, 0.12],
        [1, c.ink, 0.9],
      ]),
    ),
    ...range(10).map((i) =>
      rect(80 + rnd(i, 7) * 760, ice + 20 + i * 18, 60 + rnd(i, 8) * 160, 2, c.l2, {
        opacity: 0.25,
      }),
    ),
    ...range(6).map((i) => pine(90 + i * 40 + rnd(i, 9) * 10, 640, 90 + rnd(i, 10) * 50, c.ink)),
    // The hut.
    k.pool(640, 668, 130, 20, c.lamp, 0.5),
    shimmer(k, 628, ice, 7, 44, 13),
    rect(590, 600, 100, 60, c.d4),
    poly(
      [
        [578, 604],
        [702, 604],
        [640, 556],
      ],
      c.d5,
    ),
    k.glow(628, 632, 70, c.lamp, 0.55),
    k.window(612, 618, 32, 28, { cols: 2, rows: 1, glow: 0.5 }),
    rect(656, 622, 22, 38, c.d2, { rx: 2 }),
    ...range(5).map((i) => pine(760 + i * 44 + rnd(i, 11) * 12, 644, 100 + rnd(i, 12) * 70, c.ink)),
  ]
}

/** A motel on a desert road: mesas, a tall sign, a row of doors. */
export function motel(k: Kit): string[] {
  const { c } = k
  const ground = 640
  return [
    k.sky(ground, 0.65),
    k.stars(60, 330, 71),
    // The last of the sun behind the mesas.
    k.glow(500, ground - 20, 420, c.a, 0.4),
    circle(
      500,
      ground - 10,
      120,
      k.lin([
        [0, c.l2],
        [1, c.a],
      ]),
    ),
    ...range(5).map((i) => rect(360, ground - 70 + i * 16, 280, 5 + i * 1.5, c.d2)),
    path(`M0,${ground} L0,520 L90,520 L110,470 L250,470 L270,530 L330,530 L330,${ground} Z`, c.d3),
    path(
      `M640,${ground} L660,540 L720,540 L740,450 L900,450 L920,500 L1000,500 L1000,${ground} Z`,
      c.d3,
    ),
    rect(0, ground, 1000, 360, c.d2),
    rect(
      0,
      ground,
      1000,
      360,
      k.lin([
        [0, c.a, 0.14],
        [1, c.ink, 0.85],
      ]),
    ),
    // The road, coming at us.
    poly(
      [
        [470, ground],
        [530, ground],
        [760, 1000],
        [240, 1000],
      ],
      c.d1,
    ),
    ...range(6).map((i) => {
      const t = i / 6
      const y = ground + 20 + t * t * 330
      return rect(500 - 2 - t * 6, y, 4 + t * 12, 14 + t * 50, c.l2, { opacity: 0.7 })
    }),
    // Cacti.
    ...[
      [130, 1],
      [880, 0.8],
      [300, 0.6],
    ].map(([x, s]) =>
      g([
        rect(x - 9 * s, ground - 90 * s, 18 * s, 100 * s, c.d1, { rx: 9 * s }),
        path(`M${x - 9 * s},${ground - 40 * s} h${-22 * s} v${-34 * s}`, 'none', {
          stroke: c.d1,
          'stroke-width': 12 * s,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
        path(`M${x + 9 * s},${ground - 54 * s} h${20 * s} v${-28 * s}`, 'none', {
          stroke: c.d1,
          'stroke-width': 12 * s,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      ]),
    ),
    // The motel: a long low block of doors and lit windows.
    rect(560, ground - 76, 330, 76, c.d4),
    rect(548, ground - 86, 354, 14, c.d5),
    ...range(5).map((i) =>
      g([
        rect(576 + i * 62, ground - 56, 20, 56, c.d2),
        rect(602 + i * 62, ground - 52, 24, 20, i === 3 ? c.d2 : glass(k), { rx: 2 }),
      ]),
    ),
    k.pool(725, ground + 14, 190, 16, c.lamp, 0.3),
    // The sign: a tall post, an arrow of bulbs, a diamond.
    rect(446, ground - 250, 10, 250, c.d5),
    k.glow(451, ground - 290, 130, c.lamp, 0.5),
    rect(386, ground - 330, 130, 84, c.d5, { rx: 10 }),
    rect(394, ground - 322, 114, 68, c.d2, { rx: 6 }),
    k.suit('diamond', 451, ground - 288, 46, c.a),
    k.bulbs(390, ground - 334, 512, ground - 334, 8, 3.5, 0),
    k.bulbs(390, ground - 242, 512, ground - 242, 8, 3.5, 0),
    poly(
      [
        [470, ground - 226],
        [540, ground - 226],
        [540, ground - 238],
        [566, ground - 216],
        [540, ground - 194],
        [540, ground - 206],
        [470, ground - 206],
      ],
      c.a,
    ),
  ]
}

/** An observatory on its hill, the dome open, the sky full. */
export function observatory(k: Kit): string[] {
  const { c } = k
  const hill = 640
  return [
    k.sky(760, 0.4),
    k.stars(170, 600, 81),
    // The band of the galaxy.
    path('M-50,430 Q300,200 620,260 T1100,80', 'none', {
      stroke: c.a,
      'stroke-width': 150,
      opacity: 0.16,
      filter: k.blur(30),
    }),
    ...range(90).map((i) => {
      const t = rnd(i, 3)
      return circle(
        t * 1000,
        400 - t * 300 + (rnd(i, 4) - 0.5) * 120,
        0.8 + rnd(i, 5) * 1.4,
        c.l2,
        { opacity: 0.3 + rnd(i, 6) * 0.5 },
      )
    }),
    // A shooting star.
    line(700, 150, 820, 196, c.paper, 2.5, { opacity: 0.8 }),
    circle(820, 196, 3.5, c.paper),
    ridge([700, 640, 690, 660, 720], 1000, c.d1),
    path(
      `M0,1000 L0,800 Q120,790 200,740 Q500,${hill - 90} 800,740 Q880,790 1000,800 L1000,1000 Z`,
      c.d2,
    ),
    rect(
      0,
      700,
      1000,
      300,
      k.lin([
        [0, c.ink, 0],
        [1, c.ink, 0.85],
      ]),
    ),
    ...range(5).map((i) => pine(170 + i * 38, 740 - i * 6, 80 + rnd(i, 7) * 40, c.ink)),
    ...range(5).map((i) => pine(690 + i * 38, 716 + i * 6, 80 + rnd(i, 8) * 40, c.ink)),
    // The drum and the dome, with its slit open to the sky.
    rect(400, 560, 200, 90, c.d4),
    rect(540, 560, 60, 90, c.d3),
    rect(392, 552, 216, 12, c.d5),
    path('M400,552 A100,104 0 0 1 600,552 Z', c.l1),
    path('M510,552 A100,104 0 0 1 600,552 Z', mix(c.l1, c.d3, 0.4)),
    path('M474,552 L484,452 Q500,446 516,452 L526,552 Z', c.ink),
    k.glow(500, 520, 80, c.lamp, 0.35),
    // The telescope, looking out of the slit.
    line(500, 540, 520, 440, c.d5, 16),
    line(520, 440, 524, 420, c.l2, 18),
    k.window(424, 590, 30, 34, { cols: 1, rows: 2, glow: 0.4 }),
    rect(486, 600, 28, 50, c.d2, { rx: 14 }),
    k.pool(500, 660, 120, 14, c.lamp, 0.3),
  ]
}

/** Boats at their moorings, the quay lamps on, the moon in the water. */
export function harbour(k: Kit): string[] {
  const { c } = k
  const sea = 600
  const boat = (x: number, s: number, sail: string) =>
    g([
      line(x, sea - 6 * s, x, sea - 250 * s, c.d5, 4 * s),
      poly(
        [
          [x + 6 * s, sea - 240 * s],
          [x + 6 * s, sea - 40 * s],
          [x + 110 * s, sea - 40 * s],
        ],
        sail,
      ),
      poly(
        [
          [x - 6 * s, sea - 210 * s],
          [x - 6 * s, sea - 40 * s],
          [x - 70 * s, sea - 40 * s],
        ],
        mix(sail, c.d3, 0.35),
      ),
      path(
        `M${x - 110 * s},${sea - 26 * s} L${x + 130 * s},${sea - 26 * s} Q${x + 110 * s},${sea + 10 * s} ${x + 80 * s},${sea + 10 * s} L${x - 80 * s},${sea + 10 * s} Q${x - 104 * s},${sea + 8 * s} ${x - 110 * s},${sea - 26 * s} Z`,
        c.d5,
      ),
      rect(x - 108 * s, sea - 28 * s, 236 * s, 6 * s, c.a),
      rect(x - 40 * s, sea - 46 * s, 60 * s, 20 * s, c.d4, { rx: 3 }),
      rect(x - 30 * s, sea - 40 * s, 14 * s, 9 * s, glass(k), { rx: 2 }),
      rect(x - 8 * s, sea - 40 * s, 14 * s, 9 * s, glass(k), { rx: 2 }),
    ])
  return [
    k.sky(sea, 0.55),
    k.stars(70, 360, 91),
    moon(k, 500, 220, 46),
    // The town across the water.
    ridge([540, 500, 530, 490, 550], sea, c.d2),
    ...range(22).map((i) => {
      const x = 20 + i * 45 + rnd(i, 3) * 14
      const h = 26 + rnd(i, 4) * 34
      return g([
        rect(x, sea - h - 20, 30, h + 20, c.d3),
        poly(
          [
            [x - 3, sea - h - 20],
            [x + 33, sea - h - 20],
            [x + 15, sea - h - 38],
          ],
          c.d4,
        ),
        ...(rnd(i, 5) > 0.35 ? [rect(x + 9, sea - h - 6, 10, 10, c.lamp, { opacity: 0.85 })] : []),
      ])
    }),
    water(k, sea, 0.34),
    shimmer(k, 500, sea, 20, 110, 7),
    ...range(8).map((i) => shimmer(k, 60 + i * 124, sea, 5, 26, 20 + i)),
    boat(250, 0.9, c.l2),
    boat(730, 1.05, c.l1),
    boat(505, 0.5, c.l2),
    // The quay in front, with two lamps.
    rect(0, 800, 1000, 200, c.d1),
    rect(0, 800, 1000, 8, c.d3),
    ...[160, 840].map((x) =>
      g([
        k.cone(x, 690, 20, 800, 220, c.lamp, 0.28),
        rect(x - 4, 690, 8, 110, c.d3),
        k.glow(x, 684, 70, c.lamp, 0.6),
        rect(x - 13, 668, 26, 26, glass(k), { rx: 5 }),
        poly(
          [
            [x - 18, 670],
            [x + 18, 670],
            [x, 652],
          ],
          c.d4,
        ),
      ]),
    ),
    ...range(7).map((i) => rect(80 + i * 140, 786, 16, 22, c.d3, { rx: 4 })),
  ]
}

/** A long bridge strung with lights, the city behind it. */
export function bridge(k: Kit): string[] {
  const { c } = k
  const sea = 680
  const deck = 560
  const tower = (x: number) =>
    g([
      rect(x - 22, 250, 14, sea - 250, c.d5),
      rect(x + 8, 250, 14, sea - 250, c.d5),
      ...[280, 360, 440].map((y) => rect(x - 22, y, 44, 12, c.d5)),
      rect(x - 30, 240, 60, 14, c.a, { rx: 3 }),
      k.glow(x, 236, 40, c.lamp, 0.6),
      circle(x, 236, 5, c.paper),
    ])
  const cable = (x1: number, x2: number, sag: number) =>
    path(`M${x1},258 Q${(x1 + x2) / 2},${258 + sag * 2} ${x2},258`, 'none', {
      stroke: c.d5,
      'stroke-width': 5,
    })
  return [
    k.sky(sea, 0.55),
    k.stars(60, 300, 101),
    moon(k, 150, 170, 30),
    k.skyline(0, 1000, sea, { minH: 90, maxH: 250, w: 60, fill: c.d2, salt: 11, lit: 0.22 }),
    k.skyline(0, 1000, sea, { minH: 50, maxH: 150, w: 46, fill: c.d3, salt: 17, lit: 0.34 }),
    water(k, sea, 0.36),
    ...range(14).map((i) => shimmer(k, 40 + i * 70 + rnd(i, 3) * 20, sea, 6, 30, 30 + i)),
    // Cables, hangers, deck.
    cable(-240, 280, 140),
    cable(280, 720, 140),
    cable(720, 1240, 140),
    ...range(40).map((i) => {
      const x = 12 + i * 25
      const span = x < 280 ? [-240, 280] : x < 720 ? [280, 720] : [720, 1240]
      const t = (x - span[0]) / (span[1] - span[0])
      const y = 258 + 4 * 140 * t * (1 - t)
      return g([
        line(x, y, x, deck, c.d4, 1.5),
        circle(x, y, 7, c.lamp, { opacity: 0.25 }),
        circle(x, y, 3, c.paper),
      ])
    }),
    rect(0, deck, 1000, 20, c.d5),
    rect(0, deck, 1000, 5, c.a),
    ...range(26).map((i) => rect(10 + i * 40, deck - 10, 14, 6, c.lamp, { rx: 3, opacity: 0.9 })),
    rect(
      0,
      deck + 20,
      1000,
      60,
      k.lin([
        [0, c.lamp, 0.2],
        [1, c.lamp, 0],
      ]),
    ),
    tower(280),
    tower(720),
    ...[280, 720].map((x) => rect(x - 40, sea - 14, 80, 30, c.d4, { rx: 4 })),
  ]
}

/** A rooftop at night: a water tower, a string of lights, the city all round. */
export function rooftop(k: Kit): string[] {
  const { c } = k
  const roof = 660
  return [
    k.sky(roof, 0.6),
    k.stars(50, 260, 111),
    moon(k, 820, 170, 32),
    k.skyline(0, 1000, roof, { minH: 220, maxH: 470, w: 80, fill: c.d2, salt: 21, lit: 0.2 }),
    k.skyline(0, 1000, roof, { minH: 110, maxH: 300, w: 64, fill: c.d3, salt: 27, lit: 0.34 }),
    // The roof and its parapet.
    rect(0, roof, 1000, 340, c.d2),
    rect(
      0,
      roof,
      1000,
      340,
      k.lin([
        [0, c.a, 0.1],
        [1, c.ink, 0.85],
      ]),
    ),
    rect(0, roof - 26, 1000, 30, c.d4),
    rect(0, roof - 30, 1000, 8, c.d5),
    // The water tower.
    ...[-52, 52].map((d) => line(300 + d, 560, 300 + d * 1.25, roof - 26, c.d5, 7)),
    line(248, 610, 352, 560, c.d5, 4),
    line(352, 610, 248, 560, c.d5, 4),
    rect(232, 430, 136, 134, c.d4),
    rect(318, 430, 50, 134, c.d3),
    ...range(4).map((i) => rect(232, 452 + i * 30, 136, 4, c.d5)),
    poly(
      [
        [222, 432],
        [378, 432],
        [300, 374],
      ],
      c.d5,
    ),
    // A skylight, lit from below, and a hatch.
    k.glow(640, roof + 30, 160, c.lamp, 0.5),
    poly(
      [
        [560, roof + 60],
        [720, roof + 60],
        [690, roof + 10],
        [590, roof + 10],
      ],
      glass(k),
    ),
    ...range(4).map((i) => line(590 + i * 33.3, roof + 10, 560 + i * 53.3, roof + 60, c.d4, 3)),
    k.cone(640, roof + 10, 100, roof - 190, 300, c.lamp, 0),
    poly(
      [
        [590, roof + 10],
        [690, roof + 10],
        [800, roof - 220],
        [480, roof - 220],
      ],
      k.lin([
        [0, c.lamp, 0],
        [1, c.lamp, 0.2],
      ]),
    ),
    // The lights, post to post, and two chairs under them.
    rect(96, 500, 8, roof - 500, c.d5),
    rect(896, 480, 8, roof - 480, c.d5),
    path(`M100,504 Q500,640 900,484`, 'none', { stroke: c.d4, 'stroke-width': 2 }),
    k.bulbs(100, 504, 900, 484, 20, 4.5, 72),
    k.chairSide(450, roof + 110, 1.1, 1, c.d4, c.d3),
    k.chairSide(840, roof + 110, 1.1, -1, c.d4, c.d3),
  ]
}

/** A fire, a tent and the trees, under more stars than you can count. */
export function campfire(k: Kit): string[] {
  const { c } = k
  const ground = 660
  return [
    k.sky(ground, 0.4),
    k.stars(150, 520, 121),
    ridge([560, 500, 550, 480, 560], ground, c.d2),
    ...range(11).map((i) =>
      pine(20 + i * 34 + rnd(i, 3) * 14, 640, 170 + rnd(i, 4) * 150, i % 2 ? c.d2 : c.d3),
    ),
    ...range(11).map((i) =>
      pine(640 + i * 34 + rnd(i, 5) * 14, 640, 170 + rnd(i, 6) * 150, i % 2 ? c.d3 : c.d2),
    ),
    rect(0, ground - 30, 1000, 370, c.d2),
    rect(
      0,
      ground - 30,
      1000,
      370,
      k.lin([
        [0, c.ink, 0.3],
        [1, c.ink, 0.9],
      ]),
    ),
    // The fire's light on the ground and up into the dark.
    k.glow(500, 600, 360, c.lamp, 0.5),
    k.pool(500, 690, 330, 60, c.lamp, 0.55),
    // The tent, lit on the side that faces the fire.
    poly(
      [
        [610, 690],
        [850, 690],
        [730, 520],
      ],
      c.d4,
    ),
    poly(
      [
        [610, 690],
        [730, 690],
        [730, 520],
      ],
      c.l1,
    ),
    poly(
      [
        [690, 690],
        [730, 690],
        [730, 580],
      ],
      c.d1,
    ),
    line(730, 520, 730, 506, c.d5, 3),
    line(610, 690, 580, 702, c.d4, 2),
    line(850, 690, 880, 702, c.d4, 2),
    // A log to sit on.
    rect(250, 668, 170, 30, c.d4, { rx: 15 }),
    ellipse(250 + 170 - 15, 683, 10, 15, c.l1),
    // The fire.
    line(450, 706, 548, 676, c.d5, 14),
    line(452, 676, 550, 706, c.d5, 14),
    path(
      'M500,560 Q556,628 536,676 Q520,702 500,702 Q470,702 462,672 Q452,634 486,612 Q480,590 500,560 Z',
      c.lamp,
    ),
    path('M500,610 Q530,650 518,680 Q510,696 500,696 Q484,694 482,676 Q480,652 500,610 Z', c.paper),
    ...range(14).map((i) =>
      circle(470 + rnd(i, 7) * 60, 540 - rnd(i, 8) * 170, 1.5 + rnd(i, 9) * 2, c.lamp, {
        opacity: 0.4 + rnd(i, 10) * 0.5,
      }),
    ),
  ]
}

/** A glasshouse lit from inside, the plants in silhouette against it. */
export function glasshouse(k: Kit): string[] {
  const { c } = k
  const ground = 680
  const x = 220
  const w = 560
  const top = 430
  const leaf = (lx: number, ly: number, s: number, rot: number) =>
    path(`M0,0 Q${12 * s},${-30 * s} 0,${-70 * s} Q${-12 * s},${-30 * s} 0,0 Z`, c.d2, {
      transform: `translate(${lx} ${ly}) rotate(${rot})`,
    })
  return [
    k.sky(ground, 0.45),
    k.stars(70, 340, 131),
    moon(k, 830, 190, 30),
    ridge([620, 590, 630, 600, 620], ground, c.d2),
    ...range(5).map((i) => pine(40 + i * 36, 660, 150 + rnd(i, 3) * 80, c.d1)),
    ...range(5).map((i) => pine(830 + i * 36, 660, 150 + rnd(i, 4) * 80, c.d1)),
    rect(0, ground, 1000, 320, c.d2),
    rect(
      0,
      ground,
      1000,
      320,
      k.lin([
        [0, c.a, 0.12],
        [1, c.ink, 0.88],
      ]),
    ),
    // The light it throws.
    k.glow(500, 520, 430, c.lamp, 0.4),
    k.pool(500, ground + 30, 380, 46, c.lamp, 0.45),
    // The glass: a long house with an arched roof.
    path(
      `M${x},${ground} L${x},${top} Q${x + w / 2},${top - 190} ${x + w},${top} L${x + w},${ground} Z`,
      k.lin([
        [0, c.paper, 0.9],
        [1, c.lamp, 0.9],
      ]),
    ),
    // Plants inside, dark against the light.
    ...range(9).map((i) => {
      const px = x + 40 + i * 60
      const h = 60 + rnd(i, 5) * 110
      return g([
        rect(px - 14, ground - 28, 28, 28, c.d3, { rx: 3 }),
        ...range(5).map((j) => leaf(px, ground - 26, h / 70, -50 + j * 25)),
      ])
    }),
    // A palm in the middle.
    line(500, ground - 20, 500, 400, c.d2, 10),
    ...range(7).map((j) =>
      path(
        `M500,404 Q${500 + (j - 3) * 50},${330 - Math.abs(j - 3) * 4} ${500 + (j - 3) * 76},${400 + Math.abs(j - 3) * 16}`,
        'none',
        {
          stroke: c.d2,
          'stroke-width': 9,
          'stroke-linecap': 'round',
        },
      ),
    ),
    // The frame: glazing bars and ribs.
    ...range(9).map((i) => {
      const bx = x + (i * w) / 8
      const t = i / 8
      const by = top - 4 * 95 * t * (1 - t)
      return line(bx, ground, bx, by, c.d5, i % 8 === 0 ? 8 : 4)
    }),
    path(`M${x},${top} Q${x + w / 2},${top - 190} ${x + w},${top}`, 'none', {
      stroke: c.d5,
      'stroke-width': 8,
    }),
    line(x, top, x + w, top, c.d5, 5),
    line(x, 560, x + w, 560, c.d5, 4),
    rect(x - 10, ground - 8, w + 20, 14, c.d5),
    rect(470, 570, 60, ground - 570, 'none', { stroke: c.d5, 'stroke-width': 6 }),
    circle(500, top - 108, 9, c.d5),
  ]
}

/** Balloons going up at dusk over the hills, their burners lit. */
export function balloons(k: Kit): string[] {
  const { c } = k
  const balloon = (x: number, y: number, s: number, tone: string, lit: boolean) =>
    g([
      ...(lit ? [k.glow(x, y + 30 * s, 150 * s, c.lamp, 0.55)] : []),
      path(
        `M${x},${y - 110 * s} C${x + 110 * s},${y - 110 * s} ${x + 110 * s},${y + 20 * s} ${x + 26 * s},${y + 96 * s} L${x - 26 * s},${y + 96 * s} C${x - 110 * s},${y + 20 * s} ${x - 110 * s},${y - 110 * s} ${x},${y - 110 * s} Z`,
        tone,
      ),
      path(
        `M${x},${y - 110 * s} C${x + 46 * s},${y - 110 * s} ${x + 46 * s},${y + 20 * s} ${x + 12 * s},${y + 96 * s} L${x - 12 * s},${y + 96 * s} C${x - 46 * s},${y + 20 * s} ${x - 46 * s},${y - 110 * s} ${x},${y - 110 * s} Z`,
        lit ? c.l2 : mix(tone, c.paper, 0.2),
      ),
      path(
        `M${x + 40 * s},${y - 100 * s} C${x + 110 * s},${y - 80 * s} ${x + 104 * s},${y + 20 * s} ${x + 26 * s},${y + 96 * s} L${x + 12 * s},${y + 96 * s} C${x + 70 * s},${y + 10 * s} ${x + 70 * s},${y - 60 * s} ${x + 40 * s},${y - 100 * s} Z`,
        c.ink,
        { opacity: 0.25 },
      ),
      line(x - 22 * s, y + 98 * s, x - 14 * s, y + 132 * s, c.d5, 1.5 * s),
      line(x + 22 * s, y + 98 * s, x + 14 * s, y + 132 * s, c.d5, 1.5 * s),
      ...(lit ? [circle(x, y + 106 * s, 7 * s, c.paper)] : []),
      rect(x - 16 * s, y + 130 * s, 32 * s, 24 * s, c.d5, { rx: 4 * s }),
    ])
  return [
    k.sky(760, 0.7),
    k.stars(50, 260, 141),
    k.glow(500, 760, 520, c.a, 0.35),
    ridge([640, 560, 620, 540, 630], 1000, c.d3),
    ridge([700, 660, 710, 650, 700], 1000, c.d2),
    ridge([770, 740, 780, 750, 770], 1000, c.d1),
    rect(
      0,
      700,
      1000,
      300,
      k.lin([
        [0, c.ink, 0],
        [1, c.ink, 0.8],
      ]),
    ),
    // A river catching the sky.
    path(
      'M300,1000 Q420,880 380,820 Q360,790 470,772 L510,772 Q450,800 490,850 Q560,920 520,1000 Z',
      c.a,
      {
        opacity: 0.35,
      },
    ),
    balloon(150, 330, 0.5, c.d4, false),
    balloon(860, 400, 0.6, c.d5, false),
    balloon(700, 250, 0.4, c.d4, false),
    balloon(330, 470, 0.85, c.a, true),
    balloon(580, 420, 1.15, c.d5, true),
  ]
}

/** An old picture house, the marquee lit and the street wet. */
export function pictureHouse(k: Kit): string[] {
  const { c } = k
  const street = 690
  return [
    k.sky(street, 0.5),
    k.stars(40, 200, 151),
    k.skyline(0, 1000, street, { minH: 260, maxH: 520, w: 110, fill: c.d2, salt: 31, lit: 0.16 }),
    // The street, holding the light.
    rect(0, street, 1000, 310, c.d2),
    rect(
      0,
      street,
      1000,
      310,
      k.lin([
        [0, c.a, 0.2],
        [1, c.ink, 0.9],
      ]),
    ),
    k.glow(500, 560, 460, c.lamp, 0.35),
    k.pool(500, street + 40, 400, 60, c.lamp, 0.5),
    ...range(10).map((i) => shimmer(k, 290 + i * 46, street, 7, 30, 40 + i)),
    // The front: a tall face with a fin.
    rect(270, 260, 460, street - 260, c.d4),
    rect(270, 260, 460, 16, c.d5),
    ...range(5).map((i) => rect(300 + i * 92, 300, 56, 120, c.d3, { rx: 28 })),
    rect(466, 150, 68, 330, c.d5, { rx: 6 }),
    rect(476, 160, 48, 310, c.a, { rx: 4 }),
    ...(['spade', 'heart', 'club', 'diamond'] as const).map((s, i) =>
      k.suit(s, 500, 204 + i * 72, 40, c.paper),
    ),
    k.star(500, 128, 30, c.lamp),
    k.glow(500, 128, 70, c.lamp, 0.6),
    // The marquee.
    poly(
      [
        [230, 520],
        [770, 520],
        [740, 470],
        [260, 470],
      ],
      c.d5,
    ),
    rect(230, 520, 540, 44, glass(k)),
    ...range(4).map((i) => rect(262 + i * 128, 532, 92, 6, c.d4, { opacity: 0.5 })),
    ...range(4).map((i) => rect(262 + i * 128, 546, 60, 6, c.d4, { opacity: 0.5 })),
    k.bulbs(236, 516, 764, 516, 26, 4, 0),
    k.bulbs(236, 568, 764, 568, 26, 4, 0),
    // Doors and the box office under it.
    rect(270, 572, 460, street - 572, c.d3),
    ...range(4).map((i) =>
      g([
        rect(300 + i * 104, 590, 84, street - 590, c.d5, { rx: 3 }),
        rect(308 + i * 104, 600, 30, 60, glass(k), { rx: 2 }),
        rect(346 + i * 104, 600, 30, 60, glass(k), { rx: 2 }),
      ]),
    ),
  ]
}
