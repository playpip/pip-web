// The home screen's section tiles. Not places but ideas of places: the one deal
// a day, the cash rail, the ladder of rooms, the spread of formats. Tiles crop
// these to 16:10 from the centre, so everything that matters sits mid-frame.

import { circle, ellipse, g, type Kit, line, mix, path, poly, range, rect, rnd } from '../kit'

/** The Daily: one card, one spotlight, and the sun coming up behind it. */
export function daily(k: Kit): string[] {
  const { c } = k
  const floor = 690
  return [
    rect(0, 0, 1000, floor, c.ink),
    // Sunrise: rings of light rising from the horizon.
    ...range(5).map((i) => circle(500, floor, 420 - i * 76, c.a, { opacity: 0.07 + i * 0.035 })),
    circle(
      500,
      floor,
      120,
      k.rad([
        [0, c.paper, 0.9],
        [1, c.l1, 0.5],
      ]),
    ),
    rect(0, floor, 1000, 310, c.d2),
    rect(
      0,
      floor,
      1000,
      310,
      k.lin([
        [0, c.a, 0.3],
        [0.25, c.ink, 0.2],
        [1, c.ink, 0.85],
      ]),
    ),
    rect(0, floor - 2, 1000, 4, c.l1, { opacity: 0.5 }),
    // The spotlight.
    k.cone(500, 0, 130, 800, 560, c.lamp, 0.3),
    k.pool(500, 800, 330, 76, c.lamp, 0.5),
    // The pedestal.
    ellipse(500, 806, 190, 34, c.ink, { opacity: 0.5 }),
    rect(
      390,
      690,
      220,
      110,
      k.lin(
        [
          [0, c.d5],
          [0.5, c.d4],
          [1, c.d2],
        ],
        'h',
      ),
    ),
    ellipse(500, 800, 110, 22, c.d3),
    ellipse(500, 690, 110, 22, c.l1),
    ellipse(500, 690, 92, 17, c.l2),
    // The card.
    ellipse(500, 692, 70, 9, c.d4, { opacity: 0.6 }),
    k.glow(500, 520, 260, c.paper, 0.22),
    k.card(500, 524, 230, { suit: 'spade', pip: c.a }),
    // A few chips at the foot.
    k.chips(300, 836, 4, 26),
    k.chips(358, 858, 2, 26, { a: c.l2, b: c.d5 }),
    k.chips(690, 842, 6, 26, { a: c.l2, b: c.d5 }),
    k.chip(640, 876, 24),
    k.chip(410, 884, 24, c.l1),
  ]
}

