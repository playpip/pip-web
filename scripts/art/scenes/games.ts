// The other games: the three quick ones, and the three side-table families that
// deal something other than Hold'em. Each says its one rule in a picture.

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
  type Suit,
} from '../kit'

const SUIT_ORDER: readonly Suit[] = ['spade', 'heart', 'club', 'diamond']

/** Poker Solitaire: twenty-five places on a grid, most of them filled. */
export function solitaire(k: Kit): string[] {
  const { c } = k
  // The grid in one-point perspective: far row narrow, near row wide.
  const [farY, nearY] = [470, 850]
  const [farW, nearW] = [430, 700]
  const cell = (col: number, row: number): { x: number; y: number; s: number } => {
    const t = (row + 0.5) / 5
    const e = t ** 1.25
    const w = farW + (nearW - farW) * e
    return { x: 500 + ((col + 0.5) / 5 - 0.5) * w, y: farY + (nearY - farY) * e, s: w / 5 }
  }
  const empty = new Set(['4,1', '2,2', '3,3', '0,4', '4,4', '1,3'])
  const cards: string[] = []
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const { x, y, s } = cell(col, row)
      const w = s * 0.62
      if (empty.has(`${col},${row}`)) {
        cards.push(
          g(
            [
              rect(-w / 2, -w * 0.7, w, w * 1.4, 'none', {
                rx: w * 0.1,
                stroke: c.l1,
                'stroke-width': 3,
                'stroke-dasharray': '9 7',
                opacity: 0.5,
              }),
            ],
            {
              transform: `translate(${Math.round(x)} ${Math.round(y)}) scale(1 0.5)`,
            },
          ),
        )
      } else {
        const suit = SUIT_ORDER[Math.floor(rnd(row * 5 + col, 201) * 4)]
        cards.push(
          ellipse(x + 4, y + w * 0.36, w * 0.56, w * 0.14, c.ink, { opacity: 0.35 }),
          k.flatCard(x, y, w, 0, c.paper, 0.5),
          k.suit(suit, x, y, w * 0.3, suit === 'heart' || suit === 'diamond' ? c.a : c.d2),
        )
      }
    }
  }
  const next = cell(2, 2)
  return [
    k.room(400),
    // The felt runs to the edges: this is the whole table.
    rect(0, 400, 1000, 600, mix(c.a, c.d4, 0.5)),
    rect(
      0,
      400,
      1000,
      600,
      k.lin([
        [0, c.ink, 0.5],
        [0.3, c.ink, 0.1],
        [1, c.ink, 0.6],
      ]),
    ),
    k.pool(500, 660, 560, 260, c.lamp, 0.5),
    rect(0, 396, 1000, 12, c.d5),
    k.pendant(500, 230, 240, 620, 900, { shape: 'cone', o: 0.22 }),
    ...cards,
    // The next card, held over the gap it might go in.
    ellipse(next.x + 6, next.y + 6, 60, 16, c.ink, { opacity: 0.4 }),
    k.glow(next.x + 60, next.y - 150, 150, c.paper, 0.2),
    k.card(next.x + 60, next.y - 150, 120, { rot: 12, suit: 'spade', pip: c.a }),
    // The rest of the deck.
    ...range(5).map((i) => k.flatCard(880, 760 - i * 5, 96, -8, i === 4 ? c.d5 : c.d3, 0.5)),
  ]
}

