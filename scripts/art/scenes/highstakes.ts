// The top of the ladder: the rooms you have to earn.

import { circle, ellipse, g, type Kit, line, mix, path, poly, range, rect, rnd } from '../kit'

/** The Penthouse: the whole city below, one lamp, a table set for a quiet game. */
export function penthouse(k: Kit): string[] {
  const { c } = k
  const floor = 720
  return [
    k.sky(floor, 0.75),
    k.stars(30, 200, 21),
    // The city, three layers deep.
    k.skyline(-20, 1020, floor, {
      minH: 240,
      maxH: 520,
      w: 70,
      fill: c.d2,
      salt: 31,
      lit: 0.22,
      win: c.d5,
    }),
    k.skyline(-20, 1020, floor, {
      minH: 150,
      maxH: 400,
      w: 84,
      fill: c.d3,
      salt: 41,
      lit: 0.3,
      win: c.l1,
    }),
    rect(
      0,
      0,
      1000,
      floor,
      k.lin([
        [0.5, c.a, 0],
        [1, c.a, 0.22],
      ]),
    ),
    k.skyline(-20, 1020, floor, {
      minH: 60,
      maxH: 230,
      w: 100,
      fill: c.d1,
      salt: 51,
      lit: 0.34,
      win: c.l2,
    }),
    // The glass: three tall panes and their frame.
    ...[0, 326, 660, 986].map((x) => rect(x, 0, 14, floor, c.ink)),
    rect(0, 96, 1000, 10, c.ink),
    ...[170, 500, 830].map((x) =>
      poly(
        [
          [x - 90, 106],
          [x - 40, 106],
          [x - 190, floor],
          [x - 240, floor],
        ],
        c.paper,
        { opacity: 0.035 },
      ),
    ),
    // The floor: polished, holding the city's colour.
    rect(0, floor, 1000, 280, c.d2),
    rect(
      0,
      floor,
      1000,
      280,
      k.lin([
        [0, c.a, 0.3],
        [0.3, c.ink, 0.25],
        [1, c.ink, 0.85],
      ]),
    ),
    rect(0, floor, 1000, 5, c.d4),
    // A rug, a low table, the lamp's pool.
    ellipse(540, 880, 360, 70, c.d3),
    ellipse(540, 880, 330, 60, 'none', { stroke: c.d4, 'stroke-width': 4 }),
    k.pool(560, 870, 300, 70, c.lamp, 0.34),
    // The lounge chair, in silhouette against the glass.
    path(
      'M150,870 L150,690 Q150,650 190,650 L230,650 Q262,650 262,690 L262,770 L400,770 Q430,770 430,800 L430,870 Z',
      c.d1,
    ),
    path('M150,870 L150,690 Q150,650 190,650 L200,650 L200,870 Z', c.d2),
    rect(262, 770, 168, 26, c.d3, { rx: 10 }),
    rect(160, 870, 14, 40, c.d1),
    rect(410, 870, 14, 40, c.d1),
    // The table: glass top, a decanter, two glasses, a short stack.
    ellipse(600, 838, 150, 30, c.d4),
    ellipse(600, 832, 150, 30, mix(c.d5, c.paper, 0.12)),
    k.pool(600, 832, 130, 24, c.lamp, 0.4),
    rect(500, 850, 10, 70, c.d1),
    rect(690, 850, 10, 70, c.d1),
    path(
      'M538,826 L538,776 Q538,764 550,760 L550,738 L566,738 L566,760 Q578,764 578,776 L578,826 Z',
      c.l1,
      { opacity: 0.9 },
    ),
    rect(538, 796, 40, 30, c.a),
    rect(548, 730, 20, 10, c.paper),
    ...[606, 642].map((x) =>
      g([
        rect(x, 800, 24, 28, c.l2, { opacity: 0.55, rx: 3 }),
        rect(x, 816, 24, 12, c.a, { rx: 3 }),
      ]),
    ),
    k.chips(700, 834, 5, 20),
    k.flatCard(660, 846, 36, -12, c.d5, 0.36),
    k.flatCard(626, 850, 36, 8, c.d5, 0.36),
    // The arc lamp.
    path('M880,930 Q900,330 640,372', 'none', {
      stroke: c.d4,
      'stroke-width': 8,
      'stroke-linecap': 'round',
    }),
    ellipse(880, 934, 54, 12, c.d3),
    k.cone(620, 404, 110, 830, 380, c.lamp, 0.2),
    k.glow(620, 400, 130, c.lamp, 0.5),
    path('M556,404 A64,58 0 0 1 684,404 Z', c.d5),
    ellipse(620, 404, 64, 10, c.lamp),
    ellipse(620, 404, 30, 5, c.paper),
  ]
}

