// The picture backs: a whole drawing on the card rather than a fine repeat
// (components/CardBack draws those). Each fills a 64×92 card and is cropped to
// whatever size it is shown at. They stand still: a back that moves is the
// members' foil. Fixed colours, because the picture is the item.

import type { CardArt } from '@/config/cardBacks'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** Points staggered like bricks, so a scattered thing never lines up in columns. */
const staggered = (dx: number, dy: number): [number, number, number][] =>
  range(Math.ceil(92 / dy) + 1).flatMap((row) =>
    range(Math.ceil(64 / dx) + 1).map((col): [number, number, number] => [
      col * dx + (row % 2 ? 0 : dx / 2),
      row * dy + dy / 4,
      row * 7 + col,
    ]),
  )

const zigzag = (y: number) =>
  `M-4 ${y}${range(9)
    .map((i) => `L${i * 8 + 4} ${y + (i % 2 ? 0 : 7)}`)
    .join('')}`

/** The corner of a wobbling check: a square grid pushed about by two sines. */
const wobble = (col: number, row: number) =>
  `${(col * 10.7 + Math.sin(row * 1.1) * 3).toFixed(1)} ${(row * 10.2 + Math.sin(col * 1.3) * 3).toFixed(1)}`

const TERRAZZO: [string, string][] = [
  ['M6 5l8-2 3 6-7 4z', '#E0705F'],
  ['M28 2l7 3-3 7-7-3z', '#2F7F86'],
  ['M48 7l9-3 2 8-8 2z', '#E2AE3D'],
  ['M17 18l6 2-1 7-7-2z', '#33406E'],
  ['M39 17l9 2-4 7-7-3z', '#E0705F'],
  ['M1 29l7-2 2 7-6 3z', '#E2AE3D'],
  ['M27 31l8-3 4 6-7 5z', '#8FB79B'],
  ['M52 27l8 3-3 8-7-4z', '#33406E'],
  ['M12 42l8 1-2 8-7-2z', '#2F7F86'],
  ['M42 43l7-1 3 7-8 2z', '#E2AE3D'],
  ['M27 48l7 2-3 6-6-2z', '#E0705F'],
  ['M2 57l8-1 1 7-8 2z', '#8FB79B'],
  ['M55 54l7 2-2 8-7-3z', '#2F7F86'],
  ['M17 62l8-3 3 8-8 2z', '#E2AE3D'],
  ['M37 61l9 2-4 8-7-4z', '#33406E'],
  ['M5 74l7 1-1 8-8-3z', '#E0705F'],
  ['M24 77l8-1 2 7-8 3z', '#2F7F86'],
  ['M49 75l9-1 1 8-8 2z', '#8FB79B'],
  ['M38 84l6 1 1 7h-8z', '#E0705F'],
  ['M14 88l7-1 1 5h-8z', '#33406E'],
]

const KOI_BODY = 'M0-15C6-13 7-4 4 5 3 9 1.500 12 0 15-1.500 12-3 9-4 5-7-4-6-13 0-15z'

function Koi({ at, patch }: { at: string; patch: string }) {
  return (
    <g transform={at}>
      <path d="M0 13c3 2 6 6 6 10-3-1-5-3-6-5-1 2-3 4-6 5 0-4 3-8 6-10z" fill="#F9EBDD" />
      <path d="M4-6c4 0 7 3 8 7-4 0-7-1-9-3zM-4-6c-4 0-7 3-8 7 4 0 7-1 9-3z" fill="#F9EBDD" />
      <path d={KOI_BODY} fill="#FFF8EF" />
      <path
        d="M-4-12c3-4 7-2 8 2 0 3-3 4-5 3s-4-2-3-5zM-4.500 0c3-2 7-1 8 2 0 4-2 6-4 6s-4-4-4-8z"
        fill={patch}
      />
      <circle cx="-3.200" cy="-10" r=".8" fill="#22222B" />
      <circle cx="3.200" cy="-10" r=".8" fill="#22222B" />
    </g>
  )
}

