// The Rail's nine cash rooms. One table, seen from your seat, nine times:
// the same game for more money each time, so the same painting with more in it.
// The stacks get deeper, the lamp gets grander, and the room behind the table
// climbs from a bare wall to a window over the city.

import { circle, ellipse, g, type Kit, line, mix, path, poly, range, rect, rnd } from '../kit'

/** What hangs over the table at each stake. */
function lamp(k: Kit, level: number, tx: number, ty: number): string {
  const { c } = k
  if (level === 0) {
    // A bare bulb on a flex.
    return g([
      k.cone(tx, 270, 30, ty + 20, 820, c.lamp, 0.22),
      line(tx, 0, tx, 236, c.d3, 3, { 'stroke-linecap': 'butt' }),
      k.glow(tx, 262, 170, c.lamp, 0.7),
      rect(tx - 9, 232, 18, 16, c.d4, { rx: 3 }),
      circle(tx, 264, 20, c.paper),
    ])
  }
  if (level === 1) return k.pendant(tx, 260, 170, ty + 20, 840, { shape: 'cone', o: 0.24 })
  if (level === 2) return k.pendant(tx, 260, 220, ty + 20, 860, { shape: 'dome', o: 0.24 })
  if (level === 3) return k.pendant(tx, 250, 300, ty + 20, 880, { shape: 'disc', o: 0.24 })
  if (level === 4) {
    return g(
      [-150, 150].map((d) => k.pendant(tx + d, 260, 190, ty + 20, 640, { shape: 'dome', o: 0.18 })),
    )
  }
  if (level === 5) {
    return g(
      [-230, 0, 230].map((d) =>
        k.pendant(tx + d, d ? 250 : 290, 150, ty + 20, 520, { shape: 'cone', o: 0.16, shade: c.a }),
      ),
    )
  }
  // The chandelier: two rings of bulbs and a drop of crystal.
  return g([
    k.cone(tx, 300, 300, ty + 20, 940, c.lamp, 0.24),
    line(tx, 0, tx, 170, c.d4, 5, { 'stroke-linecap': 'butt' }),
    k.glow(tx, 250, 300, c.lamp, 0.6),
    ...[-1, 1].map((d) =>
      path(`M${tx},170 Q${tx + d * 90},176 ${tx + d * 190},246`, 'none', {
        stroke: c.d5,
        'stroke-width': 6,
      }),
    ),
    ellipse(tx, 250, 190, 30, 'none', { stroke: c.l1, 'stroke-width': 7 }),
    ellipse(tx, 206, 110, 18, 'none', { stroke: c.l1, 'stroke-width': 6 }),
    k.bulbs(tx - 190, 250, tx + 190, 250, 9, 7, 28),
    k.bulbs(tx - 110, 206, tx + 110, 206, 6, 6, 16),
    ...range(9).map((i) => {
      const x = tx - 160 + i * 40
      const y = 272 + 26 * (1 - ((i - 4) / 4) ** 2)
      return g([
        line(x, y, x, y + 26, c.l2, 2, { opacity: 0.7 }),
        poly(
          [
            [x, y + 24],
            [x + 7, y + 36],
            [x, y + 50],
            [x - 7, y + 36],
          ],
          c.paper,
          { opacity: 0.85 },
        ),
      ])
    }),
    rect(tx - 16, 160, 32, 20, c.l1, { rx: 5 }),
  ])
}

/** The wall behind the table at each stake. */
function backdrop(k: Kit, level: number, horizon: number): string[] {
  const { c } = k
  const sconce = (x: number, y: number) =>
    g([
      k.glow(x, y, 80, c.lamp, 0.3),
      rect(x - 4, y, 8, 34, c.d4),
      path(
        `M${x - 20},${y + 4} L${x + 20},${y + 4} L${x + 13},${y - 24} L${x - 13},${y - 24} Z`,
        c.l2,
      ),
    ])
  const curtains = () =>
    [0, 1].map((flip) =>
      g(
        [
          ...range(5).map((i) => rect(i * 32, 50, 33, horizon - 20, i % 2 ? c.d2 : c.d3)),
          rect(0, 30, 176, 30, c.d4, { rx: 6 }),
        ],
        { transform: flip ? 'translate(1000 0) scale(-1 1)' : undefined },
      ),
    )
  const panels = (n: number, top: number) =>
    range(n).map((i) =>
      rect(40 + (i * 920) / n + 8, top, 920 / n - 16, horizon - top - 60, 'none', {
        stroke: c.d3,
        'stroke-width': 4,
        rx: 4,
        opacity: 0.7,
      }),
    )
  switch (level) {
    case 0:
      // A back room: a pipe along the wall, a shelf, nothing else.
      return [
        k.room(horizon),
        rect(0, 150, 1000, 12, c.d3, { opacity: 0.7 }),
        ...[180, 640].map((x) => rect(x, 142, 26, 28, c.d3)),
        rect(700, 330, 220, 8, c.d3),
        ...range(4).map((i) =>
          rect(716 + i * 48, 296 - (i % 2) * 12, 34, 34 + (i % 2) * 12, c.d2, { rx: 3 }),
        ),
      ]
    case 1:
      return [
        k.room(horizon),
        k.window(120, 190, 190, 220, { cols: 2, rows: 2, lit: false, bar: c.d4 }),
        circle(250, 250, 16, c.paper, { opacity: 0.8 }),
        rect(690, 250, 200, 150, c.d3, { rx: 4 }),
        ...range(12).map((i) =>
          rect(704 + (i % 4) * 46, 264 + Math.floor(i / 4) * 44, 36, 34, c.d2, { rx: 2 }),
        ),
      ]
    case 2:
      return [
        k.room(horizon),
        rect(0, horizon - 170, 1000, 170, c.ink, { opacity: 0.3 }),
        rect(0, horizon - 174, 1000, 7, c.d4, { opacity: 0.8 }),
        sconce(190, 290),
        sconce(810, 290),
      ]
    case 3:
      return [
        k.room(horizon),
        ...panels(6, 170),
        rect(0, horizon - 54, 1000, 54, c.d2),
        rect(0, horizon - 58, 1000, 6, c.d4, { opacity: 0.8 }),
        sconce(190, 300),
        sconce(810, 300),
      ]
    case 4:
      return [k.room(horizon), ...panels(4, 160), ...curtains(), sconce(280, 300), sconce(720, 300)]
    case 5:
      return [
        k.room(horizon),
        ...panels(4, 150),
        ...curtains(),
        // Columns, lit from the table.
        ...[250, 750].map((x) =>
          g([
            rect(
              x - 22,
              110,
              44,
              horizon - 110,
              k.lin(
                [
                  [0, c.d5],
                  [0.5, c.l1],
                  [1, c.d3],
                ],
                'h',
              ),
              {
                opacity: 0.8,
              },
            ),
            rect(x - 32, 96, 64, 18, c.d5, { rx: 3 }),
            rect(x - 32, horizon - 18, 64, 18, c.d5, { rx: 3 }),
          ]),
        ),
      ]
    default:
      // The top room: the city behind glass.
      return [
        k.sky(horizon, 0.7),
        k.stars(30, 200, 6),
        k.skyline(-20, 1020, horizon, {
          minH: 200,
          maxH: 430,
          w: 70,
          fill: c.d2,
          salt: 131,
          lit: 0.22,
          win: c.d5,
        }),
        k.skyline(-20, 1020, horizon, {
          minH: 90,
          maxH: 280,
          w: 90,
          fill: c.d1,
          salt: 141,
          lit: 0.34,
          win: c.l2,
        }),
        ...[330, 664].map((x) => rect(x, 0, 12, horizon, c.ink)),
        rect(0, horizon, 1000, 1000 - horizon, c.d2),
        rect(
          0,
          horizon,
          1000,
          1000 - horizon,
          k.lin([
            [0, c.a, 0.3],
            [0.4, c.ink, 0.3],
            [1, c.ink, 0.85],
          ]),
        ),
        ...curtains(),
      ]
  }
}

