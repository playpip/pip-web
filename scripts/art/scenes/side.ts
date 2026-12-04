// The side tables, and the rooms off the ladder: the same game under different
// pressure, each in a room that says what the pressure is.

import {
  circle,
  ellipse,
  g,
  type Kit,
  line,
  mix,
  path,
  poly,
  type Pt,
  range,
  rect,
  rnd,
} from '../kit'

/** A curl of steam rising from (x, y). */
const steam = (k: Kit, x: number, y: number, h = 60) =>
  path(`M${x},${y} q-12,${-h * 0.25} 0,${-h * 0.5} q12,${-h * 0.25} 0,${-h * 0.5}`, 'none', {
    stroke: k.c.paper,
    'stroke-width': 4,
    opacity: 0.35,
    'stroke-linecap': 'round',
  })

/** A mug on a table, handle to the right. */
const mug = (k: Kit, x: number, y: number, s = 1, fill = k.c.l2) =>
  g([
    path(
      `M${x + 13 * s},${y - 20 * s} q${14 * s},0 ${14 * s},${10 * s} q0,${10 * s} ${-14 * s},${10 * s}`,
      'none',
      {
        stroke: fill,
        'stroke-width': 4 * s,
      },
    ),
    rect(x - 14 * s, y - 28 * s, 28 * s, 28 * s, fill, { rx: 4 * s }),
    ellipse(x, y - 28 * s, 14 * s, 4 * s, k.c.d3),
  ])

/** A bar stool standing on (x, y). */
const stool = (k: Kit, x: number, y: number, h: number, seat = k.c.d5) =>
  g([
    ellipse(x, y, 36, 8, k.c.d1),
    rect(x - 5, y - h, 10, h, k.c.d3),
    ellipse(x, y - h * 0.4, 26, 5, 'none', { stroke: k.c.d3, 'stroke-width': 4 }),
    rect(x - 44, y - h - 8, 88, 20, k.c.d3, { rx: 10 }),
    ellipse(x, y - h - 8, 44, 12, seat),
  ])

/** The Red-Eye: the night train, the city streaking past, blinds up every three hands. */
export function redeye(k: Kit): string[] {
  const { c } = k
  const [wx, wy, ww, wh] = [150, 210, 700, 310]
  const seat = (flip: 1 | -1) =>
    g(
      [
        path(
          'M0,0 L0,-360 Q0,-420 50,-420 L90,-420 Q130,-420 132,-370 L140,-150 L260,-150 Q290,-150 290,-120 L290,0 Z',
          c.d3,
        ),
        path('M0,0 L0,-360 Q0,-420 50,-420 L62,-420 L62,0 Z', c.d2),
        rect(56, -410, 76, 90, c.l1, { rx: 16 }),
        rect(140, -150, 150, 30, c.d4, { rx: 12 }),
        rect(0, -24, 290, 24, c.d2),
      ],
      { transform: `translate(${flip === 1 ? 20 : 980} 900) scale(${flip} 1)` },
    )
  return [
    rect(0, 0, 1000, 1000, c.d1),
    rect(
      0,
      0,
      1000,
      1000,
      k.rad(
        [
          [0, c.a, 0.14],
          [1, c.a, 0],
        ],
        0.5,
        0.6,
        0.7,
      ),
    ),
    // The window: night outside, and everything in it moving.
    rect(wx, wy, ww, wh, c.ink, { rx: 46 }),
    g(
      [
        rect(
          wx,
          wy,
          ww,
          wh,
          k.lin([
            [0, c.ink],
            [0.7, c.d2],
            [1, c.d4],
          ]),
        ),
        k.glow(690, 290, 110, c.paper, 0.2),
        circle(690, 290, 30, c.paper),
        g(
          range(22).map((i) =>
            circle(wx + rnd(i, 71) * ww, wy + 14 + rnd(i, 72) * 130, 1 + rnd(i, 73), c.paper, {
              opacity: 0.5,
            }),
          ),
        ),
        k.skyline(wx - 20, wx + ww + 20, wy + wh, {
          minH: 30,
          maxH: 120,
          w: 60,
          fill: c.d1,
          salt: 77,
          lit: 0.3,
          win: c.l1,
        }),
        // Lights smeared by speed.
        ...range(26).map((i) => {
          const w = 60 + rnd(i, 81) * 300
          return rect(
            wx + rnd(i, 82) * ww - w / 2,
            wy + 150 + rnd(i, 83) * 150,
            w,
            3 + rnd(i, 84) * 4,
            i % 3 ? c.lamp : c.a,
            {
              opacity: 0.25 + rnd(i, 85) * 0.6,
              rx: 3,
            },
          )
        }),
        poly(
          [
            [wx + 80, wy],
            [wx + 200, wy],
            [wx + 60, wy + wh],
            [wx - 60, wy + wh],
          ],
          c.paper,
          { opacity: 0.05 },
        ),
      ],
      { 'clip-path': k.clip(rect(wx, wy, ww, wh, '#fff', { rx: 46 })) },
    ),
    rect(wx, wy, ww, wh, 'none', { rx: 46, stroke: c.d4, 'stroke-width': 14 }),
    rect(wx - 4, wy - 4, ww + 8, 46, c.d3, { rx: 16 }),
    line(500, wy + 42, 500, wy + 84, c.d5, 3),
    circle(500, wy + 88, 6, c.d5),
    // The luggage rack.
    rect(90, 120, 820, 8, c.d4, { rx: 4 }),
    ...range(8).map((i) => line(110 + i * 111, 128, 110 + i * 111, 150, c.d3, 4)),
    rect(90, 148, 820, 5, c.d3),
    rect(200, 52, 170, 68, c.d3, { rx: 10 }),
    rect(256, 40, 58, 14, 'none', { stroke: c.d3, 'stroke-width': 6, rx: 6 }),
    path('M620,120 L630,70 Q640,48 680,48 L740,48 Q780,48 790,70 L800,120 Z', c.d2),
    // The seats, the floor.
    rect(0, 900, 1000, 100, c.ink, { opacity: 0.6 }),
    seat(1),
    seat(-1),
    // The reading light and the table under the window.
    k.pendant(500, 176, 150, 640, 520, { shape: 'disc', o: 0.22, cord: 150 }),
    rect(486, 660, 28, 240, c.d2),
    rect(440, 890, 120, 14, c.d3, { rx: 4 }),
    poly(
      [
        [310, 588],
        [690, 588],
        [730, 656],
        [270, 656],
      ],
      c.d4,
    ),
    poly(
      [
        [310, 588],
        [690, 588],
        [730, 656],
        [270, 656],
      ],
      k.rad(
        [
          [0, c.lamp, 0.45],
          [1, c.lamp, 0],
        ],
        0.5,
        0.4,
        0.6,
      ),
    ),
    rect(270, 656, 460, 14, c.d2, { rx: 4 }),
    ...range(3).map((i) => k.flatCard(450 + i * 46, 612, 38, 0, c.paper, 0.4)),
    k.suit('heart', 450, 612, 11, c.a),
    k.suit('club', 496, 612, 11, c.d2),
    k.suit('heart', 542, 612, 11, c.a),
    k.flatCard(480, 642, 38, -10, c.d5, 0.4),
    k.flatCard(516, 643, 38, 8, c.d5, 0.4),
    k.chips(360, 632, 4, 20),
    k.chips(402, 644, 2, 20, { a: c.l2, b: c.d5 }),
    k.chips(640, 630, 5, 20),
    mug(k, 620, 606, 0.8),
    steam(k, 618, 578, 44),
  ]
}