/** Ten Hands: ten hands dealt in a row, a thousand chips, see what's left. */
export function tenHands(k: Kit): string[] {
  const { c } = k
  const floor = 640
  return [
    k.room(floor),
    k.pool(500, 800, 560, 130, c.lamp, 0.34),
    // Ten hands fanned along an arc, each two cards; the played ones face up.
    ...range(10).map((i) => {
      const t = i / 9
      const a = (-40 + t * 80) * (Math.PI / 180)
      const x = 500 + Math.sin(a) * 560
      const y = 1060 - Math.cos(a) * 640
      const rot = -40 + t * 80
      const played = i < 6
      const s = SUIT_ORDER[i % 4]
      return g(
        [
          k.glow(0, 0, 90, c.lamp, played ? 0.18 : 0.06),
          k.card(
            -16,
            4,
            74,
            played ? { rot: -9, suit: s, pip: i % 2 ? c.a : c.d2 } : { rot: -9, back: true },
          ),
          k.card(
            18,
            0,
            74,
            played
              ? { rot: 8, suit: SUIT_ORDER[(i + 2) % 4], pip: i % 2 ? c.d2 : c.a }
              : { rot: 8, back: true },
          ),
        ],
        { transform: `translate(${Math.round(x)} ${Math.round(y)}) rotate(${Math.round(rot)})` },
      )
    }),
    // The thousand, in the middle of the arc.
    k.pendant(500, 230, 200, 800, 760, { shape: 'dome', o: 0.24 }),
    ellipse(500, 808, 190, 30, c.ink, { opacity: 0.5 }),
    k.chips(420, 790, 9, 30),
    k.chips(486, 804, 13, 30, { a: c.l2, b: c.d5 }),
    k.chips(556, 792, 7, 30),
    k.chips(610, 812, 4, 30, { a: c.l2, b: c.d5 }),
    k.chip(360, 824, 26, c.l1),
    k.chip(670, 836, 26),
  ]
}

/** Mystery Card: one card you can read, and one you can't until the river. */
export function mystery(k: Kit): string[] {
  const { c } = k
  const floor = 700
  return [
    rect(0, 0, 1000, floor, c.ink),
    rect(
      0,
      0,
      1000,
      floor,
      k.rad(
        [
          [0, c.a, 0.22],
          [1, c.a, 0],
        ],
        0.5,
        0.8,
        0.7,
      ),
    ),
    rect(0, floor, 1000, 300, c.d2),
    rect(
      0,
      floor,
      1000,
      300,
      k.lin([
        [0, c.a, 0.25],
        [0.25, c.ink, 0.2],
        [1, c.ink, 0.85],
      ]),
    ),
    rect(0, floor - 2, 1000, 4, c.l1, { opacity: 0.4 }),
    k.cone(360, 0, 110, 800, 420, c.lamp, 0.3),
    k.pool(480, 810, 420, 80, c.lamp, 0.4),
    ellipse(500, 800, 300, 30, c.ink, { opacity: 0.45 }),
    // The card you know.
    k.glow(370, 540, 220, c.paper, 0.2),
    k.card(370, 544, 210, { rot: -7, suit: 'heart', pip: c.a }),
    // The card you don't: face down, outside the light, its own glow leaking round the edge.
    k.glow(640, 540, 260, c.a, 0.55),
    g([rect(-112, -154, 224, 308, c.l1, { rx: 26, opacity: 0.55, filter: k.blur(14) })], {
      transform: 'translate(640 544) rotate(8)',
    }),
    k.card(640, 544, 210, { rot: 8, back: true, fill: c.d3 }),
    // Five places for the board, one still to come.
    ...range(5).map((i) =>
      i < 4
        ? k.flatCard(330 + i * 86, 870, 64, 0, c.paper, 0.42)
        : g(
            [
              rect(-32, -45, 64, 90, 'none', {
                rx: 7,
                stroke: c.l1,
                'stroke-width': 3,
                'stroke-dasharray': '9 7',
                opacity: 0.7,
              }),
            ],
            {
              transform: `translate(${330 + i * 86} 870) scale(1 0.42)`,
            },
          ),
    ),
    k.suit('spade', 330, 870, 18, c.d2),
    k.suit('diamond', 416, 870, 18, c.a),
    k.suit('club', 502, 870, 18, c.d2),
    k.suit('heart', 588, 870, 18, c.a),
  ]
}