/** Monte Carlo: old money, lit from below, palms either side of the steps. */
export function montecarlo(k: Kit): string[] {
  const { c } = k
  const ground = 740
  const stone = mix(c.d5, c.paper, 0.18)
  const palm = (x: number, base: number, h: number, flip: 1 | -1) =>
    g(
      [
        path(`M0,0 Q${14},${-h * 0.5} ${-6},${-h}`, 'none', {
          stroke: c.d2,
          'stroke-width': 16,
          'stroke-linecap': 'round',
        }),
        ...range(7).map((i) => {
          const a = -Math.PI * 0.08 - (i * Math.PI * 0.84) / 6
          const len = 120 - Math.abs(i - 3) * 8
          const ex = -6 + Math.cos(a) * len
          const ey = -h + Math.sin(a) * len * 0.7 + 34
          return path(
            `M-6,${-h} Q${-6 + Math.cos(a) * len * 0.6},${-h + Math.sin(a) * len - 10} ${ex},${ey}`,
            'none',
            {
              stroke: i % 2 ? c.d2 : c.d3,
              'stroke-width': 13,
              'stroke-linecap': 'round',
            },
          )
        }),
      ],
      { transform: `translate(${x} ${base}) scale(${flip} 1)` },
    )
  const tower = (x: number) =>
    g([
      rect(x, 330, 110, ground - 330, c.d4),
      rect(
        x,
        330,
        110,
        ground - 330,
        k.lin([
          [0, c.ink, 0.35],
          [1, c.lamp, 0.12],
        ]),
      ),
      rect(x - 8, 322, 126, 14, stone),
      path(`M${x + 6},322 Q${x + 6},240 ${x + 55},228 Q${x + 104},240 ${x + 104},322 Z`, c.d5),
      path(
        `M${x + 55},228 Q${x + 104},240 ${x + 104},322 L${x + 80},322 Q${x + 82},256 ${x + 55},228 Z`,
        c.d3,
      ),
      line(x + 55, 228, x + 55, 176, stone, 5),
      circle(x + 55, 204, 8, stone),
      k.window(x + 30, 380, 50, 110, { arch: true, cols: 2, rows: 3, bar: c.d3 }),
      k.window(x + 30, 560, 50, 120, { arch: true, cols: 2, rows: 3, bar: c.d3 }),
    ])
  return [
    k.sky(ground, 0.4),
    k.stars(60, 300, 14),
    path(`M0,${ground} L0,650 Q200,560 420,640 Q700,540 1000,630 L1000,${ground} Z`, c.d1),
    k.glow(500, 620, 480, c.lamp, 0.22),
    tower(150),
    tower(740),
    // The central pavilion: pediment, entablature, six columns.
    rect(260, 392, 480, ground - 392, c.d3),
    ...range(5).map((i) =>
      k.window(296 + i * 86, 440, 64, ground - 440, {
        arch: true,
        cols: 2,
        rows: 4,
        bar: c.d3,
        glow: 0.7,
      }),
    ),
    poly(
      [
        [244, 356],
        [500, 250],
        [756, 356],
      ],
      stone,
    ),
    poly(
      [
        [290, 348],
        [500, 268],
        [710, 348],
      ],
      c.d4,
    ),
    circle(500, 318, 22, c.d2),
    circle(500, 318, 22, 'none', { stroke: stone, 'stroke-width': 4 }),
    line(500, 318, 500, 304, stone, 3),
    line(500, 318, 510, 322, stone, 3),
    rect(244, 356, 512, 38, stone),
    rect(244, 384, 512, 10, c.d5),
    ...range(6).map((i) => {
      const x = 268 + i * 86
      return g([
        rect(
          x,
          404,
          34,
          ground - 418,
          k.lin(
            [
              [0, stone],
              [0.5, c.l2],
              [1, c.d5],
            ],
            'h',
          ),
        ),
        rect(x - 6, 394, 46, 12, stone, { rx: 2 }),
        rect(x - 6, ground - 16, 46, 16, stone, { rx: 2 }),
      ])
    }),
    // The steps and the carpet, lit from the doors.
    ...range(4).map((i) =>
      g([
        rect(230 - i * 26, ground + i * 26, 540 + i * 52, 26, i % 2 ? c.d4 : c.d5),
        rect(230 - i * 26, ground + i * 26, 540 + i * 52, 4, c.l1, { opacity: 0.6 }),
      ]),
    ),
    poly(
      [
        [440, ground],
        [560, ground],
        [600, ground + 104],
        [400, ground + 104],
      ],
      c.a,
      { opacity: 0.85 },
    ),
    poly(
      [
        [440, ground],
        [560, ground],
        [600, ground + 104],
        [400, ground + 104],
      ],
      k.lin([
        [0, c.paper, 0.4],
        [1, c.ink, 0.25],
      ]),
    ),
    rect(0, ground + 104, 1000, 160, c.d2),
    rect(
      0,
      ground + 104,
      1000,
      160,
      k.lin([
        [0, c.lamp, 0.16],
        [0.5, c.ink, 0.3],
        [1, c.ink, 0.9],
      ]),
    ),
    // A fountain in the forecourt.
    ellipse(500, 930, 150, 30, c.d4),
    ellipse(500, 922, 150, 30, stone),
    ellipse(500, 922, 132, 23, mix(c.d3, c.a, 0.2)),
    rect(490, 880, 20, 42, stone),
    ellipse(500, 880, 44, 9, stone),
    ...[-1, 1].map((d) =>
      path(`M500,872 Q${500 + d * 30},800 ${500 + d * 64},914`, 'none', {
        stroke: c.paper,
        'stroke-width': 5,
        opacity: 0.6,
        'stroke-linecap': 'round',
      }),
    ),
    line(500, 876, 500, 826, c.paper, 5, { opacity: 0.7 }),
    palm(96, ground + 104, 330, 1),
    palm(904, ground + 104, 330, -1),
  ]
}