/** The Study: books to the ceiling, a slow clock, and stacks deep enough to think. */
export function study(k: Kit): string[] {
  const { c } = k
  const floor = 690
  const tones = [c.d2, c.d3, c.d4, c.d3, c.d5, c.d2, c.d4]
  const shelf = (y: number, row: number) => {
    const out: string[] = []
    let x = 44
    let i = 0
    while (x < 950) {
      const w = 14 + rnd(i, row * 9 + 1) * 22
      const h = 70 + rnd(i, row * 9 + 2) * 36
      const gap = rnd(i, row * 9 + 3) > 0.9
      if (!gap) {
        const lean = rnd(i, row * 9 + 4) > 0.93 ? 12 : 0
        const fill =
          rnd(i, row * 9 + 5) > 0.93 ? c.l1 : tones[Math.floor(rnd(i, row * 9 + 6) * tones.length)]
        out.push(
          g(
            [
              rect(0, -h, w, h, fill, { rx: 2 }),
              rect(2, -h + 12, w - 4, 4, c.l1, { opacity: 0.35 }),
              rect(2, -h + 22, w - 4, 2, c.l1, { opacity: 0.25 }),
            ],
            { transform: `translate(${Math.round(x)} ${y}) rotate(${lean})` },
          ),
        )
      }
      x += w + (gap ? 30 : 3)
      i += 1
    }
    return g([
      ...out,
      rect(30, y, 940, 12, c.d3),
      rect(30, y + 12, 940, 5, c.ink, { opacity: 0.5 }),
    ])
  }
  return [
    k.room(floor, { wall: c.d1 }),
    ...range(4).map((r) => shelf(210 + r * 128, r)),
    rect(30, 60, 12, floor - 60, c.d3),
    rect(958, 60, 12, floor - 60, c.d3),
    rect(30, 60, 940, 14, c.d3),
    rect(
      0,
      0,
      1000,
      floor,
      k.rad(
        [
          [0, c.ink, 0],
          [1, c.ink, 0.6],
        ],
        0.56,
        0.7,
        0.75,
      ),
    ),
    // A rug.
    ellipse(520, 880, 430, 84, c.d3),
    ellipse(520, 880, 396, 72, 'none', { stroke: c.d4, 'stroke-width': 5 }),
    ellipse(520, 880, 360, 62, 'none', { stroke: c.d2, 'stroke-width': 3 }),
    k.pool(600, 860, 360, 90, c.lamp, 0.3),
    // The standing lamp, and its light.
    k.cone(330, 380, 120, 860, 620, c.lamp, 0.2),
    rect(325, 380, 10, 470, c.d4),
    ellipse(330, 852, 46, 10, c.d4),
    k.glow(330, 370, 170, c.lamp, 0.5),
    poly(
      [
        [280, 384],
        [380, 384],
        [356, 300],
        [304, 300],
      ],
      k.lin([
        [0, c.l2],
        [1, c.lamp],
      ]),
    ),
    // The wingback, turned toward the table.
    g(
      [
        rect(14, -26, 14, 30, c.d1),
        rect(196, -26, 14, 30, c.d1),
        path(
          'M0,-20 L0,-250 Q-4,-350 60,-356 Q110,-358 112,-300 L120,-160 L214,-160 Q236,-160 236,-136 L236,-20 Z',
          c.d3,
        ),
        path('M0,-20 L0,-250 Q-4,-350 60,-356 L50,-20 Z', c.d2),
        path('M70,-340 Q150,-330 150,-270 L146,-210 L116,-210 L112,-300 Q110,-340 70,-340 Z', c.d4),
        rect(110, -176, 126, 34, c.d4, { rx: 14 }),
        rect(20, -110, 216, 26, c.d2, { opacity: 0.6 }),
      ],
      { transform: 'translate(150 880)' },
    ),
    // The baize table: deep stacks, a hand, a glass.
    ellipse(640, 900, 190, 26, c.ink, { opacity: 0.5 }),
    ...[500, 780].map((x) => rect(x - 8, 770, 16, 120, c.d2)),
    poly(
      [
        [470, 700],
        [810, 700],
        [846, 770],
        [434, 770],
      ],
      c.d5,
    ),
    poly(
      [
        [484, 708],
        [796, 708],
        [826, 762],
        [454, 762],
      ],
      mix(c.a, c.d4, 0.3),
    ),
    poly(
      [
        [484, 708],
        [796, 708],
        [826, 762],
        [454, 762],
      ],
      k.rad(
        [
          [0, c.lamp, 0.4],
          [1, c.lamp, 0],
        ],
        0.4,
        0.4,
        0.7,
      ),
    ),
    rect(434, 770, 412, 16, c.d3, { rx: 3 }),
    k.chips(700, 730, 12, 19),
    k.chips(740, 742, 15, 19, { a: c.l2, b: c.d5 }),
    k.chips(782, 734, 10, 19),
    k.chips(720, 756, 8, 19, { a: c.l2, b: c.d5 }),
    k.chips(764, 758, 11, 19),
    k.flatCard(560, 740, 42, -12, c.paper, 0.4),
    k.flatCard(604, 742, 42, 8, c.paper, 0.4),
    k.suit('spade', 558, 740, 12, c.d2),
    k.suit('diamond', 606, 742, 12, c.a),
    rect(500, 716, 24, 30, c.l2, { opacity: 0.5, rx: 3 }),
    rect(500, 732, 24, 14, c.a, { rx: 3 }),
    // A stack of books by the chair.
    ...range(4).map((i) =>
      rect(60 + (i % 2) * 8, 866 - i * 16, 84 - (i % 2) * 14, 14, [c.d4, c.d5, c.d3, c.a][i], {
        rx: 2,
      }),
    ),
  ]
}

