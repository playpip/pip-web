// The ladder: ten rooms, from a friend's garage to the Main Event. They read as
// places first; the app supplies the poker.

import { circle, ellipse, g, type Kit, line, mix, path, poly, range, rect, rnd } from '../kit'

/** Friends' Garage: the door half up, the light on, the game already going. */
export function garage(k: Kit): string[] {
  const { c } = k
  const ground = 700
  const [dl, dr, dTop, dOpen] = [300, 700, 410, 560]
  return [
    k.sky(ground, 0.34),
    k.stars(46, 300),
    // Hedge and a far roofline, so the garage isn't alone in the dark.
    path(`M0,${ground} L0,610 Q60,560 130,600 Q180,570 230,${ground} Z`, c.d1),
    path(`M770,${ground} L800,620 Q870,580 930,612 Q975,596 1000,620 L1000,${ground} Z`, c.d1),
    // The driveway.
    rect(0, ground, 1000, 300, c.d2),
    rect(
      0,
      ground,
      1000,
      300,
      k.lin([
        [0, c.ink, 0.15],
        [1, c.ink, 0.8],
      ]),
    ),
    // Gable, then the front wall.
    poly(
      [
        [150, 345],
        [500, 200],
        [850, 345],
      ],
      c.d4,
    ),
    poly(
      [
        [150, 345],
        [500, 200],
        [500, 230],
        [190, 358],
      ],
      c.d5,
      { opacity: 0.55 },
    ),
    rect(190, 345, 620, ground - 345, c.d3),
    rect(190, 345, 620, 26, c.ink, { opacity: 0.35 }),
    rect(
      190,
      345,
      620,
      ground - 345,
      k.lin([
        [0, c.ink, 0],
        [1, c.ink, 0.35],
      ]),
    ),
    // A round vent in the gable, and a hoop over the door.
    circle(500, 285, 22, c.d2),
    rect(478, 283, 44, 4, c.d4),
    // The lamp over the door.
    k.glow(500, 392, 150, c.lamp, 0.4),
    rect(482, 372, 36, 12, c.d5, { rx: 3 }),
    ellipse(500, 386, 15, 5, c.paper),
    // The opening: warm inside, and the game set up in silhouette.
    rect(dl - 14, dTop - 14, dr - dl + 28, ground - dTop + 14, c.d2),
    rect(
      dl,
      dOpen,
      dr - dl,
      ground - dOpen,
      k.lin([
        [0, c.lamp],
        [1, mix(c.lamp, c.a, 0.42)],
      ]),
    ),
    rect(
      dl,
      dOpen,
      dr - dl,
      ground - dOpen,
      k.rad(
        [
          [0, c.paper, 0.7],
          [1, c.paper, 0],
        ],
        0.5,
        0.1,
        0.55,
      ),
    ),
    // Shelves on the back wall, a bare bulb.
    ...[330, 610].map((x) =>
      g([
        rect(x, 588, 60, 5, mix(c.lamp, c.d3, 0.45)),
        rect(x + 6, 570, 14, 18, mix(c.lamp, c.d3, 0.38)),
        rect(x + 26, 576, 22, 12, mix(c.lamp, c.d3, 0.38)),
      ]),
    ),
    line(500, dOpen, 500, 582, c.d2, 2.5),
    circle(500, 588, 8, c.paper),
    // Folding table, two chairs, a crate.
    rect(410, 628, 180, 9, c.d2),
    line(430, 637, 470, ground, c.d2, 6),
    line(470, 637, 430, ground, c.d2, 6),
    line(530, 637, 570, ground, c.d2, 6),
    line(570, 637, 530, ground, c.d2, 6),
    k.chairSide(365, ground, 104, 1, c.d2, c.d2),
    k.chairSide(635, ground, 104, -1, c.d2, c.d2),
    rect(476, 608, 20, 20, c.d2),
    rect(504, 616, 26, 12, c.d2, { rx: 2 }),
    // The rolled door: slats, and the lip catching the light.
    rect(dl, dTop, dr - dl, dOpen - dTop, c.d4),
    ...range(6, dTop + 24, 24).map((y) => rect(dl, y, dr - dl, 5, c.d2, { opacity: 0.8 })),
    rect(dl, dOpen - 10, dr - dl, 10, c.l1),
    rect(470, dOpen - 4, 60, 8, c.d2, { rx: 4 }),
    // Light spilling down the drive.
    poly(
      [
        [dl, ground],
        [dr, ground],
        [900, 1000],
        [100, 1000],
      ],
      k.lin([
        [0, c.lamp, 0.62],
        [0.45, mix(c.lamp, c.a, 0.3), 0.22],
        [1, c.a, 0],
      ]),
    ),
    // A tree against the sky.
    line(905, 700, 905, 560, c.d1, 12),
    circle(905, 520, 70, c.d1),
    circle(950, 560, 46, c.d1),
    circle(862, 556, 44, c.d1),
    // A bin, a bike wheel leaning on the wall.
    rect(836, 618, 58, 82, c.d2, { rx: 6 }),
    rect(830, 610, 70, 12, c.d3, { rx: 4 }),
    circle(238, 655, 42, 'none', { stroke: c.d4, 'stroke-width': 6 }),
    circle(238, 655, 5, c.d4),
    line(238, 655, 262, 590, c.d4, 6),
    line(250, 590, 276, 590, c.d4, 6),
  ]
}