/** The Rail: the brass rail, and the cash games going on below it all night. */
export function rail(k: Kit): string[] {
  const { c } = k
  const brass = k.lin([
    [0, c.paper],
    [0.3, c.l1],
    [0.7, c.d5],
    [1, c.d3],
  ])
  const table = (x: number, y: number, rx: number, lamp: number) =>
    g([
      k.pool(x, y + rx * 0.5, rx * 1.5, rx * 0.4, c.lamp, 0.2),
      ...[-0.8, 0.8].map((u) =>
        g([
          rect(x + u * rx * 1.25 - 4, y - rx * 0.1, 8, rx * 0.6, c.d2),
          ellipse(x + u * rx * 1.25, y - rx * 0.1, rx * 0.2, rx * 0.07, c.d4),
        ]),
      ),
      k.roundTable(x, y, rx, {
        legH: rx * 0.5,
        ry: rx * 0.32,
        felt: mix(c.a, c.d4, 0.35),
        lit: 0.5,
      }),
      k.chips(x - rx * 0.55, y + rx * 0.04, 6, rx * 0.09),
      k.chips(x - rx * 0.3, y + rx * 0.14, 9, rx * 0.09, { a: c.paper, b: c.l1 }),
      k.chips(x + rx * 0.35, y + rx * 0.12, 7, rx * 0.09, { a: c.paper, b: c.l1 }),
      k.chips(x + rx * 0.6, y, 5, rx * 0.09),
      k.flatCard(x - rx * 0.06, y - rx * 0.04, rx * 0.13, -8, c.paper, 0.4),
      k.flatCard(x + rx * 0.08, y - rx * 0.03, rx * 0.13, 8, c.paper, 0.4),
      k.pendant(x, lamp, rx * 0.6, y + rx * 0.1, rx * 2.3, { shape: 'cone', o: 0.24 }),
    ])
  return [
    k.room(460),
    table(230, 470, 150, 250),
    table(770, 470, 150, 250),
    table(500, 590, 230, 300),
    // The drop to the floor below, then the rail.
    rect(0, 800, 1000, 200, c.ink, { opacity: 0.85 }),
    ...[120, 500, 880].map((x) =>
      g([
        rect(x - 12, 716, 24, 284, brass),
        circle(x, 712, 22, c.l1),
        circle(x - 6, 706, 8, c.paper, { opacity: 0.7 }),
      ]),
    ),
    rect(0, 836, 1000, 14, brass, { opacity: 0.8 }),
    rect(0, 716, 1000, 34, brass, { rx: 17 }),
    rect(0, 720, 1000, 6, c.paper, { opacity: 0.6 }),
    // Stools pulled up to it.
    ...[310, 690].map((x) =>
      g([
        rect(x - 6, 900, 12, 100, c.d3),
        rect(x - 64, 888, 128, 26, c.d3, { rx: 13 }),
        ellipse(x, 888, 64, 15, c.d5),
        ellipse(x, 886, 50, 10, c.a, { opacity: 0.6 }),
      ]),
    ),
  ]
}