/** The Duel: two chairs, one table, one light. Nothing else in the room matters. */
export function duel(k: Kit): string[] {
  const { c } = k
  const floor = 640
  return [
    k.room(floor),
    ...range(8).map((i) =>
      line(500 + (i - 3.5) * 60, floor, 500 + (i - 3.5) * 210, 1000, c.ink, 3, { opacity: 0.35 }),
    ),
    ...[730, 840].map((y) => rect(0, y, 1000, 3, c.ink, { opacity: 0.25 })),
    k.pool(500, 850, 430, 110, c.lamp, 0.36),
    k.chairSide(250, 850, 330, 1, c.d4, c.d3),
    k.chairSide(750, 850, 330, -1, c.d4, c.d3),
    k.roundTable(500, 640, 190, { legH: 205, ry: 50, lit: 0.5 }),
    // Two hands, two stacks, one card turned.
    k.flatCard(414, 640, 34, -8, c.d5, 0.38),
    k.flatCard(442, 644, 34, 10, c.d5, 0.38),
    k.flatCard(560, 640, 34, -8, c.d5, 0.38),
    k.flatCard(588, 644, 34, 10, c.d5, 0.38),
    k.flatCard(500, 630, 34, 0, c.paper, 0.38),
    k.suit('spade', 500, 630, 11, c.d2),
    k.chips(380, 652, 7, 19),
    k.chips(620, 652, 7, 19, { a: c.l2, b: c.d5 }),
    k.chip(486, 664, 17),
    k.chip(520, 660, 17, c.l1),
    k.pendant(500, 250, 170, 660, 560, { shape: 'cone', o: 0.34 }),
  ]
}

/** The Docks: crates for a table, a lantern for a light, a price on every head. */
export function docks(k: Kit): string[] {
  const { c } = k
  const water = 600
  const pier = 700
  const crate = (x: number, y: number, s: number, fill = c.d4) =>
    g([
      rect(x, y - s, s, s, fill),
      rect(
        x,
        y - s,
        s,
        s,
        k.lin(
          [
            [0, c.lamp, 0.18],
            [1, c.ink, 0.25],
          ],
          'h',
        ),
      ),
      rect(x + 5, y - s + 5, s - 10, s - 10, 'none', { stroke: c.d2, 'stroke-width': 9 }),
      line(x + 10, y - s + 10, x + s - 10, y - 10, c.d2, 9, { 'stroke-linecap': 'butt' }),
      rect(x, y - s, s, 5, c.l1, { opacity: 0.4 }),
    ])
  const crane = (x: number, s: number, fill: string) =>
    g(
      [
        line(-60, 0, -40, -260, fill, 9),
        line(60, 0, 40, -260, fill, 9),
        line(-52, -90, 52, -90, fill, 6),
        line(-46, -170, 46, -170, fill, 6),
        line(-52, -90, 46, -170, fill, 4),
        rect(-180, -276, 420, 16, fill),
        line(-180, -268, 0, -350, fill, 5),
        line(240, -268, 0, -350, fill, 5),
        line(0, -350, 0, -268, fill, 7),
        line(160, -260, 160, -180, fill, 3),
        rect(140, -180, 40, 26, fill),
      ],
      { transform: `translate(${x} ${water}) scale(${s})` },
    )
  return [
    k.sky(water, 0.5),
    k.stars(50, 320, 33),
    k.glow(760, 170, 130, c.paper, 0.22),
    circle(760, 170, 34, c.paper),
    crane(230, 0.82, c.d3),
    crane(620, 0.6, c.d2),
    // A freighter on the horizon.
    path(`M700,${water} L720,${water - 28} L960,${water - 28} L980,${water} Z`, c.d1),
    rect(880, water - 62, 50, 34, c.d1),
    ...range(4).map((i) => rect(740 + i * 32, water - 46, 26, 18, c.d2)),
    // Water, the moon on it.
    rect(0, water, 1000, pier - water, c.d2),
    rect(
      0,
      water,
      1000,
      pier - water,
      k.lin([
        [0, c.a, 0.2],
        [1, c.ink, 0.6],
      ]),
    ),
    ...range(7).map((i) =>
      rect(760 - 50 + i * 4, water + 10 + i * 12, 100 - i * 8, 4, c.paper, {
        opacity: 0.4 - i * 0.04,
        rx: 2,
      }),
    ),
    // The pier.
    rect(0, pier, 1000, 300, c.d3),
    ...range(7).map((i) =>
      rect(0, pier + 20 + i * i * 6 + i * 16, 1000, 4, c.ink, { opacity: 0.45 }),
    ),
    ...range(9).map((i) =>
      line(500 + (i - 4) * 110, pier, 500 + (i - 4) * 250, 1000, c.ink, 3, { opacity: 0.3 }),
    ),
    rect(
      0,
      pier,
      1000,
      300,
      k.lin([
        [0, c.ink, 0.25],
        [1, c.ink, 0.8],
      ]),
    ),
    rect(0, pier - 8, 1000, 12, c.d4),
    ...[60, 430, 940].map((x) =>
      g([
        rect(x - 16, pier - 46, 32, 46, c.d2, { rx: 5 }),
        rect(x - 22, pier - 54, 44, 14, c.d3, { rx: 6 }),
      ]),
    ),
    // The lantern post, and the light it throws.
    k.pool(420, 880, 460, 110, c.lamp, 0.36),
    rect(196, 300, 16, 600, c.d2),
    line(204, 330, 330, 330, c.d2, 12),
    line(204, 400, 290, 334, c.d2, 7),
    line(322, 334, 322, 372, c.d4, 3),
    k.cone(322, 420, 60, 900, 640, c.lamp, 0.22),
    k.glow(322, 404, 150, c.lamp, 0.7),
    poly(
      [
        [300, 380],
        [344, 380],
        [352, 392],
        [292, 392],
      ],
      c.d4,
    ),
    rect(302, 392, 40, 44, c.paper, { rx: 4 }),
    rect(302, 392, 40, 44, 'none', { stroke: c.d4, 'stroke-width': 5, rx: 4 }),
    rect(296, 436, 52, 8, c.d4, { rx: 3 }),
    // Rope, coiled and hung.
    ...range(3).map((i) =>
      ellipse(118, 880 - i * 12, 56, 14, 'none', { stroke: c.l1, 'stroke-width': 9, opacity: 0.8 }),
    ),
    path('M212,520 Q260,600 212,640', 'none', { stroke: c.l1, 'stroke-width': 7, opacity: 0.7 }),
    // The stack of crates.
    crate(590, 880, 150, c.d4),
    crate(744, 880, 150, c.d3),
    crate(640, 730, 130, c.d5),
    crate(774, 730, 110, c.d4),
    crate(700, 600, 100, c.d4),
    // A hook on a chain, hanging over them.
    line(830, 0, 830, 420, c.d3, 5),
    path('M830,420 L830,450 Q830,486 800,486 Q776,486 776,462', 'none', {
      stroke: c.d5,
      'stroke-width': 10,
      'stroke-linecap': 'round',
    }),
    // The crate they play on.
    poly(
      [
        [330, 772],
        [540, 772],
        [566, 820],
        [304, 820],
      ],
      c.d5,
    ),
    poly(
      [
        [330, 772],
        [540, 772],
        [566, 820],
        [304, 820],
      ],
      k.rad(
        [
          [0, c.lamp, 0.5],
          [1, c.lamp, 0],
        ],
        0.4,
        0.4,
        0.7,
      ),
    ),
    rect(304, 820, 262, 120, c.d4),
    rect(312, 828, 246, 104, 'none', { stroke: c.d2, 'stroke-width': 9 }),
    line(318, 834, 552, 926, c.d2, 9, { 'stroke-linecap': 'butt' }),
    k.flatCard(404, 792, 36, -10, c.paper, 0.4),
    k.flatCard(440, 794, 36, 8, c.paper, 0.4),
    k.suit('club', 403, 792, 11, c.d2),
    k.suit('diamond', 441, 794, 11, c.a),
    k.chips(350, 800, 5, 18),
    k.chips(500, 800, 8, 18, { a: c.l2, b: c.d5 }),
    k.chips(530, 812, 3, 18),
  ]
}