/** The Pool Hall: one lamp, one table, a game between shots. */
export function poolhall(k: Kit): string[] {
  const { c } = k
  const horizon = 590
  // The bed of the table in one-point perspective: far edge, then near edge.
  const [farY, nearY] = [548, 650]
  const far: [number, number] = [262, 738]
  const near: [number, number] = [196, 804]
  const at = (u: number, v: number): [number, number] => {
    const l = far[0] + (near[0] - far[0]) * v
    const r = far[1] + (near[1] - far[1]) * v
    return [l + (r - l) * u, farY + (nearY - farY) * v]
  }
  const ball = (u: number, v: number, fill: string) => {
    const [x, y] = at(u, v)
    return g([
      ellipse(x + 4, y + 5, 15, 6, c.ink, { opacity: 0.4 }),
      circle(x, y - 10, 14, fill),
      circle(x - 4, y - 15, 4, c.paper, { opacity: 0.55 }),
    ])
  }
  return [
    k.room(horizon),
    // Wainscot, a cue rack, a score wire.
    rect(0, horizon - 150, 1000, 150, c.ink, { opacity: 0.3 }),
    rect(0, horizon - 154, 1000, 6, c.d3, { opacity: 0.7 }),
    rect(96, 250, 150, 12, c.d3, { rx: 4 }),
    rect(96, 500, 150, 12, c.d3, { rx: 4 }),
    ...range(5, 118, 26).map((x, i) =>
      g([line(x, 232 - i * 3, x, 508, c.d4, 5), line(x, 232 - i * 3, x, 262, c.l1, 3)]),
    ),
    line(700, 262, 930, 262, c.d3, 3),
    ...range(9).map((i) => circle(716 + i * 15 + (i > 5 ? 60 : 0), 262, 7, i % 2 ? c.d4 : c.d5)),
    poly(
      [
        [778, 400],
        [848, 400],
        [813, 340],
      ],
      'none',
      { stroke: c.d4, 'stroke-width': 7, 'stroke-linejoin': 'round' },
    ),
    // Light on the floor, then the table.
    k.pool(500, 840, 520, 120, c.lamp, 0.22),
    ellipse(
      500,
      842,
      400,
      50,
      k.rad([
        [0, c.ink, 0.8],
        [0.7, c.ink, 0.6],
        [1, c.ink, 0],
      ]),
    ),
    ...[226, 716].map((x) =>
      g([
        rect(x, 700, 58, 140, c.d2),
        rect(x + 36, 700, 22, 140, c.d1),
        rect(x - 6, 828, 70, 14, c.d3, { rx: 3 }),
      ]),
    ),
    rect(
      near[0] - 22,
      nearY + 8,
      near[1] - near[0] + 44,
      66,
      k.lin([
        [0, c.d3],
        [1, c.d2],
      ]),
      { rx: 8 },
    ),
    ...[0.04, 0.5, 0.96].map((u) => circle(near[0] + (near[1] - near[0]) * u, nearY + 40, 9, c.d5)),
    // Rail, cushion, baize.
    poly(
      [
        [far[0] - 16, farY - 12],
        [far[1] + 16, farY - 12],
        [near[1] + 24, nearY + 12],
        [near[0] - 24, nearY + 12],
      ],
      c.d4,
    ),
    poly([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], c.a),
    poly(
      [at(0, 0), at(1, 0), at(1, 1), at(0, 1)],
      k.rad(
        [
          [0, c.l2, 0.5],
          [0.7, c.l1, 0.12],
          [1, c.d4, 0.35],
        ],
        0.5,
        0.3,
        0.75,
      ),
    ),
    poly(
      [
        [near[0] - 24, nearY + 12],
        [near[1] + 24, nearY + 12],
        [near[1] + 22, nearY + 20],
        [near[0] - 22, nearY + 20],
      ],
      c.l1,
      { opacity: 0.5 },
    ),
    // Pockets.
    ...(
      [
        [0, 0],
        [0.5, -0.03],
        [1, 0],
        [0, 1],
        [0.5, 1.04],
        [1, 1],
      ] as const
    ).map(([u, v]) => {
      const [x, y] = at(u, v)
      return ellipse(x, y, 15, 8, c.ink, { opacity: 0.85 })
    }),
    // The lamp's cone lands on the table; the game is mid-rack.
    k.pendant(500, 330, 250, nearY + 10, 700, { shape: 'cone', o: 0.26 }),
    ball(0.3, 0.55, c.paper),
    ball(0.62, 0.3, c.d2),
    ball(0.7, 0.62, c.l1),
    ball(0.78, 0.36, c.d5),
    ball(0.56, 0.78, c.d3),
    // The cue, laid across the near rail.
    line(150, 690, 560, 596, c.d2, 9, { opacity: 0.5 }),
    line(150, 682, 560, 588, c.l2, 6),
    line(150, 682, 250, 659, c.d5, 8),
    ...range(14).map((i) =>
      circle(60 + rnd(i) * 880, 100 + rnd(i, 2) * 300, 1 + rnd(i, 3) * 2, c.lamp, {
        opacity: 0.12,
      }),
    ),
  ]
}