/** Venues: the stair that climbs past every room, each door lit a little differently. */
export function venues(k: Kit): string[] {
  const { c } = k
  // The stair in one-point perspective: bottom step wide, top landing narrow.
  const steps = 13
  const [y0, y1] = [960, 400]
  const [w0, w1] = [640, 210]
  const at = (i: number) => {
    const t = i / steps
    const e = 1 - (1 - t) ** 1.5
    return { y: y0 + (y1 - y0) * e, w: w0 + (w1 - w0) * e }
  }
  const doors = [0.1, 0.38, 0.66].map((t, i) => {
    const e = 1 - (1 - t) ** 1.5
    const s = 1 - e * 0.62
    return { x: (w0 + (w1 - w0) * e) / 2 + 80 * s, y: y0 + (y1 - y0) * e - 36 * s, s, i }
  })
  const tints = [c.lamp, c.l1, c.paper]
  const door = (x: number, y: number, s: number, tint: string, flip: 1 | -1) =>
    g(
      [
        k.glow(60 * s, -150 * s, 220 * s, tint, 0.3),
        rect(
          0,
          -300 * s,
          120 * s,
          300 * s,
          k.lin([
            [0, c.paper],
            [0.4, tint],
            [1, mix(tint, c.a, 0.5)],
          ]),
          { rx: 6 * s },
        ),
        rect(-10 * s, -312 * s, 140 * s, 312 * s, 'none', {
          stroke: c.d5,
          'stroke-width': 12 * s,
          rx: 4 * s,
        }),
        rect(-26 * s, -330 * s, 172 * s, 16 * s, c.d5, { rx: 3 * s }),
        rect(-30 * s, 0, 230 * s, 12 * s, c.d4),
        // The door itself, standing open.
        poly(
          [
            [120 * s, -300 * s],
            [168 * s, -280 * s],
            [168 * s, 14 * s],
            [120 * s, 0],
          ],
          c.d3,
        ),
        circle(156 * s, -130 * s, 5 * s, c.l1),
        // Light across the floor.
        poly(
          [
            [0, 0],
            [120 * s, 0],
            [-90 * s, 70 * s],
            [-260 * s, 70 * s],
          ],
          k.lin(
            [
              [0, tint, 0.4],
              [1, tint, 0],
            ],
            'h',
          ),
        ),
      ],
      { transform: `translate(${500 + flip * x} ${y}) scale(${flip} 1)` },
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
          [0, c.a, 0.22],
          [1, c.a, 0],
        ],
        0.5,
        0.35,
        0.6,
      ),
    ),
    // The landing at the top: an arch, and whatever is through it.
    k.glow(500, 300, 320, c.lamp, 0.5),
    path(
      'M410,400 L410,250 A90,90 0 0 1 590,250 L590,400 Z',
      k.lin([
        [0, c.paper],
        [1, c.lamp],
      ]),
    ),
    path('M410,400 L410,250 A90,90 0 0 1 590,250 L590,400 Z', 'none', {
      stroke: c.d5,
      'stroke-width': 12,
    }),
    ...doors
      .flatMap((d) => [
        door(d.x, d.y, d.s, tints[d.i], 1),
        door(d.x, d.y, d.s, tints[(d.i + 1) % 3], -1),
      ])
      .reverse(),
    // The steps: tread, riser, and the runner up the middle.
    ...range(steps)
      .reverse()
      .map((i) => {
        const a = at(i)
        const b = at(i + 1)
        const rise = (a.y - b.y) * 0.55
        return g([
          poly(
            [
              [500 - b.w / 2, b.y + rise],
              [500 + b.w / 2, b.y + rise],
              [500 + a.w / 2, a.y],
              [500 - a.w / 2, a.y],
            ],
            c.d3,
          ),
          rect(500 - b.w / 2, b.y, b.w, rise, c.d2),
          poly(
            [
              [500 - b.w * 0.28, b.y + rise],
              [500 + b.w * 0.28, b.y + rise],
              [500 + a.w * 0.28, a.y],
              [500 - a.w * 0.28, a.y],
            ],
            c.a,
          ),
          rect(500 - b.w * 0.28, b.y, b.w * 0.56, rise, c.d5),
        ])
      }),
    poly(
      [
        [500 - w1 / 2, y1],
        [500 + w1 / 2, y1],
        [500 + w0 / 2, y0],
        [500 - w0 / 2, y0],
      ],
      k.lin([
        [0, c.lamp, 0.4],
        [0.5, c.lamp, 0.05],
        [1, c.ink, 0.4],
      ]),
    ),
    rect(0, y0, 1000, 40, c.d2),
    // The rope, and a few chips left on the bottom steps.
    ...[250, 750].map((x) =>
      g([ellipse(x, 958, 30, 8, c.d4), rect(x - 5, 800, 10, 158, c.l1), circle(x, 794, 14, c.l2)]),
    ),
    path('M250,812 Q500,900 750,812', 'none', {
      stroke: c.a,
      'stroke-width': 10,
      'stroke-linecap': 'round',
    }),
    k.chips(330, 950, 3, 20),
    k.chip(380, 958, 18, c.l1),
    k.chips(650, 926, 2, 18, { a: c.l2, b: c.d5 }),
  ]
}

