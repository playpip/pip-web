import type { StepKind } from '@/lib/road/steps'

// One step of a road: a poker chip lying on it, drawn in the same tilt as the
// models beside it (scripts/art/road). Done, it is the place's own colour; the
// one you are on is white; the rest are dark, with what they are on the face.

export type StoneState = 'done' | 'here' | 'ahead'

const mix = (a: string, share: number, b: string) => `color-mix(in srgb, ${a} ${share}%, ${b})`
const grey = (share: number) => mix('var(--color-cardface)', share, 'var(--color-table-shade)')

const ICONS: Partial<Record<StepKind, string>> = {
  lesson: 'M34 14.500 L50 23 L34 31.500 Z',
  drill: 'M40 13 A15 10 0 1 1 39.900 13 M40 19 A6 4 0 1 1 39.900 19',
  tour: 'M33 33 V13 L50 17.500 L33 23',
  // A star, lying down like everything else on the face of a chip.
  exam: 'M40 12.500 L43.300 19.800 L52.500 20.400 L45.400 25 L47.800 32.200 L40 28 L32.200 32.200 L34.600 25 L27.500 20.400 L36.700 19.800 Z',
}

/**
 * The stripes down the edge, evenly round the chip and cut to its curve: each
 * is a piece of the side itself, so none can hang below it, and they narrow
 * towards the ends as they turn away.
 */
const STRIPES = [-80, -48, -16, 16, 48, 80]
  .map((middle) => {
    const at = (degrees: number) => {
      const a = (degrees * Math.PI) / 180
      return [(40 + 38 * Math.sin(a)).toFixed(2), 21 * Math.cos(a)] as const
    }
    const [left, l] = at(middle - 5.5)
    const [right, r] = at(middle + 5.5)
    return `M${left} ${(23 + l).toFixed(2)} V${(34 + l).toFixed(2)} A38 21 0 0 0 ${right} ${(34 + r).toFixed(2)} V${(23 + r).toFixed(2)} Z`
  })
  .join('')

export function Stone({
  state,
  accent,
  kind,
  number,
  big,
  width,
}: {
  state: StoneState
  accent: string
  kind: StepKind
  /** On the face of a step ahead that has no picture of its own. */
  number: number
  big: boolean
  width: number
}) {
  const done = state === 'done'
  const here = state === 'here'
  const face = done ? accent : here ? 'var(--color-cardface)' : grey(big ? 27 : 19)
  const side = done ? mix(accent, 50, 'black') : here ? grey(66) : grey(10)
  const ticks = done ? mix(accent, 78, 'black') : here ? 'var(--color-pip)' : grey(23)
  const ring = done ? mix('white', 45, accent) : here ? grey(78) : big ? accent : grey(31)
  const icon = ICONS[kind]
  return (
    <svg
      aria-hidden
      viewBox="0 0 80 58"
      width={width}
      height={(width * 58) / 80}
      className="block overflow-visible transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-1 motion-reduce:transition-none"
    >
      <ellipse cx="40" cy="38" rx="40" ry="22" fill="black" fillOpacity="0.5" />
      <path d="M2 23 V34 A38 21 0 0 0 78 34 V23 Z" fill={side} />
      <path d={STRIPES} fill={ticks} />
      <ellipse cx="40" cy="23" rx="38" ry="21" fill={face} />
      <ellipse
        cx="40"
        cy="23"
        rx="28.500"
        ry="15.500"
        fill="none"
        stroke={ring}
        strokeWidth="1.8"
      />
      {done ? (
        <path
          d="M29 23 L37 29.500 L52 16.500"
          fill="none"
          stroke="var(--color-cardface)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : here ? null : icon ? (
        <path
          d={icon}
          fill={kind === 'lesson' || kind === 'exam' ? 'var(--color-cardface)' : 'none'}
          stroke={grey(84)}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <text x="40" y="29" textAnchor="middle" fontSize="17" fontWeight="700" fill={grey(84)}>
          {number}
        </text>
      )}
    </svg>
  )
}

/** The small spade a mark is counted in. */
export function Pip({ on, accent, size }: { on: boolean; accent: string; size: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={size}>
      <path
        d="M12 2C9 7 3 9.600 3 14.200 3 17 5 19 7.400 19c1.500 0 2.700-.7 3.500-1.800-.2 2-.9 3.500-2.100 4.800h6.400c-1.200-1.300-1.900-2.800-2.100-4.800.8 1.100 2 1.800 3.500 1.800C19 19 21 17 21 14.200 21 9.600 15 7 12 2Z"
        fill={on ? accent : 'none'}
        stroke={on ? accent : 'var(--muted-foreground)'}
        strokeWidth="1.6"
      />
    </svg>
  )
}