/** The All-Nighter: the diner counter at ten past three, the coffee still on. */
export function allnighter(k: Kit): string[] {
  const { c } = k
  const [wx, wy, ww, wh] = [110, 150, 600, 320]
  const counter = 610
  return [
    rect(0, 0, 1000, 1000, c.d1),
    rect(
      0,
      0,
      1000,
      1000,
      k.rad(
        [
          [0, c.a, 0.16],
          [1, c.a, 0],
        ],
        0.5,
        0.5,
        0.75,
      ),
    ),
    // The window: the street's neon through the blinds.
    k.glow(wx + ww / 2, wy + wh / 2, 460, c.a, 0.3),
    rect(
      wx,
      wy,
      ww,
      wh,
      k.lin([
        [0, c.a],
        [1, c.l1],
      ]),
    ),
    rect(
      wx,
      wy,
      ww,
      wh,
      k.rad(
        [
          [0, c.paper, 0.5],
          [1, c.paper, 0],
        ],
        0.7,
        0.4,
        0.6,
      ),
    ),
    ...range(15).map((i) => rect(wx, wy + i * 22, ww, 12, c.d2)),
    line(wx + ww - 50, wy, wx + ww - 50, wy + wh + 40, c.d4, 3),
    circle(wx + ww - 50, wy + wh + 44, 6, c.d4),
    rect(wx - 12, wy - 12, ww + 24, wh + 24, 'none', { stroke: c.d3, 'stroke-width': 14 }),
    rect(wx - 22, wy + wh + 10, ww + 44, 14, c.d4, { rx: 3 }),
    // The clock: ten past three.
    k.glow(850, 250, 120, c.paper, 0.14),
    circle(850, 250, 76, c.d4),
    circle(850, 250, 64, c.l2),
    ...range(12).map((i) => {
      const a = (i * Math.PI) / 6
      return line(
        850 + Math.cos(a) * 50,
        250 + Math.sin(a) * 50,
        850 + Math.cos(a) * 57,
        250 + Math.sin(a) * 57,
        c.d2,
        i % 3 ? 3 : 6,
      )
    }),
    line(850, 250, 884, 250, c.d2, 8),
    line(850, 250, 876, 208, c.d2, 5),
    circle(850, 250, 7, c.a),
    // Three small lamps over the counter.
    ...[250, 500, 750].map((x) =>
      k.pendant(x, 500, 84, counter + 30, 300, { shape: 'dome', o: 0.2, cord: 0 }),
    ),
    // The counter.
    poly(
      [
        [0, counter - 40],
        [1000, counter - 40],
        [1000, counter + 30],
        [0, counter + 30],
      ],
      c.d5,
    ),
    rect(
      0,
      counter - 40,
      1000,
      70,
      k.lin([
        [0, c.lamp, 0.34],
        [1, c.lamp, 0.04],
      ]),
    ),
    rect(0, counter + 30, 1000, 16, c.l1, { opacity: 0.6 }),
    rect(0, counter + 46, 1000, 300, c.d2),
    rect(
      0,
      counter + 46,
      1000,
      300,
      k.lin([
        [0, c.ink, 0.1],
        [1, c.ink, 0.7],
      ]),
    ),
    ...range(9).map((i) => rect(50 + i * 112, counter + 70, 6, 300, c.d3, { opacity: 0.7 })),
    rect(0, counter + 100, 1000, 10, c.d4, { opacity: 0.7 }),
    // The coffee pot on its plate, a cup, steam off both.
    rect(118, counter - 26, 110, 16, c.d2, { rx: 4 }),
    path(
      `M136,${counter - 26} L128,${counter - 78} Q126,${counter - 104} 150,${counter - 110} L196,${counter - 110} Q220,${counter - 104} 218,${counter - 78} L210,${counter - 26} Z`,
      c.l2,
      { opacity: 0.45 },
    ),
    path(
      `M134,${counter - 44} L130,${counter - 70} L216,${counter - 70} L212,${counter - 44} Q210,${counter - 26} 173,${counter - 26} Q136,${counter - 26} 134,${counter - 44} Z`,
      c.d2,
    ),
    rect(144, counter - 126, 58, 18, c.d3, { rx: 4 }),
    path(`M218,${counter - 96} q30,4 26,36 q-2,20 -30,22`, 'none', {
      stroke: c.d3,
      'stroke-width': 9,
    }),
    steam(k, 160, counter - 132, 70),
    steam(k, 188, counter - 138, 56),
    ellipse(330, counter - 2, 40, 9, c.l2),
    mug(k, 330, counter - 4, 1, c.paper),
    steam(k, 328, counter - 40, 50),
    // A short stack, a hand, and the board.
    ...range(3).map((i) => k.flatCard(520 + i * 50, counter - 14, 40, 0, c.paper, 0.4)),
    k.suit('spade', 520, counter - 14, 12, c.d2),
    k.suit('heart', 570, counter - 14, 12, c.a),
    k.suit('club', 620, counter - 14, 12, c.d2),
    k.flatCard(552, counter + 14, 40, -10, c.d5, 0.4),
    k.flatCard(592, counter + 15, 40, 8, c.d5, 0.4),
    k.chips(450, counter + 6, 3, 20),
    k.chips(700, counter, 2, 20, { a: c.l2, b: c.d5 }),
    k.chips(746, counter + 8, 4, 20),
    k.chip(664, counter + 16, 18, c.l1),
    // The stools.
    ...[170, 390, 610, 830].map((x) => stool(k, x, 990, 190)),
  ]
}