/** Side Tables: the same game, set out a different way under every lamp. */
export function side(k: Kit): string[] {
  const { c } = k
  return [
    k.room(520),
    // A round table at the back.
    k.pool(270, 640, 250, 60, c.lamp, 0.2),
    k.chairBack(190, 620, 150, c.d3, c.d2),
    k.chairBack(350, 620, 150, c.d3, c.d2),
    k.roundTable(270, 520, 160, { legH: 110, ry: 46, lit: 0.45 }),
    ...range(5).map((i) => k.flatCard(222 + i * 24, 516, 20, 0, c.paper, 0.4)),
    k.chips(170, 526, 5, 13),
    k.chips(370, 526, 7, 13, { a: c.l2, b: c.d5 }),
    k.pendant(270, 250, 110, 530, 380, { shape: 'dome', o: 0.24 }),
    // A square one.
    k.pool(740, 650, 250, 60, c.lamp, 0.2),
    ...[640, 840].map((x) => rect(x - 6, 540, 12, 110, c.d2)),
    poly(
      [
        [640, 480],
        [840, 480],
        [880, 550],
        [600, 550],
      ],
      c.d4,
    ),
    poly(
      [
        [656, 490],
        [824, 490],
        [856, 540],
        [624, 540],
      ],
      c.d3,
    ),
    poly(
      [
        [656, 490],
        [824, 490],
        [856, 540],
        [624, 540],
      ],
      k.rad([
        [0, c.lamp, 0.45],
        [1, c.lamp, 0],
      ]),
    ),
    rect(600, 550, 280, 12, c.d2, { rx: 3 }),
    ...range(4).map((i) => k.flatCard(700 + i * 26, 508, 22, -9 + i * 6, c.paper, 0.4)),
    k.chips(660, 528, 9, 13),
    k.chips(820, 528, 4, 13, { a: c.l2, b: c.d5 }),
    k.chips(790, 536, 6, 13),
    k.pendant(740, 230, 110, 520, 400, { shape: 'cone', o: 0.24 }),
    // And up front, a table for two.
    k.pool(500, 900, 380, 90, c.lamp, 0.3),
    k.chairSide(300, 900, 260, 1, c.d4, c.d3),
    k.chairSide(700, 900, 260, -1, c.d4, c.d3),
    k.roundTable(500, 740, 170, { legH: 160, ry: 46, lit: 0.5 }),
    k.flatCard(430, 738, 30, -8, c.d5, 0.38),
    k.flatCard(456, 741, 30, 10, c.d5, 0.38),
    k.flatCard(548, 738, 30, -8, c.d5, 0.38),
    k.flatCard(574, 741, 30, 10, c.d5, 0.38),
    k.chips(392, 750, 6, 17),
    k.chips(612, 750, 8, 17, { a: c.l2, b: c.d5 }),
    k.chip(500, 750, 16, c.l1),
    k.pendant(500, 400, 150, 760, 520, { shape: 'disc', o: 0.3 }),
  ]
}