/** Short Deck: the tailor's back room. The low cards have been cut away. */
export function shortdeck(k: Kit): string[] {
  const { c } = k
  const floor = 640
  const [tx, ty] = [500, 720]
  const bolt = (x: number, y: number, w: number, fill: string) =>
    g([
      rect(x, y, w, 46, fill, { rx: 23 }),
      ellipse(x + w - 12, y + 23, 12, 23, mix(fill, c.ink, 0.35)),
      ellipse(x + w - 12, y + 23, 5, 9, c.d1),
    ])
  return [
    k.room(floor),
    // Bolts of cloth on the shelves.
    ...range(3).flatMap((r) => [
      rect(40, 240 + r * 110, 330, 10, c.d4, { rx: 3 }),
      ...range(3).map((i) =>
        bolt(52 + i * 104, 192 + r * 110, 96, [c.d5, c.a, c.d3, c.l1, c.d4][(r * 2 + i) % 5]),
      ),
    ]),
    // The dress form, and a tape measure over its shoulder.
    rect(796, 470, 10, 180, c.d3),
    ellipse(801, 652, 60, 10, c.d3),
    path(
      'M740,470 Q726,400 750,330 Q730,300 752,270 L776,256 L776,232 L826,232 L826,256 L850,270 Q872,300 852,330 Q876,400 862,470 Z',
      c.d4,
    ),
    path('M801,232 L826,232 L826,256 L850,270 Q872,300 852,330 Q876,400 862,470 L801,470 Z', c.d3),
    ellipse(801, 232, 25, 7, c.d5),
    path('M762,262 Q790,330 770,430', 'none', {
      stroke: c.l2,
      'stroke-width': 7,
      'stroke-linecap': 'round',
    }),
    path('M840,262 Q824,300 832,350', 'none', {
      stroke: c.l2,
      'stroke-width': 7,
      'stroke-linecap': 'round',
    }),
    // The cutting table.
    k.pool(tx, 940, 520, 100, c.lamp, 0.26),
    ...[250, 750].map((x) => rect(x - 12, ty + 60, 24, 220, c.d2)),
    poly(
      [
        [200, ty - 70],
        [800, ty - 70],
        [880, ty + 60],
        [120, ty + 60],
      ],
      c.d5,
    ),
    poly(
      [
        [200, ty - 70],
        [800, ty - 70],
        [880, ty + 60],
        [120, ty + 60],
      ],
      k.rad(
        [
          [0, c.lamp, 0.55],
          [1, c.lamp, 0],
        ],
        0.5,
        0.45,
        0.6,
      ),
    ),
    rect(120, ty + 60, 760, 20, c.d3, { rx: 4 }),
    // The deck that's left, squared up; thirty-six cards, a hand dealt from it.
    ...range(9).map((i) => k.flatCard(tx - 60, ty + 6 - i * 4, 92, -4, i === 8 ? c.d4 : c.d3, 0.5)),
    ...range(2).map((i) =>
      g([
        k.flatCard(tx + 90 + i * 76, ty + 4, 66, -6 + i * 10, c.paper, 0.5),
        k.suit(i ? 'heart' : 'spade', tx + 90 + i * 76, ty + 4, 20, i ? c.a : c.d2),
      ]),
    ),
    // The cards cut out of it: swept aside, some on the floor.
    ...range(9).map((i) => {
      const x = 216 + rnd(i, 211) * 150
      const y = ty - 30 + rnd(i, 212) * 70
      return k.flatCard(x, y, 46, -60 + rnd(i, 213) * 120, i % 3 ? c.l2 : c.paper, 0.5)
    }),
    ...(
      [
        [140, 930, 30],
        [250, 960, -50],
        [80, 880, 70],
      ] as const
    ).map(([x, y, r]) => k.flatCard(x, y, 50, r, c.l2, 0.42)),
    // The shears, open.
    g(
      [
        poly(
          [
            [0, 0],
            [150, -22],
            [150, -8],
          ],
          c.paper,
        ),
        poly(
          [
            [0, 0],
            [150, 20],
            [150, 6],
          ],
          c.l2,
        ),
        circle(0, 0, 7, c.d3),
        ellipse(-40, -16, 30, 15, 'none', { stroke: c.a, 'stroke-width': 9 }),
        ellipse(-40, 18, 30, 15, 'none', { stroke: c.a, 'stroke-width': 9 }),
      ],
      { transform: `translate(${tx + 130} ${ty - 44}) scale(1 0.6) rotate(-8)` },
    ),
    k.pendant(tx, 320, 280, ty, 860, { shape: 'disc', o: 0.24 }),
  ]
}