/** The Pub: a corner local on a wet night, every window lit. */
export function pub(k: Kit): string[] {
  const { c } = k
  const ground = 770
  const glass = mix(c.lamp, c.d3, 0.5)
  return [
    k.sky(ground, 0.3),
    k.stars(40, 240, 5),
    // Neighbours either side, dark.
    rect(0, 400, 190, 370, c.d1),
    rect(40, 470, 46, 70, c.d2, { opacity: 0.6 }),
    rect(810, 360, 190, 410, c.d1),
    rect(890, 440, 46, 70, c.d2, { opacity: 0.6 }),
    // Roof, chimneys, the front.
    rect(250, 150, 50, 90, c.d2),
    rect(242, 142, 66, 14, c.d3),
    rect(690, 150, 50, 90, c.d2),
    rect(682, 142, 66, 14, c.d3),
    poly(
      [
        [170, 268],
        [230, 190],
        [770, 190],
        [830, 268],
      ],
      c.d2,
    ),
    rect(180, 262, 640, ground - 262, c.d3),
    rect(
      180,
      262,
      640,
      ground - 262,
      k.lin([
        [0, c.ink, 0.25],
        [0.5, c.ink, 0],
        [1, c.ink, 0.3],
      ]),
    ),
    rect(164, 256, 672, 20, c.d4, { rx: 3 }),
    // Upstairs: two rooms lit, one asleep.
    k.window(236, 316, 120, 136, { cols: 2, rows: 2 }),
    k.window(440, 316, 120, 136, { cols: 2, rows: 2, lit: false }),
    k.window(644, 316, 120, 136, { cols: 2, rows: 2 }),
    ...[236, 440, 644].map((x) => rect(x - 12, 452, 144, 10, c.d4, { rx: 2 })),
    // The fascia, with a row of bulbs under it.
    rect(170, 492, 660, 54, c.d5, { rx: 4 }),
    rect(170, 492, 660, 10, c.l1, { opacity: 0.5 }),
    k.suit('club', 500, 520, 30, c.paper),
    line(330, 520, 450, 520, c.l2, 4),
    line(550, 520, 670, 520, c.l2, 4),
    k.bulbs(196, 556, 804, 556, 20, 3.5),
    // Downstairs: two big windows and the door.
    k.window(214, 582, 214, 140, { cols: 3, rows: 2, glow: 0.8 }),
    k.window(572, 582, 214, 140, { cols: 3, rows: 2, glow: 0.8 }),
    // Things on the sills: bottles, glasses, a lamp, in silhouette.
    ...[232, 262, 590, 740].map((x, i) =>
      g([
        rect(x, 676 - (i % 2) * 10, 14, 44 + (i % 2) * 10, glass, { rx: 3 }),
        rect(x + 4, 662 - (i % 2) * 10, 6, 16, glass),
      ]),
    ),
    ...[330, 376, 650, 694].map((x) =>
      path(`M${x},690 L${x + 26},690 L${x + 22},722 L${x + 4},722 Z`, glass),
    ),
    rect(452, 566, 96, ground - 566, c.d2, { rx: 4 }),
    rect(
      466,
      582,
      68,
      84,
      k.lin([
        [0, c.lamp],
        [1, mix(c.lamp, c.a, 0.35)],
      ]),
      { rx: 3 },
    ),
    rect(498, 582, 4, 84, c.d2),
    circle(532, 690, 5, c.l2),
    rect(436, ground - 10, 128, 12, c.d4, { rx: 2 }),
    // The hanging sign.
    line(820, 330, 912, 330, c.d5, 6),
    line(850, 330, 850, 350, c.d5, 3),
    line(900, 330, 900, 350, c.d5, 3),
    rect(836, 350, 80, 96, c.d2, { rx: 6 }),
    rect(842, 356, 68, 84, c.d5, { rx: 4 }),
    k.suit('spade', 876, 398, 42, c.paper),
    // Pavement: wet, holding the windows' light.
    rect(0, ground, 1000, 230, c.d2),
    rect(
      0,
      ground,
      1000,
      230,
      k.lin([
        [0, c.ink, 0.2],
        [1, c.ink, 0.85],
      ]),
    ),
    ...[321, 500, 679].map((x, i) =>
      rect(
        x - (i === 1 ? 34 : 104),
        ground + 4,
        i === 1 ? 68 : 208,
        190,
        k.lin([
          [0, c.lamp, 0.22],
          [1, c.lamp, 0],
        ]),
        { filter: k.blur(7) },
      ),
    ),
    ...range(7).map((i) =>
      rect(120 + i * 118, ground + 44 + (i % 3) * 30, 70, 3, c.ink, { opacity: 0.35 }),
    ),
    // A barrel table outside, two glasses on it.
    rect(96, 690, 70, 82, c.d2, { rx: 10 }),
    rect(96, 708, 70, 6, c.d4),
    rect(96, 748, 70, 6, c.d4),
    ellipse(131, 690, 42, 9, c.d4),
    rect(112, 664, 14, 24, c.l1, { rx: 2, opacity: 0.8 }),
    rect(138, 664, 14, 24, c.l1, { rx: 2, opacity: 0.8 }),
  ]
}