/** The Chop Shop: a car on the lift, a work lamp, a game on the oil drum. */
export function chopshop(k: Kit): string[] {
  const { c } = k
  const floor = 680
  const wheel = (x: number, y: number) =>
    g([
      circle(x, y, 44, c.ink),
      circle(x, y, 44, 'none', { stroke: c.d2, 'stroke-width': 8 }),
      circle(x, y, 20, c.d3),
      circle(x, y, 7, c.d1),
    ])
  const tool = (x: number, y: number, h: number) =>
    g([
      line(x, y, x, y + h, c.d4, 7),
      circle(x, y, 11, 'none', { stroke: c.d4, 'stroke-width': 6 }),
      circle(x, y + h, 8, c.d4),
    ])
  return [
    k.room(floor),
    // The shutter, down for the night, and a pegboard of tools.
    rect(590, 150, 340, floor - 150, c.d2),
    ...range(17).map((i) => rect(590, 164 + i * 30, 340, 5, c.ink, { opacity: 0.55 })),
    rect(578, 138, 364, 22, c.d3),
    rect(70, 210, 250, 190, c.d2, { rx: 6 }),
    ...range(6).map((i) => tool(100 + i * 38, 244 + (i % 2) * 14, 84 + (i % 3) * 16)),
    // The lift and the car on it.
    ...[300, 700].map((x) =>
      g([
        rect(x - 16, 190, 32, floor - 190 + 60, c.d3),
        rect(x - 2, 190, 18, floor - 190 + 60, c.d2),
        rect(x - 34, floor + 46, 68, 18, c.d4, { rx: 3 }),
      ]),
    ),
    rect(300, 480, 400, 14, c.d4),
    g(
      [
        path(
          'M0,0 L8,-40 Q14,-62 60,-68 L150,-76 L206,-134 Q216,-146 240,-146 L400,-146 Q424,-146 438,-132 L500,-76 L600,-62 Q636,-56 640,-24 L640,0 Z',
          c.d1,
        ),
        path('M222,-130 L384,-130 Q398,-130 408,-120 L452,-80 L176,-80 Z', c.d3),
        rect(310, -130, 10, 50, c.d1),
        path('M0,0 L8,-40 Q14,-62 60,-68 L600,-62 Q636,-56 640,-24', 'none', {
          stroke: c.a,
          'stroke-width': 4,
          opacity: 0.7,
        }),
        rect(604, -52, 34, 14, c.a, { rx: 4 }),
        rect(2, -44, 26, 12, c.lamp, { rx: 4, opacity: 0.8 }),
      ],
      { transform: 'translate(180 480)' },
    ),
    wheel(298, 486),
    wheel(700, 486),
    // The work lamp, hung from the chassis.
    k.pool(500, 850, 430, 110, c.lamp, 0.36),
    k.cone(500, 560, 70, 880, 620, c.lamp, 0.26),
    line(500, 486, 500, 536, c.d4, 3),
    k.glow(500, 552, 150, c.lamp, 0.75),
    rect(482, 532, 36, 12, c.d4, { rx: 3 }),
    rect(486, 544, 28, 34, c.paper, { rx: 12 }),
    ...range(3).map((i) => line(488 + i * 12, 544, 488 + i * 12, 578, c.d4, 2.5)),
    // The tool chest.
    rect(70, 560, 190, 300, c.a),
    rect(
      70,
      560,
      190,
      300,
      k.lin([
        [0, c.ink, 0.15],
        [1, c.ink, 0.55],
      ]),
    ),
    ...range(6).map((i) =>
      g([
        rect(82, 574 + i * 46, 166, 38, c.d5, { rx: 3 }),
        rect(130, 588 + i * 46, 70, 7, c.l2, { rx: 3 }),
      ]),
    ),
    ...[92, 224].map((x) => circle(x + 7, 868, 12, c.d2)),
    // The oil drum they play on, and two upturned crates to sit on.
    ellipse(500, 900, 150, 22, c.ink, { opacity: 0.5 }),
    rect(420, 730, 160, 170, c.d4),
    rect(
      420,
      730,
      160,
      170,
      k.lin(
        [
          [0, c.l1, 0.2],
          [0.5, c.ink, 0],
          [1, c.ink, 0.45],
        ],
        'h',
      ),
    ),
    ellipse(500, 900, 80, 16, c.d4),
    ...[780, 840].map((y) => rect(416, y, 168, 8, c.d5, { rx: 4 })),
    ellipse(500, 730, 80, 18, c.d5),
    k.pool(500, 730, 76, 16, c.lamp, 0.55),
    k.flatCard(476, 728, 30, -10, c.paper, 0.4),
    k.flatCard(506, 729, 30, 8, c.paper, 0.4),
    k.chips(540, 736, 4, 15, { a: c.l2, b: c.d5 }),
    k.chips(446, 736, 6, 15),
    ...[330, 670].map((x) =>
      g([
        rect(x - 54, 820, 108, 80, c.d3, { rx: 4 }),
        rect(x - 54, 820, 108, 10, c.d5, { rx: 4 }),
        ...range(3).map((i) => rect(x - 44 + i * 34, 838, 20, 54, c.d2)),
      ]),
    ),
    // Tyres, stacked.
    ...range(4).map((i) =>
      g([
        rect(770, 838 - i * 50, 170, 48, c.ink, { rx: 22 }),
        rect(770, 838 - i * 50, 170, 48, 'none', { stroke: c.d3, 'stroke-width': 5, rx: 22 }),
        rect(800, 852 - i * 50, 110, 6, c.d3, { rx: 3 }),
      ]),
    ),
  ]
}