/** Vegas Championship: the strip, searchlights up, every bulb on. */
export function vegas(k: Kit): string[] {
  const { c } = k
  const ground = 770
  const tower = (x: number, top: number, w: number, fill: string, salt: number) =>
    g([
      rect(x, top, w, ground - top, fill),
      rect(
        x,
        top,
        w,
        ground - top,
        k.lin([
          [0, c.ink, 0],
          [1, c.ink, 0.35],
        ]),
      ),
      ...range(Math.floor((ground - top - 30) / 20)).flatMap((r) =>
        range(Math.floor((w - 14) / 16)).map((i) =>
          rect(x + 10 + i * 16, top + 18 + r * 20, 9, 11, c.lamp, {
            opacity: rnd(r * 31 + i, salt) > 0.45 ? 0.25 + rnd(r + i * 7, salt + 1) * 0.7 : 0.06,
          }),
        ),
      ),
    ])
  return [
    k.sky(ground, 0.55),
    // Searchlights.
    ...[
      [180, 20, 90],
      [400, 330, 110],
      [500, 640, 120],
      [640, 940, 100],
      [860, 760, 80],
    ].map(([x, tx, w]) =>
      poly(
        [
          [x - 8, ground - 60],
          [x + 8, ground - 60],
          [tx + w, -20],
          [tx - w, -20],
        ],
        k.lin(
          [
            [0, c.lamp, 0],
            [0.5, c.lamp, 0.1],
            [1, c.lamp, 0.3],
          ],
          [0, 0, 0, 1],
        ),
      ),
    ),
    k.stars(30, 200, 2),
    k.skyline(-10, 1010, ground, {
      minH: 120,
      maxH: 280,
      w: 80,
      fill: c.d1,
      salt: 61,
      lit: 0.25,
      win: c.d5,
    }),
    // The hotels: a stepped deco tower between two slabs.
    tower(120, 380, 150, c.d3, 3),
    tower(730, 340, 150, c.d3, 5),
    tower(280, 470, 110, c.d2, 7),
    tower(610, 440, 110, c.d2, 9),
    tower(400, 300, 200, c.d4, 11),
    rect(430, 236, 140, 68, c.d4),
    rect(462, 180, 76, 60, c.d4),
    line(500, 180, 500, 96, c.d5, 6),
    k.glow(500, 96, 60, c.a, 0.8),
    circle(500, 96, 9, c.paper),
    rect(392, 296, 216, 10, c.a),
    rect(424, 232, 152, 8, c.a),
    rect(456, 176, 88, 8, c.a),
    k.bulbs(400, 316, 600, 316, 14, 3),
    // The marquee out front.
    k.glow(500, 650, 300, c.a, 0.45),
    rect(476, 700, 48, 80, c.d2),
    rect(330, 560, 340, 150, c.d1, { rx: 22 }),
    rect(344, 574, 312, 122, c.a, { rx: 14 }),
    rect(
      344,
      574,
      312,
      122,
      k.lin([
        [0, c.paper, 0.3],
        [1, c.ink, 0.2],
      ]),
      { rx: 14 },
    ),
    k.star(500, 632, 46, c.paper),
    k.star(410, 640, 20, c.l2),
    k.star(590, 640, 20, c.l2),
    k.bulbs(352, 566, 648, 566, 16, 4),
    k.bulbs(352, 704, 648, 704, 16, 4),
    k.bulbs(336, 590, 336, 680, 5, 4),
    k.bulbs(664, 590, 664, 680, 5, 4),
    // The strip itself: tail lights and head lights, smeared.
    rect(0, ground, 1000, 230, c.d2),
    rect(
      0,
      ground,
      1000,
      230,
      k.lin([
        [0, c.a, 0.25],
        [0.3, c.ink, 0.3],
        [1, c.ink, 0.9],
      ]),
    ),
    ...range(14).map((i) =>
      rect(
        rnd(i, 13) * 900,
        ground + 30 + i * 13,
        120 + rnd(i, 14) * 260,
        4,
        i % 2 ? c.lamp : c.a,
        { opacity: 0.2 + rnd(i, 15) * 0.4, rx: 2 },
      ),
    ),
    // Palms on the median.
    ...[70, 936].map((x, j) =>
      g([
        line(x, ground + 16, x + (j ? -10 : 10), ground - 190, c.ink, 12),
        ...range(7).map((i) => {
          const a = -Math.PI * 0.05 - (i * Math.PI * 0.9) / 6
          const px = x + (j ? -10 : 10)
          return path(
            `M${px},${ground - 190} Q${px + Math.cos(a) * 60},${ground - 200 + Math.sin(a) * 90} ${px + Math.cos(a) * 110},${ground - 150 + Math.sin(a) * 60}`,
            'none',
            { stroke: c.ink, 'stroke-width': 11, 'stroke-linecap': 'round' },
          )
        }),
      ]),
    ),
  ]
}