/** A cash table at stake `level` (0 = Micro … 8 = Gold). */
export function ring(level: number) {
  return (k: Kit): string[] => {
    const { c } = k
    const horizon = 540
    const [tx, ty] = [500, 730]
    const felt = mix(c.a, c.d4, 0.4)
    // Stacks at five seats round the far side, deeper every stake up.
    const seats = [-0.84, -0.46, 0, 0.46, 0.84]
    const stacks: string[] = []
    seats.forEach((u, s) => {
      const sx = tx + u * 400
      const sy = ty - 96 + Math.abs(u) * 118
      const count = [1, 2, 2, 3, 3, 3, 4, 4, 4][level]
      for (let i = 0; i < count; i++) {
        const n = Math.max(
          2,
          Math.round(2 + level * 2.1 + rnd(s * 7 + i, 150 + level) * (3 + level)),
        )
        const alt = (s + i) % 3
        stacks.push(
          k.chips(
            sx + (i - (count - 1) / 2) * 46,
            sy + (i % 2) * 14,
            n,
            21,
            alt === 0 ? {} : alt === 1 ? { a: c.l2, b: c.d5 } : { a: c.d5, b: c.d3 },
          ),
        )
      }
    })
    return [
      ...backdrop(k, level, horizon),
      k.pool(tx, 980, 560, 90, c.lamp, 0.16),
      // The table fills the frame: you're sitting at it.
      ellipse(tx, ty + 44, 560, 200, c.d2),
      ellipse(tx, ty + 24, 560, 200, c.d4),
      ellipse(tx, ty + 14, 560, 200, level > 3 ? c.l1 : c.d5),
      ellipse(tx, ty + 14, 512, 174, felt),
      k.pool(tx, ty - 10, 470, 150, c.lamp, 0.5),
      // The felt falls away from the light toward the rail.
      ellipse(
        tx,
        ty + 14,
        512,
        174,
        k.rad([
          [0, c.ink, 0],
          [0.6, c.ink, 0],
          [1, c.ink, 0.5],
        ]),
      ),
      ellipse(tx, ty + 14, 420, 132, 'none', { stroke: c.l1, 'stroke-width': 3, opacity: 0.4 }),
      lamp(k, level, tx, ty),
      ...stacks,
      // What's in the middle grows too: a few chips, then a pot, then plaques.
      ...range(3 + level * 2).map((i) =>
        k.chip(
          tx - 90 + rnd(i, 160 + level) * 180,
          ty + 4 + rnd(i, 161 + level) * 44,
          19,
          [c.a, c.l1, c.d5][i % 3],
        ),
      ),
      ...(level >= 4
        ? range(level - 2).map((i) =>
            g(
              [
                rect(-30, -19, 60, 38, c.paper, { rx: 5 }),
                rect(-23, -13, 46, 26, 'none', { stroke: c.a, 'stroke-width': 3, rx: 3 }),
                k.suit('diamond', 0, 0, 16, c.a),
              ],
              {
                transform: `translate(${tx - 150 + i * 96} ${ty + 76 + (i % 2) * 12}) scale(1 0.44) rotate(${-14 + i * 11})`,
              },
            ),
          )
        : []),
      // Your hand.
      k.flatCard(tx - 30, ty + 152, 58, -9, c.d2, 0.46),
      k.flatCard(tx + 30, ty + 154, 58, 8, c.d2, 0.46),
    ]
  }
}