/** The Vault: a door that weighs a ton, and a table for two in front of it. */
export function vault(k: Kit): string[] {
  const { c } = k
  const floor = 700
  const [dx, dy, dr] = [500, 410, 236]
  const steel = k.lin(
    [
      [0, c.l1],
      [0.5, c.a],
      [1, c.d4],
    ],
    [0, 0, 1, 1],
  )
  const boxes = (x0: number) =>
    g(
      range(8).flatMap((r) =>
        range(4).map((i) =>
          g([
            rect(x0 + i * 52, 110 + r * 72, 46, 64, c.d2, { rx: 3 }),
            rect(x0 + i * 52, 110 + r * 72, 46, 64, 'none', {
              stroke: c.d3,
              'stroke-width': 2,
              rx: 3,
            }),
            circle(x0 + i * 52 + 23, 110 + r * 72 + 40, 5, c.d4),
            rect(x0 + i * 52 + 13, 110 + r * 72 + 12, 20, 8, c.d3, { rx: 2 }),
          ]),
        ),
      ),
    )
  // A tiled floor running to a vanishing point behind the door.
  const vy = 420
  const rows = [floor, 742, 800, 884, 1000]
  const tile = (r: number, i: number): Pt[] => {
    const xAt = (col: number, y: number) => 500 + (col - 5) * 120 * ((y - vy) / (floor - vy))
    return [
      [xAt(i, rows[r]), rows[r]],
      [xAt(i + 1, rows[r]), rows[r]],
      [xAt(i + 1, rows[r + 1]), rows[r + 1]],
      [xAt(i, rows[r + 1]), rows[r + 1]],
    ]
  }
  return [
    rect(0, 0, 1000, floor, c.d1),
    boxes(22),
    boxes(776),
    rect(
      0,
      0,
      1000,
      floor,
      k.rad(
        [
          [0, c.ink, 0],
          [1, c.ink, 0.7],
        ],
        0.5,
        0.5,
        0.7,
      ),
    ),
    rect(0, floor, 1000, 300, c.d2),
    ...range(4).flatMap((r) =>
      range(10)
        .filter((i) => (i + r) % 2 === 0)
        .map((i) => poly(tile(r, i), c.d3)),
    ),
    rect(
      0,
      floor,
      1000,
      300,
      k.lin([
        [0, c.ink, 0.2],
        [1, c.ink, 0.8],
      ]),
    ),
    // The door: frame, face, bolts, the wheel.
    k.glow(dx, dy, 420, c.a, 0.22),
    circle(dx, dy, dr + 34, c.d2),
    circle(dx, dy, dr + 34, 'none', { stroke: c.d4, 'stroke-width': 6 }),
    circle(dx, dy, dr, steel),
    circle(dx, dy, dr - 30, 'none', { stroke: c.d3, 'stroke-width': 10, opacity: 0.7 }),
    circle(
      dx,
      dy,
      dr - 46,
      k.lin(
        [
          [0, c.d5],
          [1, c.d3],
        ],
        [0, 0, 1, 1],
      ),
    ),
    ...range(16).map((i) => {
      const a = (i * Math.PI) / 8
      return g([
        circle(dx + Math.cos(a) * (dr - 15), dy + Math.sin(a) * (dr - 15), 9, c.d3),
        circle(dx + Math.cos(a) * (dr - 15) - 2, dy + Math.sin(a) * (dr - 15) - 2, 5, c.l2),
      ])
    }),
    ...range(4).map((i) => {
      const a = (i * Math.PI) / 4 + Math.PI / 8
      return line(
        dx - Math.cos(a) * 128,
        dy - Math.sin(a) * 128,
        dx + Math.cos(a) * 128,
        dy + Math.sin(a) * 128,
        c.l1,
        13,
      )
    }),
    circle(dx, dy, 118, 'none', { stroke: c.l1, 'stroke-width': 13 }),
    ...range(8).map((i) => {
      const a = (i * Math.PI) / 4 + Math.PI / 8
      return circle(dx + Math.cos(a) * 136, dy + Math.sin(a) * 136, 13, c.l2)
    }),
    circle(dx, dy, 44, c.l1),
    circle(dx, dy, 26, c.d4),
    circle(dx, dy, 10, c.l2),
    // Hinges.
    ...[-110, 110].map((o) =>
      g([
        rect(dx + dr - 14, dy + o - 30, 76, 60, c.d4, { rx: 8 }),
        rect(dx + dr + 34, dy + o - 44, 26, 88, c.d5, { rx: 10 }),
      ]),
    ),
    // The lamp, and the table for two.
    k.pendant(500, 96, 220, 760, 760, { shape: 'disc', o: 0.16, cord: 0 }),
    k.pool(500, 880, 420, 100, c.lamp, 0.3),
    k.chairSide(280, 900, 250, 1, c.d3, c.d2),
    k.chairSide(720, 900, 250, -1, c.d3, c.d2),
    k.roundTable(500, 740, 170, { legH: 160, ry: 44, lit: 0.5 }),
    k.chips(400, 750, 9, 18),
    k.chips(436, 762, 6, 18, { a: c.l2, b: c.d5 }),
    k.chips(600, 750, 10, 18, { a: c.l2, b: c.d5 }),
    k.chips(564, 762, 7, 18),
    k.flatCard(486, 742, 32, -8, c.paper, 0.38),
    k.flatCard(516, 744, 32, 8, c.paper, 0.38),
    k.suit('spade', 485, 742, 10, c.d2),
    k.suit('spade', 517, 744, 10, c.d2),
  ]
}

/** The Big Pot: Omaha. Four cards each, and a mountain in the middle. */
export function bigpot(k: Kit): string[] {
  const { c } = k
  const [tx, ty] = [500, 720]
  // The pot: rows of stacks, tallest in the middle, drawn back to front.
  const pot: string[] = []
  for (let row = 0; row < 6; row++) {
    const span = 120 + row * 26
    const count = 5 + row
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1
      const x = tx + u * span + (rnd(row * 11 + i, 91) - 0.5) * 12
      const n = Math.max(
        1,
        Math.round((1 - Math.abs(u) ** 1.4) * (15 - row * 2.2) + rnd(row * 11 + i, 92) * 2),
      )
      const alt = (row + i) % 3
      pot.push(
        k.chips(
          x,
          ty - 40 + row * 17,
          n,
          21,
          alt === 0 ? {} : alt === 1 ? { a: c.l2, b: c.d5 } : { a: c.d5, b: c.d3 },
        ),
      )
    }
  }
  return [
    k.room(540),
    k.pool(tx, 980, 560, 90, c.lamp, 0.18),
    // The table fills the frame: we're sitting at it.
    ellipse(tx, ty + 44, 560, 200, c.d2),
    ellipse(tx, ty + 24, 560, 200, c.d4),
    ellipse(tx, ty + 14, 560, 200, c.d5),
    ellipse(tx, ty + 14, 510, 172, mix(c.a, c.d4, 0.45)),
    k.pool(tx, ty - 10, 470, 150, c.lamp, 0.5),
    ellipse(tx, ty + 14, 420, 132, 'none', { stroke: c.l1, 'stroke-width': 3, opacity: 0.4 }),
    k.pendant(tx, 250, 250, ty + 20, 900, { shape: 'cone', o: 0.26 }),
    ...pot,
    // Loose chips, sliding off the pile.
    ...range(14).map((i) =>
      k.chip(tx - 300 + rnd(i, 95) * 600, ty + 62 + rnd(i, 96) * 40, 19, [c.a, c.l1, c.d5][i % 3]),
    ),
    // Four cards: this is Omaha.
    ...range(4).map((i) =>
      g([
        k.flatCard(tx - 78 + i * 52, ty + 150, 54, -12 + i * 8, c.paper, 0.46),
        k.suit(
          (['spade', 'heart', 'club', 'diamond'] as const)[i],
          tx - 78 + i * 52,
          ty + 150,
          15,
          i % 2 ? c.a : c.d2,
        ),
      ]),
    ),
  ]
}