/** Your table: the felt half laid, the plan pinned up, the rest up to you. */
export function custom(k: Kit): string[] {
  const { c } = k
  const floor = 600
  const [tx, ty, rx, ry] = [520, 700, 370, 104]
  const felt = mix(c.l1, c.d5, 0.4)
  return [
    k.room(floor),
    // The plan on the wall: a table, drawn but not built.
    rect(90, 150, 330, 240, c.d3, { rx: 4 }),
    rect(102, 162, 306, 216, mix(c.d4, c.a, 0.3), { rx: 2 }),
    ...range(7).map((i) => line(102 + i * 51, 162, 102 + i * 51, 378, c.d5, 1.5, { opacity: 0.5 })),
    ...range(5).map((i) => line(102, 162 + i * 54, 408, 162 + i * 54, c.d5, 1.5, { opacity: 0.5 })),
    ellipse(255, 270, 110, 58, 'none', { stroke: c.paper, 'stroke-width': 4 }),
    ellipse(255, 270, 88, 42, 'none', {
      stroke: c.paper,
      'stroke-width': 2,
      'stroke-dasharray': '8 6',
    }),
    ...range(6).map((i) => {
      const a = (i * Math.PI) / 3 + 0.5
      return circle(255 + Math.cos(a) * 134, 270 + Math.sin(a) * 78, 9, 'none', {
        stroke: c.paper,
        'stroke-width': 3,
      })
    }),
    line(130, 356, 380, 356, c.paper, 2),
    ...[130, 380].map((x) => line(x, 348, x, 364, c.paper, 2)),
    ...[110, 400].map((x) => circle(x, 158, 6, c.l2)),
    // Swatches of felt, and a shelf of chip trays.
    ...range(5).map((i) =>
      rect(600 + i * 62, 200, 52, 80, [c.d5, c.a, c.l1, c.d4, c.l2][i], { rx: 4 }),
    ),
    rect(590, 290, 320, 10, c.d4, { rx: 3 }),
    ...range(4).map((i) =>
      k.chips(630 + i * 72, 420, 3 + ((i * 2) % 5), 20, i % 2 ? { a: c.l2, b: c.d5 } : {}),
    ),
    rect(590, 428, 320, 10, c.d4, { rx: 3 }),
    // The table: rail on, felt rolled out as far as the middle.
    k.pool(tx, 940, 520, 100, c.lamp, 0.24),
    k.roundTable(tx, ty, rx, { ry, legH: 200, felt: c.d2, lit: 0.2 }),
    g(
      [
        ellipse(tx, ty, rx * 0.9, ry * 0.86, felt),
        ellipse(
          tx,
          ty,
          rx * 0.9,
          ry * 0.86,
          k.rad(
            [
              [0, c.lamp, 0.75],
              [1, c.lamp, 0.15],
            ],
            0.6,
            0.45,
            0.7,
          ),
        ),
        ellipse(tx, ty, rx * 0.74, ry * 0.68, 'none', {
          stroke: c.paper,
          'stroke-width': 3,
          opacity: 0.5,
        }),
      ],
      { 'clip-path': k.clip(rect(0, 0, tx + 40, 1000, '#fff')) },
    ),
    // The roll of felt, lying where it stopped.
    rect(
      tx + 22,
      ty - ry * 0.83,
      36,
      ry * 1.68,
      k.lin(
        [
          [0, c.l1],
          [0.5, c.a],
          [1, c.d4],
        ],
        'h',
      ),
      { rx: 18 },
    ),
    ellipse(tx + 40, ty + ry * 0.83, 18, 7, c.d4),
    // Pencil marks for the seats still to come.
    ...range(4).map((i) => {
      const a = -0.9 + i * 0.6
      return ellipse(tx + 60 + Math.cos(a) * 230, ty + Math.sin(a) * 62, 26, 9, 'none', {
        stroke: c.l2,
        'stroke-width': 2.5,
        'stroke-dasharray': '7 6',
        opacity: 0.8,
      })
    }),
    // What's been set out so far.
    k.chips(250, ty + 4, 6, 21),
    k.chips(298, ty + 24, 4, 21, { a: c.l2, b: c.d5 }),
    k.flatCard(380, ty + 30, 40, -10, c.d4, 0.4),
    k.flatCard(420, ty + 32, 40, 8, c.d4, 0.4),
    // A tape measure and a pencil on the rail.
    circle(700, ty + 76, 24, c.a),
    circle(700, ty + 76, 9, c.d3),
    rect(722, ty + 86, 110, 8, c.l2, { rx: 2 }),
    line(590, ty + 92, 660, ty + 80, c.l2, 6),
    k.pendant(tx, 300, 260, ty + 30, 820, { shape: 'cone', o: 0.24 }),
    // One chair in, one still to be placed.
    k.chairSide(96, 930, 300, 1, c.d4, c.d3),
    g([k.chairBack(0, 0, 300, c.d3, c.d2)], {
      transform: 'translate(760 1000) rotate(6)',
      opacity: 0.4,
    }),
  ]
}