/** The Split: Omaha Hi-Lo. One pot, pushed into two halves, a lamp over each. */
export function hilo(k: Kit): string[] {
  const { c } = k
  const floor = 600
  const [tx, ty] = [500, 720]
  const half = (x: number, big: boolean) => {
    const out: string[] = []
    for (let row = 0; row < 3; row++) {
      const count = 3 + row
      for (let i = 0; i < count; i++) {
        const u = (i / (count - 1)) * 2 - 1
        const n = Math.max(
          1,
          Math.round(
            (1 - Math.abs(u) ** 1.5) * (9 - row * 2) + rnd(row * 9 + i, big ? 221 : 222) * 2,
          ),
        )
        out.push(
          k.chips(
            x + u * (64 + row * 18),
            ty - 26 + row * 18,
            n,
            19,
            (row + i) % 2 ? { a: c.l2, b: c.d5 } : {},
          ),
        )
      }
    }
    return out
  }
  const hand = (x: number, y: number, suits: readonly Suit[], lowToHigh: boolean) =>
    range(4).map((i) =>
      g([
        k.flatCard(x + (i - 1.5) * 44, y, 48, -12 + i * 8, c.paper, 0.46),
        k.suit(suits[i], x + (i - 1.5) * 44, y, lowToHigh ? 10 + i * 0 : 16, i % 2 ? c.a : c.d2),
      ]),
    )
  return [
    k.room(floor),
    // Two windows, one high and one low.
    k.window(110, 150, 170, 150, { cols: 2, rows: 2, lit: false, bar: c.d4 }),
    circle(232, 196, 15, c.paper, { opacity: 0.85 }),
    k.window(720, 330, 170, 150, { cols: 2, rows: 2, lit: false, bar: c.d4 }),
    circle(766, 440, 15, c.paper, { opacity: 0.85 }),
    // The line down the middle of the room.
    line(500, 0, 500, floor, c.d3, 3, { 'stroke-dasharray': '14 12', opacity: 0.7 }),
    k.pool(tx, 950, 540, 100, c.lamp, 0.22),
    k.roundTable(tx, ty, 430, { ry: 124, legH: 210, felt: mix(c.a, c.d4, 0.45), lit: 0.3 }),
    line(tx, ty - 104, tx, ty + 104, c.l2, 3, { 'stroke-dasharray': '12 10', opacity: 0.6 }),
    // The high lamp and the low lamp.
    k.pendant(300, 210, 170, ty, 520, { shape: 'cone', o: 0.26 }),
    k.pendant(700, 400, 170, ty, 440, { shape: 'cone', o: 0.3 }),
    ...half(310, true),
    ...half(690, false),
    // The high hand and the low hand.
    ...hand(310, ty + 84, ['spade', 'spade', 'heart', 'spade'], false),
    ...hand(690, ty + 84, ['diamond', 'club', 'heart', 'club'], true),
  ]
}