/** The Kitchen Table: no buy-in, the kettle on, win your way back in. */
export function kitchen(k: Kit): string[] {
  const { c } = k
  const floor = 680
  const top = 478
  const wood = mix(c.l2, c.d5, 0.45)
  const cupboard = (x: number, y: number, w: number, h: number, doors: number) =>
    g([
      rect(x, y, w, h, c.d3),
      ...range(doors).map((i) =>
        g([
          rect(x + 6 + (i * (w - 6)) / doors, y + 6, (w - 6) / doors - 6, h - 12, c.d4, { rx: 4 }),
          circle(
            x + 6 + (i * (w - 6)) / doors + (i % 2 ? 14 : (w - 6) / doors - 20),
            y + h / 2,
            5,
            c.l1,
          ),
        ]),
      ),
    ])
  return [
    k.room(floor, { wall: c.d2 }),
    // Tiles behind the worktop.
    ...range(4).flatMap((r) =>
      range(20).map((i) => rect(4 + i * 50, 322 + r * 38, 46, 34, c.d3, { opacity: 0.5, rx: 2 })),
    ),
    // The window over the sink: night, a moon, two plants on the sill.
    rect(
      110,
      150,
      240,
      190,
      k.lin([
        [0, c.ink],
        [1, c.d3],
      ]),
    ),
    circle(290, 206, 20, c.paper),
    k.glow(290, 206, 70, c.paper, 0.25),
    ...range(8).map((i) =>
      circle(126 + rnd(i, 55) * 200, 164 + rnd(i, 56) * 100, 1.5, c.paper, { opacity: 0.6 }),
    ),
    rect(228, 150, 5, 190, c.d5),
    rect(110, 242, 240, 5, c.d5),
    rect(102, 142, 256, 206, 'none', { stroke: c.d5, 'stroke-width': 12 }),
    rect(90, 346, 280, 14, c.d5, { rx: 3 }),
    ...[140, 320].map((x) =>
      g([
        ...[-1, 0, 1].map((d) =>
          path(`M${x},332 Q${x + d * 16},300 ${x + d * 26},278`, 'none', {
            stroke: c.a,
            'stroke-width': 7,
            'stroke-linecap': 'round',
          }),
        ),
        poly(
          [
            [x - 18, 322],
            [x + 18, 322],
            [x + 13, 348],
            [x - 13, 348],
          ],
          c.l1,
        ),
      ]),
    ),
    // Wall cupboards, base cupboards, the worktop.
    cupboard(420, 120, 270, 190, 3),
    cupboard(700, 120, 270, 190, 3),
    cupboard(0, top + 16, 1000, floor - top - 16, 8),
    rect(0, floor - 22, 1000, 22, c.d1),
    rect(0, top, 1000, 18, c.l1),
    rect(0, top + 18, 1000, 6, c.ink, { opacity: 0.4 }),
    // On the worktop: the tap, the kettle, a toaster, jars.
    path('M230,476 L230,420 Q230,396 260,396', 'none', {
      stroke: c.l2,
      'stroke-width': 8,
      'stroke-linecap': 'round',
    }),
    rect(166, 470, 128, 10, c.d2, { rx: 3 }),
    path('M640,478 L632,420 Q632,392 674,392 Q716,392 716,420 L708,478 Z', c.a),
    path('M716,420 q34,0 30,40', 'none', { stroke: c.a, 'stroke-width': 9 }),
    path('M632,430 l-26,-12 l4,14 Z', c.a),
    rect(660, 380, 28, 14, c.d5, { rx: 4 }),
    steam(k, 610, 408, 60),
    rect(790, 430, 110, 48, c.d5, { rx: 10 }),
    rect(810, 422, 28, 10, c.l1, { rx: 2 }),
    rect(852, 422, 28, 10, c.l1, { rx: 2 }),
    ...[380, 424].map((x, i) =>
      g([
        rect(x, 426 - i * 14, 34, 52 + i * 14, c.l1, { rx: 5, opacity: 0.8 }),
        rect(x - 2, 418 - i * 14, 38, 10, c.d5, { rx: 3 }),
      ]),
    ),
    // The floor: checks.
    ...range(3).flatMap((r) =>
      range(11)
        .filter((i) => (i + r) % 2 === 0)
        .map((i) => {
          const ys = [floor, 760, 860, 1000]
          const xAt = (col: number, y: number) =>
            500 + (col - 5.5) * 110 * ((y - 420) / (floor - 420))
          return poly(
            [
              [xAt(i, ys[r]), ys[r]],
              [xAt(i + 1, ys[r]), ys[r]],
              [xAt(i + 1, ys[r + 1]), ys[r + 1]],
              [xAt(i, ys[r + 1]), ys[r + 1]],
            ],
            c.d3,
          )
        }),
    ),
    rect(
      0,
      floor,
      1000,
      320,
      k.lin([
        [0, c.ink, 0.15],
        [1, c.ink, 0.8],
      ]),
    ),
    k.pool(500, 900, 440, 100, c.lamp, 0.3),
    // The table, two chairs, tea and a hand.
    k.chairSide(240, 910, 290, 1, wood, c.d4),
    k.chairSide(760, 910, 290, -1, wood, c.d4),
    k.roundTable(500, 730, 230, {
      legH: 180,
      ry: 62,
      felt: wood,
      rail: mix(c.l2, c.d5, 0.2),
      lit: 0.4,
    }),
    mug(k, 380, 730, 1, c.a),
    steam(k, 378, 696, 46),
    mug(k, 640, 746, 1, c.a),
    ellipse(520, 700, 44, 12, c.paper),
    ...range(4).map((i) => ellipse(500 + i * 13, 696 - (i % 2) * 3, 11, 5, c.d5)),
    k.flatCard(470, 748, 38, -10, c.d5, 0.4),
    k.flatCard(508, 750, 38, 8, c.d5, 0.4),
    k.chips(560, 762, 3, 19),
    k.chips(430, 768, 2, 19, { a: c.d5, b: c.d3 }),
    k.pendant(500, 400, 150, 740, 560, { shape: 'dome', o: 0.24 }),
  ]
}