/** The Main Event: the final table, the lights, and the cup everyone came for. */
export function mainevent(k: Kit): string[] {
  const { c } = k
  const floor = 640
  const [tx, ty] = [500, 720]
  const gold = k.lin(
    [
      [0, c.d5],
      [0.3, c.l2],
      [0.55, c.a],
      [1, c.d4],
    ],
    'h',
  )
  return [
    rect(0, 0, 1000, floor, c.d1),
    rect(
      0,
      0,
      1000,
      floor,
      k.rad(
        [
          [0, c.a, 0.2],
          [1, c.a, 0],
        ],
        0.5,
        0.75,
        0.7,
      ),
    ),
    // The stage: a riser, a floor.
    rect(0, floor, 1000, 360, c.d2),
    rect(
      0,
      floor,
      1000,
      360,
      k.lin([
        [0, c.ink, 0.1],
        [1, c.ink, 0.8],
      ]),
    ),
    rect(0, floor - 3, 1000, 6, c.d4, { opacity: 0.7 }),
    // The lighting truss.
    rect(60, 96, 880, 8, c.d3),
    rect(60, 136, 880, 8, c.d3),
    ...range(22).map((i) =>
      line(60 + i * 40, i % 2 ? 100 : 140, 100 + i * 40, i % 2 ? 140 : 100, c.d3, 3),
    ),
    // Three beams, crossing on the cup.
    ...[
      [200, 300],
      [500, 280],
      [800, 300],
    ].map(([x, w]) =>
      poly(
        [
          [x - 26, 196],
          [x + 26, 196],
          [500 + w / 2, floor + 150],
          [500 - w / 2, floor + 150],
        ],
        k.lin([
          [0, c.lamp, 0.36],
          [0.6, c.lamp, 0.12],
          [1, c.lamp, 0.02],
        ]),
      ),
    ),
    ...[200, 500, 800].map((x) => {
      const tilt = x < 500 ? 22 : x > 500 ? -22 : 0
      return g(
        [
          rect(-6, -60, 12, 30, c.d3),
          rect(-32, -34, 64, 70, c.d4, { rx: 8 }),
          rect(8, -34, 24, 70, c.d3, { rx: 8 }),
          k.glow(0, 40, 70, c.lamp, 0.7),
          ellipse(0, 36, 30, 9, c.paper),
        ],
        { transform: `translate(${x} 164) rotate(${-tilt})` },
      )
    }),
    k.pool(500, 800, 470, 130, c.lamp, 0.3),
    // The plinth and the cup.
    rect(440, 520, 120, 200, c.d3),
    rect(500, 520, 60, 200, c.d2),
    rect(426, 506, 148, 18, c.d4, { rx: 3 }),
    k.glow(500, 400, 190, c.a, 0.4),
    ...[-1, 1].map((d) =>
      path(
        `M${500 + d * 64},336 Q${500 + d * 128},340 ${500 + d * 112},392 Q${500 + d * 100},430 ${500 + d * 46},432`,
        'none',
        { stroke: c.a, 'stroke-width': 13, 'stroke-linecap': 'round' },
      ),
    ),
    path('M428,310 L572,310 Q572,440 500,462 Q428,440 428,310 Z', gold),
    rect(420, 298, 160, 18, c.l2, { rx: 6 }),
    rect(488, 458, 24, 26, gold),
    path('M452,506 L548,506 L530,482 L470,482 Z', gold),
    k.star(500, 376, 30, c.paper),
    path('M446,318 L462,318 Q462,410 486,446 Q448,420 446,318 Z', c.paper, { opacity: 0.5 }),
    // Confetti.
    ...range(60).map((i) => {
      const x = 90 + rnd(i, 21) * 820
      const y = 200 + rnd(i, 22) * 420
      return rect(-7, -3, 14, 6, [c.a, c.l1, c.paper, c.l2][i % 4], {
        transform: `translate(${Math.round(x)} ${Math.round(y)}) rotate(${Math.round(rnd(i, 23) * 180)})`,
        opacity: 0.35 + rnd(i, 24) * 0.6,
        rx: 1,
      })
    }),
    // The final table, in front: nine stacks and a river.
    k.roundTable(tx, ty, 400, { ry: 96, legH: 190, lit: 0.42 }),
    ...range(5).map((i) => k.flatCard(404 + i * 48, 712, 38, 0, c.paper, 0.4)),
    k.suit('spade', 404, 712, 11, c.d2),
    k.suit('heart', 452, 712, 11, c.a),
    k.suit('heart', 500, 712, 11, c.a),
    k.suit('club', 548, 712, 11, c.d2),
    k.suit('diamond', 596, 712, 11, c.a),
    ...[
      [170, 716, 7],
      [226, 752, 4],
      [300, 772, 9],
      [372, 786, 5],
      [640, 786, 6],
      [704, 770, 10],
      [778, 752, 5],
      [832, 716, 8],
    ].map(([x, y, n], i) => k.chips(x, y, n, 22, i % 2 ? { a: c.l2, b: c.d5 } : {})),
    k.chips(476, 776, 3, 22),
    k.chip(530, 770, 19, c.l1),
    k.chip(560, 782, 19),
  ]
}