/** The Card Room: panelled, quiet, one low lamp over the only table that matters. */
export function cardroom(k: Kit): string[] {
  const { c } = k
  const horizon = 600
  const [tx, ty, trx] = [500, 652, 310]
  return [
    k.room(horizon),
    // Panelling and a picture rail.
    ...range(6, 60, 150).map((x) =>
      rect(x, 200, 126, 330, 'none', { stroke: c.d3, 'stroke-width': 4, opacity: 0.55, rx: 4 }),
    ),
    rect(0, 150, 1000, 8, c.d3, { opacity: 0.6 }),
    rect(0, 552, 1000, 48, c.d2),
    rect(0, 552, 1000, 5, c.d4, { opacity: 0.6 }),
    // Heavy curtains framing the room.
    ...[0, 1].map((side) =>
      g(
        range(5).map((i) => rect(i * 30, 60, 31, 620, i % 2 ? c.d2 : c.d3, { opacity: 0.95 })),
        { transform: side ? 'translate(1000 0) scale(-1 1)' : undefined },
      ),
    ),
    rect(0, 40, 170, 30, c.d4, { rx: 6 }),
    rect(830, 40, 170, 30, c.d4, { rx: 6 }),
    // Two wall lights.
    ...[258, 742].map((x) =>
      g([
        k.glow(x, 300, 90, c.lamp, 0.3),
        rect(x - 5, 300, 10, 40, c.d4),
        path(`M${x - 22},304 L${x + 22},304 L${x + 14},272 L${x - 14},272 Z`, c.l2),
      ]),
    ),
    // Far-side chairs, mostly hidden by the table.
    k.chairBack(360, 760, 250, c.d3, c.d2),
    k.chairBack(640, 760, 250, c.d3, c.d2),
    k.pool(tx, 900, 520, 110, c.lamp, 0.2),
    k.roundTable(tx, ty, trx, { legH: 220, lit: 0.42 }),
    // The board, a hand, and what's been bet.
    ...range(5).map((i) => k.flatCard(400 + i * 50, 640, 40, 0, c.paper, 0.4)),
    k.suit('heart', 400, 640, 12, c.a),
    k.suit('spade', 450, 640, 12, c.d2),
    k.suit('diamond', 500, 640, 12, c.a),
    k.flatCard(476, 716, 44, -14, c.d5, 0.4),
    k.flatCard(520, 718, 44, 10, c.d5, 0.4),
    k.chips(286, 664, 6, 24),
    k.chips(334, 684, 4, 24, { a: c.l2, b: c.d5 }),
    k.chips(690, 660, 8, 24),
    k.chips(736, 680, 5, 24, { a: c.l2, b: c.d5 }),
    k.chips(644, 690, 3, 24),
    k.chip(560, 680, 20, c.l1),
    k.chip(596, 668, 20),
    k.pendant(tx, 330, 230, ty + 20, 640, { shape: 'dome', o: 0.24 }),
    // Near chairs, pulled out.
    k.chairBack(250, 990, 300, c.d2, c.d1),
    k.chairBack(750, 990, 300, c.d2, c.d1),
  ]
}