/** The Regulars' Table: the snug by the fire. Maud has saved you a seat. */
export function regulars(k: Kit): string[] {
  const { c } = k
  const floor = 660
  const frame = (x: number, y: number, w: number, h: number, salt: number) =>
    g([
      rect(x, y, w, h, c.d5, { rx: 3 }),
      rect(x + 8, y + 8, w - 16, h - 16, c.d2),
      // Landscapes, not portraits: hills and a sun.
      g(
        [
          circle(x + w * (0.3 + rnd(salt) * 0.4), y + h * 0.4, w * 0.1, c.l1),
          path(
            `M${x + 8},${y + h - 8} L${x + 8},${y + h * 0.66} Q${x + w * 0.35},${y + h * 0.4} ${x + w * 0.6},${y + h * 0.62} Q${x + w * 0.8},${y + h * 0.5} ${x + w - 8},${y + h * 0.6} L${x + w - 8},${y + h - 8} Z`,
            c.d4,
          ),
        ],
        { 'clip-path': k.clip(rect(x + 8, y + 8, w - 16, h - 16, '#fff')) },
      ),
    ])
  return [
    k.room(floor, { wall: c.d2 }),
    // Wainscot.
    rect(0, 470, 1000, floor - 470, c.d1),
    rect(0, 464, 1000, 10, c.d4),
    ...range(11).map((i) =>
      rect(20 + i * 92, 492, 72, 150, 'none', { stroke: c.d3, 'stroke-width': 3, rx: 3 }),
    ),
    // The dartboard.
    circle(190, 290, 96, c.d1),
    ...range(20).map((i) => {
      const a0 = (i * Math.PI) / 10
      const a1 = ((i + 1) * Math.PI) / 10
      return path(
        `M190,290 L${190 + Math.cos(a0) * 84},${290 + Math.sin(a0) * 84} A84,84 0 0 1 ${190 + Math.cos(a1) * 84},${290 + Math.sin(a1) * 84} Z`,
        i % 2 ? c.d4 : c.l2,
        { opacity: i % 2 ? 1 : 0.85 },
      )
    }),
    circle(190, 290, 84, 'none', { stroke: c.a, 'stroke-width': 7 }),
    circle(190, 290, 50, 'none', { stroke: c.a, 'stroke-width': 6 }),
    circle(190, 290, 14, c.a),
    circle(190, 290, 6, c.paper),
    line(232, 262, 262, 232, c.paper, 4),
    poly(
      [
        [258, 222],
        [274, 226],
        [270, 242],
      ],
      c.a,
    ),
    // Pictures.
    frame(330, 150, 150, 110, 1),
    // The fireplace.
    k.glow(740, 560, 420, c.a, 0.45),
    rect(590, 300, 300, floor - 300, c.d4),
    ...range(9).flatMap((r) =>
      range(7).map((i) =>
        rect(592 + i * 44 - (r % 2) * 22, 304 + r * 40, 40, 36, c.d5, { opacity: 0.55, rx: 2 }),
      ),
    ),
    rect(
      590,
      300,
      300,
      floor - 300,
      k.lin([
        [0, c.ink, 0.5],
        [1, c.ink, 0],
      ]),
    ),
    rect(566, 284, 348, 26, c.l1, { rx: 4 }),
    rect(566, 306, 348, 8, c.d2, { opacity: 0.6 }),
    path(`M654,${floor} L654,500 Q654,440 740,440 Q826,440 826,500 L826,${floor} Z`, c.ink),
    k.glow(740, 600, 150, c.lamp, 0.9),
    path(
      `M690,${floor} Q670,590 712,560 Q708,596 732,584 Q726,530 760,500 Q756,552 790,570 Q820,600 792,${floor} Z`,
      c.a,
    ),
    path(
      `M708,${floor} Q698,612 726,596 Q736,612 748,588 Q752,560 764,548 Q768,596 782,612 Q790,640 774,${floor} Z`,
      c.lamp,
    ),
    path(`M728,${floor} Q724,632 742,616 Q756,636 752,${floor} Z`, c.paper),
    rect(676, floor - 14, 128, 14, c.d2, { rx: 4 }),
    // On the mantel: a clock and two candles.
    rect(710, 222, 60, 62, c.d5, { rx: 8 }),
    circle(740, 250, 20, c.paper),
    line(740, 250, 740, 236, c.d2, 3),
    line(740, 250, 750, 254, c.d2, 3),
    ...[620, 860].map((x) =>
      g([
        k.glow(x, 226, 46, c.lamp, 0.6),
        rect(x - 5, 240, 10, 44, c.l2),
        path(`M${x},240 q-7,-12 0,-24 q7,12 0,24`, c.lamp),
        rect(x - 14, 280, 28, 6, c.d5),
      ]),
    ),
    // The table, the lamp, the tea.
    k.pool(440, 900, 440, 100, c.lamp, 0.3),
    k.chairBack(300, 800, 260, c.d3, c.d2),
    k.roundTable(440, 740, 250, { legH: 180, ry: 66, lit: 0.45 }),
    path('M330,740 L326,704 Q326,684 360,684 Q394,684 394,704 L390,740 Z', c.l1),
    path('M394,700 q30,-2 34,-22', 'none', {
      stroke: c.l1,
      'stroke-width': 8,
      'stroke-linecap': 'round',
    }),
    path('M326,704 q-24,4 -20,28', 'none', { stroke: c.l1, 'stroke-width': 7 }),
    circle(360, 680, 8, c.a),
    steam(k, 426, 672, 44),
    mug(k, 290, 762, 0.9, c.paper),
    mug(k, 560, 730, 0.9, c.paper),
    k.flatCard(440, 770, 38, -10, c.d5, 0.4),
    k.flatCard(478, 772, 38, 8, c.d5, 0.4),
    k.chips(600, 770, 5, 19),
    k.chips(520, 790, 3, 19, { a: c.l2, b: c.d5 }),
    k.pendant(440, 400, 190, 760, 600, { shape: 'dome', o: 0.2, shade: c.a }),
    // Your chair, pulled out.
    k.chairBack(600, 1000, 300, c.d3, c.d2),
  ]
}

/** Deep Stack: three times the chips, and a clock nobody is watching. */
export function deepstack(k: Kit): string[] {
  const { c } = k
  const floor = 620
  const [tx, ty] = [520, 690]
  return [
    k.room(floor, { wall: c.d2 }),
    ...range(7).map((i) =>
      rect(30 + i * 140, 150, 116, 400, 'none', {
        stroke: c.d3,
        'stroke-width': 4,
        rx: 4,
        opacity: 0.8,
      }),
    ),
    rect(0, 570, 1000, 50, c.d1),
    rect(0, 566, 1000, 6, c.d4),
    // The long-case clock.
    k.glow(150, 300, 150, c.lamp, 0.14),
    rect(96, 180, 108, 470, c.d4, { rx: 4 }),
    rect(
      96,
      180,
      108,
      470,
      k.lin(
        [
          [0, c.ink, 0],
          [1, c.ink, 0.4],
        ],
        'h',
      ),
    ),
    path('M86,184 L214,184 L196,150 Q150,120 104,150 Z', c.d5),
    rect(88, 640, 124, 20, c.d5, { rx: 3 }),
    circle(150, 250, 40, c.paper),
    ...range(12).map((i) => {
      const a = (i * Math.PI) / 6
      return line(
        150 + Math.cos(a) * 30,
        250 + Math.sin(a) * 30,
        150 + Math.cos(a) * 35,
        250 + Math.sin(a) * 35,
        c.d3,
        2.5,
      )
    }),
    line(150, 250, 150, 224, c.d2, 4),
    line(150, 250, 170, 262, c.d2, 5),
    rect(122, 320, 56, 280, c.d1, { rx: 4 }),
    line(150, 324, 162, 520, c.l1, 3),
    circle(163, 536, 18, c.a),
    // Far chairs, then the table.
    k.chairBack(340, 810, 260, c.d3, c.d2),
    k.chairBack(520, 800, 260, c.d3, c.d2),
    k.chairBack(700, 810, 260, c.d3, c.d2),
    k.pool(tx, 930, 520, 100, c.lamp, 0.24),
    k.roundTable(tx, ty, 380, { ry: 100, legH: 210, lit: 0.42 }),
    // Towers at every seat: far side first.
    ...[
      [300, 652, 16],
      [344, 640, 20],
      [470, 624, 22],
      [520, 622, 18],
      [570, 626, 24],
      [700, 640, 19],
      [744, 652, 15],
    ].map(([x, y, n], i) => k.chips(x, y, n, 20, i % 2 ? { a: c.l2, b: c.d5 } : {})),
    ...range(5).map((i) => k.flatCard(tx - 92 + i * 46, ty + 6, 38, 0, c.paper, 0.4)),
    k.suit('diamond', tx - 92, ty + 6, 11, c.a),
    k.suit('spade', tx - 46, ty + 6, 11, c.d2),
    k.suit('club', tx, ty + 6, 11, c.d2),
    ...[
      [210, 716, 21],
      [258, 740, 17],
      [306, 760, 23],
      [734, 760, 20],
      [782, 740, 25],
      [830, 716, 18],
      [440, 772, 14],
      [600, 772, 19],
    ].map(([x, y, n], i) => k.chips(x, y, n, 20, i % 2 ? {} : { a: c.l2, b: c.d5 })),
    k.flatCard(500, 764, 40, -10, c.d5, 0.4),
    k.flatCard(540, 766, 40, 8, c.d5, 0.4),
    k.pendant(tx, 250, 300, ty + 30, 800, { shape: 'disc', o: 0.22 }),
  ]
}