/** The Parlour: Five-Card Draw. Fringed lamp, striped paper, the discards face down. */
export function draw(k: Kit): string[] {
  const { c } = k
  const floor = 640
  const [tx, ty] = [500, 730]
  const fan = (x: number, y: number, s: number, flip: 1 | -1): string =>
    g(
      range(5).map((i) =>
        k.card((i - 2) * 30, Math.abs(i - 2) * 9, 66, { rot: (i - 2) * 13, back: true }),
      ),
      { transform: `translate(${x} ${y}) scale(${s * flip} ${s * 0.5})` },
    )
  const piano: Pt = [90, 300]
  return [
    k.room(floor, { wall: c.d2 }),
    // Striped wallpaper above a dado rail.
    ...range(25).map((i) => rect(i * 40, 0, 20, floor - 150, c.d1, { opacity: 0.55 })),
    rect(0, floor - 150, 1000, 150, c.d1),
    rect(0, floor - 156, 1000, 10, c.d4),
    // The upright piano, lid down, a metronome on top.
    rect(piano[0], piano[1], 320, floor - piano[1], c.d3),
    rect(
      piano[0],
      piano[1],
      320,
      floor - piano[1],
      k.lin([
        [0, c.ink, 0.1],
        [1, c.ink, 0.5],
      ]),
    ),
    rect(piano[0] - 10, piano[1] - 12, 340, 18, c.d5, { rx: 3 }),
    rect(piano[0] - 14, 470, 348, 36, c.d4, { rx: 3 }),
    rect(piano[0] + 6, 476, 308, 16, c.paper, { opacity: 0.9 }),
    ...range(21).map((i) => rect(piano[0] + 14 + i * 14.4, 476, 8, 10, c.d1)),
    rect(piano[0] + 30, 340, 260, 90, 'none', { stroke: c.d2, 'stroke-width': 5, rx: 4 }),
    poly(
      [
        [220, 288],
        [262, 288],
        [250, 226],
        [232, 226],
      ],
      c.d5,
    ),
    line(241, 282, 256, 236, c.l2, 3),
    // A gramophone on a side table.
    rect(700, 520, 180, 12, c.d4, { rx: 3 }),
    rect(716, 532, 12, 110, c.d3),
    rect(852, 532, 12, 110, c.d3),
    rect(730, 476, 120, 44, c.d5, { rx: 5 }),
    ellipse(790, 476, 50, 9, c.d2),
    path('M800,470 Q804,400 760,372', 'none', { stroke: c.l1, 'stroke-width': 9 }),
    path('M766,378 L650,300 Q640,250 690,236 Z', c.a),
    path('M766,378 L650,300 Q664,332 700,352 Z', c.d5),
    ellipse(668, 268, 22, 34, c.d4, { transform: 'rotate(-28 668 268)' }),
    // Far chairs, the table, the game.
    k.chairBack(360, 820, 260, c.d3, c.d1),
    k.chairBack(640, 820, 260, c.d3, c.d1),
    k.pool(tx, 950, 500, 100, c.lamp, 0.24),
    k.roundTable(tx, ty, 350, { ry: 100, legH: 210, lit: 0.45 }),
    // The discards: face down in the middle, the only thing anyone can read.
    ...range(6).map((i) =>
      k.flatCard(
        tx - 40 + rnd(i, 231) * 80,
        ty - 30 + rnd(i, 232) * 30,
        40,
        -70 + rnd(i, 233) * 140,
        i % 2 ? c.d4 : c.d5,
        0.42,
      ),
    ),
    // Hands held close: five cards each, backs to us.
    fan(300, ty - 4, 0.9, 1),
    fan(700, ty - 4, 0.9, -1),
    // Yours, on the table, one turned up.
    ...range(5).map((i) =>
      k.flatCard(tx - 100 + i * 50, ty + 62, 46, -12 + i * 6, i === 2 ? c.paper : c.d5, 0.46),
    ),
    k.suit('spade', tx, ty + 62, 14, c.d2),
    k.chips(tx - 210, ty + 40, 6, 20),
    k.chips(tx + 210, ty + 44, 8, 20, { a: c.l2, b: c.d5 }),
    k.chips(tx + 160, ty + 64, 3, 20),
    // The fringed lamp.
    k.pendant(tx, 330, 250, ty + 30, 780, { shape: 'dome', o: 0.24, shade: c.a }),
    ...range(13).map((i) => line(tx - 114 + i * 19, 334, tx - 114 + i * 19, 356, c.l1, 4)),
  ]
}