/** Downtown Casino: neon, a canopy of bulbs, a carpet out to the kerb. */
export function casino(k: Kit): string[] {
  const { c } = k
  const ground = 790
  const suits = ['spade', 'heart', 'club', 'diamond'] as const
  return [
    k.sky(ground, 0.3),
    k.skyline(0, 1000, ground, {
      minH: 180,
      maxH: 420,
      w: 90,
      fill: c.d1,
      salt: 11,
      lit: 0.12,
      win: c.d4,
    }),
    // The house.
    rect(250, 250, 520, ground - 250, c.d3),
    rect(
      250,
      250,
      520,
      ground - 250,
      k.lin([
        [0, c.ink, 0.45],
        [0.6, c.ink, 0.05],
        [1, c.ink, 0.2],
      ]),
    ),
    rect(236, 236, 548, 22, c.d4),
    rect(300, 206, 420, 34, c.d3),
    ...range(4).map((r) =>
      g(
        range(6).map((i) =>
          rect(
            428 + i * 54,
            290 + r * 64,
            34,
            42,
            rnd(r * 6 + i, 4) > 0.78 ? mix(c.lamp, c.a, 0.3) : c.d2,
            { rx: 2 },
          ),
        ),
      ),
    ),
    // The blade sign: a neon tube around four pips.
    k.glow(318, 380, 300, c.a, 0.5),
    rect(262, 150, 112, 430, c.d1, { rx: 20 }),
    rect(274, 162, 88, 406, 'none', {
      rx: 14,
      stroke: c.a,
      'stroke-width': 16,
      opacity: 0.35,
      filter: k.blur(8),
    }),
    rect(274, 162, 88, 406, 'none', { rx: 14, stroke: c.l1, 'stroke-width': 6 }),
    ...suits.map((s, i) =>
      g([
        k.suit(s, 318, 222 + i * 96, 62, c.a, { opacity: 0.5, filter: k.blur(7) }),
        k.suit(s, 318, 222 + i * 96, 54, c.l2),
      ]),
    ),
    rect(374, 300, 30, 12, c.d2),
    rect(374, 470, 30, 12, c.d2),
    // The canopy and its bulbs.
    k.glow(510, 690, 330, c.lamp, 0.34),
    poly(
      [
        [220, 600],
        [800, 600],
        [770, 566],
        [250, 566],
      ],
      c.d5,
    ),
    rect(220, 600, 580, 34, c.a),
    rect(220, 600, 580, 8, c.l1),
    k.bulbs(238, 620, 782, 620, 24, 4.5),
    k.bulbs(262, 646, 758, 646, 18, 3.5),
    // Doors: glass and brass.
    rect(376, 656, 268, ground - 656, c.d2),
    ...range(4).map((i) =>
      g([
        rect(
          384 + i * 64,
          664,
          58,
          ground - 664,
          k.lin([
            [0, c.paper],
            [0.5, c.lamp],
            [1, mix(c.lamp, c.a, 0.45)],
          ]),
        ),
        rect(384 + i * 64 + (i % 2 ? 6 : 44), 716, 6, 36, c.d3, { rx: 3 }),
      ]),
    ),
    ...[300, 700].map((x) =>
      g([rect(x - 18, 634, 36, ground - 634, c.d4), rect(x + 4, 634, 14, ground - 634, c.d2)]),
    ),
    // The street: carpet, ropes, the sign in the wet.
    rect(0, ground, 1000, 210, c.d2),
    rect(
      0,
      ground,
      1000,
      210,
      k.lin([
        [0, c.ink, 0.25],
        [1, c.ink, 0.85],
      ]),
    ),
    poly(
      [
        [396, ground],
        [624, ground],
        [720, 1000],
        [300, 1000],
      ],
      k.lin([
        [0, c.d5],
        [1, c.d3],
      ]),
    ),
    poly(
      [
        [396, ground],
        [624, ground],
        [720, 1000],
        [300, 1000],
      ],
      k.lin([
        [0, c.lamp, 0.5],
        [0.45, c.lamp, 0],
      ]),
    ),
    poly(
      [
        [396, ground],
        [408, ground],
        [322, 1000],
        [300, 1000],
      ],
      c.l1,
      { opacity: 0.35 },
    ),
    poly(
      [
        [612, ground],
        [624, ground],
        [720, 1000],
        [698, 1000],
      ],
      c.l1,
      { opacity: 0.35 },
    ),
    rect(
      250,
      ground + 10,
      120,
      170,
      k.lin([
        [0, c.a, 0.3],
        [1, c.a, 0],
      ]),
    ),
    ...[
      [330, 846],
      [690, 846],
      [270, 930],
      [750, 930],
    ].map(([x, y]) =>
      g([ellipse(x, y, 18, 6, c.d4), rect(x - 3, y - 74, 6, 74, c.l1), circle(x, y - 78, 8, c.l2)]),
    ),
    path('M330,772 Q300,820 270,856', 'none', { stroke: c.a, 'stroke-width': 7 }),
    path('M690,772 Q720,820 750,856', 'none', { stroke: c.a, 'stroke-width': 7 }),
  ]
}