const ART: Record<CardArt, React.ReactNode> = {
  gingham: (
    <g fill="#D8443F" fillOpacity=".55">
      {range(5).map((i) => (
        <rect key={`v${i}`} x={i * 14 - 3} y="0" width="7" height="92" />
      ))}
      {range(7).map((i) => (
        <rect key={`h${i}`} x="0" y={i * 14 - 3} width="64" height="7" />
      ))}
    </g>
  ),
  deckchair: (
    <>
      {range(5).map((i) => (
        <g key={i}>
          <rect x={i * 16 - 4} y="0" width="8" height="92" fill="#2B8C88" />
          <rect x={i * 16 + 7} y="0" width="2" height="92" fill="#E9A23B" />
        </g>
      ))}
    </>
  ),
  daisies: (
    <>
      {staggered(21, 15).map(([x, y, k]) => (
        <g key={k} transform={`translate(${x} ${y}) rotate(${k * 23})`}>
          {range(7).map((i) => (
            <ellipse
              key={i}
              cx="0"
              cy="-4.200"
              rx="1.700"
              ry="3"
              fill="#FFFDF6"
              transform={`rotate(${(i * 360) / 7})`}
            />
          ))}
          <circle r="2.200" fill="#F2B933" />
        </g>
      ))}
    </>
  ),
  terrazzo: (
    <>
      {TERRAZZO.map(([d, fill]) => (
        <path key={d} d={d} fill={fill} />
      ))}
    </>
  ),
  scallops: (
    <>
      {/* Bottom row first, so each row overlaps the one under it. */}
      {range(13)
        .reverse()
        .flatMap((row) =>
          range(6).map((col) => (
            <g
              key={`${row}-${col}`}
              transform={`translate(${col * 13 + (row % 2 ? 0 : 6.5)} ${row * 7.5})`}
            >
              <circle r="7.500" fill={['#F4B8AE', '#E88F8B', '#FBDDD0'][row % 3]} />
              <circle r="7.100" fill="none" stroke="#FFF6EE" strokeWidth=".9" />
              <circle r="4" fill="none" stroke="#FFF6EE" strokeWidth=".7" opacity=".7" />
            </g>
          )),
        )}
    </>
  ),
  zigzag: (
    <g fill="none" strokeWidth="4.200" strokeLinejoin="miter">
      {range(13).map((i) => (
        <path
          key={i}
          d={zigzag(i * 8 - 6)}
          stroke={['#C8503C', '#E2A03F', '#2F6F73', '#F6E8CF'][i % 4]}
        />
      ))}
    </g>
  ),
  lemons: (
    <>
      {staggered(25, 18).map(([x, y, k]) => (
        <g key={k} transform={`translate(${x} ${y}) rotate(${(k * 47) % 180})`}>
          <path d="M0-6c2-4 6-5 9-4-1 3-5 5-9 4z" fill="#2F7A55" />
          <path
            d="M0-8.500c1 1 1.500 1.500 3 2.300C6-4 6.500 3 3 6 1.500 7 1 7.500 0 8.500-1 7.500-1.500 7-3 6-6.500 3-6-4-3-6.200-1.500-7-1-7.500 0-8.500z"
            fill="#FFD84A"
          />
          <path
            d="M-3.300-3c-1.200 2-1 4.500.3 6.300"
            fill="none"
            stroke="#FFF3B0"
            strokeWidth="1.300"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  wobble: (
    <>
      {range(11).flatMap((r) =>
        range(8).map((c) => {
          const [col, row] = [c - 1, r - 1]
          if ((col + row) % 2) return null
          return (
            <path
              key={`${row}-${col}`}
              d={`M${wobble(col, row)}L${wobble(col + 1, row)}L${wobble(col + 1, row + 1)}L${wobble(col, row + 1)}z`}
              fill="#C4304C"
            />
          )
        }),
      )}
    </>
  ),
  arches: (
    <>
      {range(7).flatMap((row) =>
        range(3).map((col) => (
          <g
            key={`${row}-${col}`}
            transform={`translate(${col * 32 + (row % 2 ? 0 : 16)} ${row * 16 + 10})`}
          >
            <circle r="17" fill="#F8ECD6" />
            {['#D9534F', '#EE9A4D', '#F2C84B', '#5BA58C', '#4B7FB5'].map((fill, i) => (
              <circle key={fill} r={15.5 - i * 2.8} fill={fill} />
            ))}
            <circle r="1.800" fill="#F8ECD6" />
          </g>
        )),
      )}
    </>
  ),
  nightsky: (
    <>
      <circle cx="40" cy="27" r="13" fill="#F7E3A1" />
      <circle cx="46" cy="23" r="11.500" fill="#1E2550" />
      {[
        [10, 12, 1.1],
        [22, 24, 0.8],
        [12, 38, 1],
        [30, 50, 1.2],
        [54, 46, 0.9],
        [50, 24, 0.9],
        [24, 7, 0.7],
        [56, 9, 1.1],
        [8, 56, 0.8],
        [43, 58, 0.7],
      ].map(([x, y, s]) => (
        <path
          key={`${x}-${y}`}
          d="M0-3.500.8-.8 3.500 0 .8.800 0 3.500-.8.800-3.500 0-.8-.8z"
          transform={`translate(${x} ${y}) scale(${s})`}
          fill="#FFF6D8"
        />
      ))}
      <path d="M0 74c5-7 13-7 17-2 4-8 16-8 20 0 5-5 11-4 14 1 4-4 9-3 13 0v19H0z" fill="#4A568F" />
      <path d="M0 83c6-5 12-4 16 0 6-6 14-5 18 0 5-4 12-4 16 1 5-3 10-3 14 0v8H0z" fill="#7D89C0" />
    </>
  ),
  sunset: (
    <>
      <rect width="64" height="30" fill="#5A2F6B" />
      <rect y="22" width="64" height="18" fill="#A33F73" />
      <rect y="38" width="64" height="14" fill="#DE6461" />
      <rect y="50" width="64" height="12" fill="#F39A5B" />
      <circle cx="32" cy="42" r="19" fill="#FFD467" />
      {[
        [44, 1.6, 37.4],
        [49, 2.2, 34.4],
        [54, 2.8, 27.6],
      ].map(([y, h, w]) => (
        <rect key={y} x={32 - w! / 2} y={y} width={w} height={h} fill="#E87B5C" />
      ))}
      <rect y="60" width="64" height="32" fill="#2C2350" />
      {[
        [64, 32],
        [69, 24],
        [74, 28],
        [79, 16],
        [84, 20],
      ].map(([y, w]) => (
        <rect key={y} x={32 - w! / 2} y={y} width={w} height="1.800" rx=".9" fill="#F39A5B" />
      ))}
    </>
  ),
  koi: (
    <>
      <g fill="none" stroke="#5FA3AC" strokeWidth=".8" opacity=".7">
        {[
          [16, 70, 8],
          [16, 70, 13],
          [50, 18, 7],
          [50, 18, 12],
        ].map(([x, y, r]) => (
          <circle key={`${x}-${r}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <path d="M8 8a8 8 0 1 0 9-4l-3 6z" fill="#4F9A6B" />
      <path d="M57 86a8 8 0 1 0-9-3l6-2z" fill="#3F8459" />
      <circle cx="8" cy="12" r="2.400" fill="#F4B6C6" />
      <Koi at="translate(21 41) rotate(24)" patch="#EE6A3A" />
      <Koi at="translate(45 55) rotate(204)" patch="#D8402F" />
    </>
  ),
}

export function CardBackArt({ art }: { art: CardArt }) {
  return (
    <svg
      viewBox="0 0 64 92"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      {ART[art]}
    </svg>
  )
}