/** Multiplayer: card night with friends, two of them here, two of them on a screen. */
export function multiplayer(k: Kit): string[] {
  const { c } = k
  const floor = 610
  const [tx, ty] = [500, 690]
  /** A glowing screen propped on the table: someone who couldn't make it in person. */
  const screen = (x: number, y: number, w: number, h: number, tilt: number) =>
    g(
      [
        k.glow(0, -h / 2, w * 1.3, c.paper, 0.3),
        rect(-w / 2 - 6, -h - 6, w + 12, h + 12, c.d2, { rx: 10 }),
        rect(
          -w / 2,
          -h,
          w,
          h,
          k.lin([
            [0, c.paper],
            [1, c.l2],
          ]),
          { rx: 5 },
        ),
        // A hand of cards held up to the camera: no faces, ever.
        k.card(-w * 0.12, -h * 0.48, w * 0.26, { rot: -10, suit: 'heart', pip: c.a }),
        k.card(w * 0.12, -h * 0.48, w * 0.26, { rot: 10, suit: 'spade' }),
        poly(
          [
            [-w * 0.2, 6],
            [w * 0.2, 6],
            [w * 0.3, 20],
            [-w * 0.3, 20],
          ],
          c.d2,
        ),
      ],
      { transform: `translate(${x} ${y}) rotate(${tilt})` },
    )
  return [
    k.room(floor),
    // A window, a shelf, a plant: someone's front room.
    rect(
      110,
      170,
      220,
      280,
      k.lin([
        [0, c.ink],
        [1, c.d3],
      ]),
    ),
    ...range(9).map((i) =>
      circle(126 + rnd(i, 44) * 190, 186 + rnd(i, 45) * 140, 1.6, c.paper, { opacity: 0.6 }),
    ),
    circle(270, 236, 22, c.paper),
    rect(216, 170, 6, 280, c.d4),
    rect(110, 306, 220, 6, c.d4),
    rect(102, 162, 236, 296, 'none', { stroke: c.d4, 'stroke-width': 12 }),
    rect(660, 300, 250, 10, c.d4, { rx: 3 }),
    ...range(7).map((i) =>
      rect(
        676 + i * 22,
        300 - 56 - (i % 3) * 12,
        18,
        56 + (i % 3) * 12,
        [c.d3, c.d5, c.d4][i % 3],
        { rx: 2 },
      ),
    ),
    ...[-1, 0, 1].map((d) =>
      path(`M870,300 Q${870 + d * 22},262 ${870 + d * 36},232`, 'none', {
        stroke: c.d5,
        'stroke-width': 8,
        'stroke-linecap': 'round',
      }),
    ),
    poly(
      [
        [848, 280],
        [892, 280],
        [886, 300],
        [854, 300],
      ],
      c.l1,
    ),
    // Far chairs.
    k.chairBack(360, 800, 250, c.d3, c.d2),
    k.chairBack(640, 800, 250, c.d3, c.d2),
    k.pool(tx, 930, 500, 100, c.lamp, 0.26),
    k.roundTable(tx, ty, 340, { ry: 96, legH: 210, lit: 0.45 }),
    // Two screens, propped at the far seats: the two who couldn't make it.
    screen(360, 672, 100, 140, -3),
    screen(640, 676, 150, 100, 3),
    // The game in the middle.
    ...range(3).map((i) => k.flatCard(tx - 46 + i * 46, ty + 10, 38, 0, c.paper, 0.4)),
    k.suit('club', tx - 46, ty + 10, 11, c.d2),
    k.suit('diamond', tx, ty + 10, 11, c.a),
    k.suit('spade', tx + 46, ty + 10, 11, c.d2),
    k.flatCard(tx - 22, ty + 60, 40, -10, c.d5, 0.4),
    k.flatCard(tx + 18, ty + 62, 40, 8, c.d5, 0.4),
    k.chips(tx - 120, ty + 30, 5, 20),
    k.chips(tx + 110, ty + 40, 7, 20, { a: c.l2, b: c.d5 }),
    k.chips(tx + 156, ty + 20, 3, 20),
    k.chip(tx - 70, ty + 44, 18, c.l1),
    k.chip(tx + 60, ty + 20, 18),
    // A bowl of crisps, two glasses.
    path(`M${tx - 250},${ty + 2} q46,40 92,0 Z`, c.d5),
    ellipse(tx - 204, ty + 2, 46, 11, c.l1),
    ...[tx + 220, tx - 150].map((x, i) =>
      g([
        rect(x, ty + 22 + i * 30, 24, 34, c.l2, { opacity: 0.5, rx: 3 }),
        rect(x, ty + 38 + i * 30, 24, 18, c.a, { rx: 3 }),
      ]),
    ),
    k.pendant(tx, 300, 220, ty + 30, 760, { shape: 'dome', o: 0.26 }),
    // Near chairs: yours, and one more.
    k.chairBack(250, 1010, 300, c.d3, c.d2),
    k.chairBack(750, 1010, 300, c.d3, c.d2),
  ]
}