/** The Riverboat: a paddle steamer lit end to end, sliding past in the dark. */
export function riverboat(k: Kit): string[] {
  const { c } = k
  const water = 660
  const hull = mix(c.d5, c.paper, 0.1)
  // Points along a hanging string of lights.
  const string = (x1: number, y1: number, x2: number, y2: number, n: number, sag: number) =>
    g([
      path(`M${x1},${y1} Q${(x1 + x2) / 2},${(y1 + y2) / 2 + sag * 2} ${x2},${y2}`, 'none', {
        stroke: c.d4,
        'stroke-width': 2,
      }),
      k.bulbs(x1, y1, x2, y2, n, 3.5, sag),
    ])
  const deck = (x: number, y: number, w: number, h: number, n: number) =>
    g([
      rect(x, y, w, h, c.d4),
      rect(
        x,
        y,
        w,
        h,
        k.lin([
          [0, c.paper, 0.1],
          [1, c.ink, 0.15],
        ]),
      ),
      ...range(n).map((i) => {
        const ww = (w - 30) / n
        return g([
          path(
            `M${x + 15 + i * ww + 5},${y + h - 8} L${x + 15 + i * ww + 5},${y + 22} A${(ww - 10) / 2},${(ww - 10) / 2} 0 0 1 ${x + 15 + (i + 1) * ww - 5},${y + 22} L${x + 15 + (i + 1) * ww - 5},${y + h - 8} Z`,
            k.lin([
              [0, c.paper],
              [1, c.lamp],
            ]),
          ),
        ])
      }),
      // The rail along the deck's edge.
      rect(x - 14, y - 4, w + 28, 6, c.l2),
      ...range(Math.floor((w + 28) / 14) + 1).map((i) =>
        rect(x - 14 + i * 14, y - 22, 2, 18, c.l2, { opacity: 0.8 }),
      ),
      rect(x - 14, y - 24, w + 28, 3, c.l2, { opacity: 0.8 }),
    ])
  return [
    k.sky(water, 0.5),
    k.stars(60, 380, 9),
    k.glow(190, 190, 150, c.paper, 0.25),
    circle(190, 190, 40, c.paper),
    circle(204, 180, 36, mix(c.paper, c.d4, 0.14)),
    // The far bank.
    path(
      `M0,${water} L0,612 Q140,580 300,606 Q420,590 560,612 Q760,580 1000,604 L1000,${water} Z`,
      c.d2,
    ),
    ...range(16).map((i) =>
      circle(30 + rnd(i, 3) * 940, 618 + rnd(i, 4) * 26, 2, c.lamp, { opacity: 0.6 }),
    ),
    // Water.
    rect(0, water, 1000, 340, c.d2),
    rect(
      0,
      water,
      1000,
      340,
      k.lin([
        [0, c.a, 0.22],
        [0.25, c.ink, 0.2],
        [1, c.ink, 0.9],
      ]),
    ),
    // Smoke, stacks.
    path('M585,250 Q560,200 610,170 Q650,140 620,90', 'none', {
      stroke: c.d3,
      'stroke-width': 26,
      opacity: 0.35,
      'stroke-linecap': 'round',
    }),
    path('M645,262 Q630,220 672,196 Q700,170 684,130', 'none', {
      stroke: c.d3,
      'stroke-width': 20,
      opacity: 0.3,
      'stroke-linecap': 'round',
    }),
    ...[572, 632].map((x) =>
      g([
        rect(x, 286, 30, 180, c.d3),
        rect(x + 18, 286, 12, 180, c.d2),
        rect(x - 6, 272, 42, 18, c.a, { rx: 3 }),
        rect(x, 330, 30, 8, c.d5),
      ]),
    ),
    // Pilot house, then three decks.
    rect(368, 366, 110, 60, c.d4),
    rect(
      380,
      378,
      86,
      30,
      k.lin([
        [0, c.paper],
        [1, c.lamp],
      ]),
    ),
    rect(420, 378, 4, 30, c.d3),
    poly(
      [
        [354, 368],
        [492, 368],
        [470, 342],
        [376, 342],
      ],
      c.d5,
    ),
    rect(418, 316, 8, 28, c.d5),
    deck(330, 426, 260, 56, 5),
    deck(262, 482, 440, 60, 9),
    deck(214, 542, 548, 64, 12),
    // The wheel and its housing.
    circle(806, 598, 92, c.d2),
    ...range(8).map((i) => {
      const a = (i * Math.PI) / 8
      return line(
        806 - Math.cos(a) * 88,
        598 - Math.sin(a) * 88,
        806 + Math.cos(a) * 88,
        598 + Math.sin(a) * 88,
        c.d5,
        5,
      )
    }),
    circle(806, 598, 88, 'none', { stroke: c.a, 'stroke-width': 7 }),
    circle(806, 598, 58, 'none', { stroke: c.d5, 'stroke-width': 4 }),
    circle(806, 598, 14, c.a),
    path('M706,598 A100,100 0 0 1 906,598 L880,598 A74,74 0 0 0 732,598 Z', c.d5),
    path('M706,598 A100,100 0 0 1 906,598', 'none', { stroke: c.l1, 'stroke-width': 4 }),
    // The hull.
    path(`M120,596 L900,596 L880,${water + 6} L206,${water + 6} Q150,${water - 6} 120,596 Z`, hull),
    path(`M120,596 L900,596 L896,610 L128,610 Z`, c.l2),
    rect(150, water - 4, 740, 12, c.d2, { opacity: 0.5 }),
    // Jackstaff, flag, and the lights strung fore to aft.
    line(150, 596, 150, 440, c.d5, 5),
    poly(
      [
        [152, 444],
        [196, 456],
        [152, 470],
      ],
      c.a,
    ),
    line(880, 596, 880, 470, c.d5, 5),
    string(150, 446, 422, 322, 13, 34),
    string(422, 322, 586, 276, 7, 10),
    string(646, 276, 880, 474, 12, 30),
    // Reflections: the boat's light broken on the water.
    ...range(40).map((i) => {
      const row = Math.floor(i / 8)
      const w = 30 + rnd(i, 7) * 90
      return rect(
        190 + rnd(i, 8) * 620 - w / 2,
        water + 22 + row * 34 + rnd(i, 9) * 14,
        w,
        4 + row,
        i % 3 ? c.lamp : c.a,
        {
          opacity: (0.5 - row * 0.085) * (0.5 + rnd(i, 10) * 0.5),
          rx: 2,
        },
      )
    }),
  ]
}