/** The Invitational: a long private hall, one table, and the letter that got you in. */
export function invitational(k: Kit): string[] {
  const { c } = k
  const floor = 600
  const [tx, ty] = [500, 690]
  const gold = k.lin(
    [
      [0, c.d4],
      [0.3, c.l2],
      [0.55, c.a],
      [1, c.d4],
    ],
    'h',
  )
  const column = (x: number, w: number) =>
    g([
      rect(
        x - w / 2,
        110,
        w,
        floor - 110,
        k.lin(
          [
            [0, c.d2],
            [0.35, c.d5],
            [0.6, c.d3],
            [1, c.d1],
          ],
          'h',
        ),
      ),
      ...range(3).map((i) =>
        rect(x - w / 4 + (i * w) / 4 - 1, 130, 2, floor - 150, c.ink, { opacity: 0.35 }),
      ),
      rect(x - w * 0.75, 92, w * 1.5, 22, gold, { rx: 3 }),
      rect(x - w * 0.75, floor - 16, w * 1.5, 20, gold, { rx: 3 }),
    ])
  return [
    k.room(floor, { wall: c.d1, floor: c.d1 }),
    // The tall arch at the end of the hall, and a moon over the mountains in it.
    path('M330,600 L330,250 Q330,80 500,80 Q670,80 670,250 L670,600 Z', gold),
    path('M344,600 L344,252 Q344,94 500,94 Q656,94 656,252 L656,600 Z', c.d2),
    path(
      'M344,600 L344,252 Q344,94 500,94 Q656,94 656,252 L656,600 Z',
      k.lin([
        [0, c.ink, 0.75],
        [0.7, c.a, 0.28],
        [1, c.lamp, 0.4],
      ]),
    ),
    ...range(14).map((i) =>
      circle(366 + rnd(i, 301) * 268, 150 + rnd(i, 302) * 190, 1.2 + rnd(i, 303) * 1.6, c.paper, {
        opacity: 0.4 + rnd(i, 304) * 0.5,
      }),
    ),
    k.glow(596, 316, 110, c.lamp, 0.5),
    circle(596, 316, 27, c.paper),
    path('M344,470 L420,372 L470,432 L540,346 L610,440 L656,398 L656,600 L344,600 Z', c.d3),
    path(
      'M540,346 L566,382 L548,392 L530,376 L516,388 Z M420,372 L440,398 L424,404 L406,392 Z',
      c.paper,
      {
        opacity: 0.75,
      },
    ),
    path('M344,530 Q430,476 520,520 Q600,552 656,500 L656,600 L344,600 Z', c.d1),
    // Glazing bars.
    rect(497, 94, 6, 506, c.ink),
    ...[260, 400].map((y) => rect(344, y, 312, 5, c.ink)),
    // The hall: columns marching toward it.
    column(74, 74),
    column(212, 54),
    column(788, 54),
    column(926, 74),
    // A runner to the table, lit from the window.
    poly(
      [
        [420, floor],
        [580, floor],
        [820, 1000],
        [180, 1000],
      ],
      c.d2,
    ),
    poly(
      [
        [436, floor],
        [564, floor],
        [780, 1000],
        [220, 1000],
      ],
      'none',
      { stroke: c.a, 'stroke-width': 4, opacity: 0.55 },
    ),
    // The chandelier: three tiers.
    k.cone(tx, 210, 200, ty + 10, 760, c.lamp, 0.2),
    line(tx, 0, tx, 90, c.d5, 5, { 'stroke-linecap': 'butt' }),
    k.glow(tx, 180, 260, c.lamp, 0.55),
    ...[
      [92, 74, 5],
      [146, 136, 7],
      [206, 200, 11],
    ].map(([y, r, n]) =>
      g([
        ellipse(tx, y, r, r * 0.15, 'none', { stroke: c.a, 'stroke-width': 7 }),
        k.bulbs(tx - r, y, tx + r, y, n, 7, r * 0.15),
      ]),
    ),
    ...[-1, 1].map((d) =>
      path(`M${tx},84 Q${tx + d * 90},120 ${tx + d * 200},206`, 'none', {
        stroke: c.d5,
        'stroke-width': 4,
      }),
    ),
    // The far chairs, then the table: a gold rail, a black cloth.
    ...[300, 430, 570, 700].map((x) => k.chairBack(x, ty + 60, 190, c.d3, c.d2)),
    k.roundTable(tx, ty, 380, { ry: 100, legH: 170, rail: gold, felt: c.d1, lit: 0.5 }),
    ellipse(tx, ty, 268, 62, 'none', { stroke: c.a, 'stroke-width': 3, opacity: 0.6 }),
    ...[
      [214, 684, 11],
      [272, 726, 14],
      [728, 726, 13],
      [786, 684, 10],
      [380, 640, 9],
      [620, 640, 12],
    ].map(([x, y, n], i) =>
      k.chips(x, y, n, 21, i % 2 ? { a: c.l2, b: c.a } : { a: c.a, b: c.d3 }),
    ),
    ...range(5).map((i) => k.flatCard(412 + i * 44, 688, 34, 0, c.paper, 0.4)),
    // The invitation, in front of you, with its seal.
    g(
      [
        rect(-104, -62, 208, 124, c.ink, { rx: 5, opacity: 0.5, transform: 'translate(6 12)' }),
        rect(-104, -62, 208, 124, c.paper, { rx: 5 }),
        rect(-94, -52, 188, 104, 'none', { stroke: c.a, 'stroke-width': 3, rx: 3 }),
        path('M-104,-58 L0,20 L104,-58', 'none', { stroke: c.d5, 'stroke-width': 3, opacity: 0.7 }),
        circle(0, 16, 24, c.d4),
        circle(0, 14, 23, c.a),
        k.suit('spade', 0, 13, 24, c.d2),
      ],
      { transform: 'translate(500 892) rotate(-5)' },
    ),
  ]
}
