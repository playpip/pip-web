// The mark after a name (config/flairs). A free flair is its emoji; the rest
// are drawn here, on a 24-unit square, so a bought or earned one never looks
// like a free one. Fixed colours rather than theme tokens, for the reason a
// card back's are: the picture is the item, and it does not change with the
// screen it is on.

import { flairById } from '@/config/flairs'
import { cn } from '@/lib/utils'

const GOLD = '#E9B949'
const GOLD_DEEP = '#B7791F'
const GOLD_LIGHT = '#FBE7A1'

/** The drawings, by flair id. Each fills a 24×24 box. */
const ART: Record<string, React.ReactNode> = {
  'flair-spade': (
    <>
      <path
        d="M12 2C8 6.5 3.5 9.2 3.5 13.4c0 2.7 2 4.6 4.4 4.6 1.3 0 2.4-.5 3.2-1.4L10 21.5h4l-1.1-4.9c.8.9 1.9 1.4 3.2 1.4 2.4 0 4.4-1.9 4.4-4.6C20.500 9.200 16 6.500 12 2z"
        fill={GOLD}
      />
      <path
        d="M12 2c-1.500 1.700-3 3.100-4.300 4.400C9.300 5.700 10.700 4.200 12 2z"
        fill={GOLD_LIGHT}
      />
      <path
        d="M12 2c4 4.500 8.500 7.200 8.500 11.400 0 2.700-2 4.600-4.400 4.600-1.300 0-2.400-.500-3.200-1.400L14 21.500h-2V2z"
        fill={GOLD_DEEP}
        opacity=".45"
      />
    </>
  ),
  'flair-cherries': (
    <>
      <path
        d="M15.500 2.500c-4 1.500-6.500 5-7.500 9.500M15.500 2.500c.500 3.500.800 6.500 1 9.500"
        fill="none"
        stroke="#5B8C3A"
        strokeWidth="1.600"
        strokeLinecap="round"
      />
      <path d="M15.500 2.500c2.200-.300 4 .500 5 2-2 .800-3.800.300-5-2z" fill="#6FAE46" />
      <circle cx="7.500" cy="16.500" r="5" fill="#D8334A" />
      <circle cx="17" cy="16" r="4.500" fill="#B81F3A" />
      <circle cx="5.900" cy="14.800" r="1.300" fill="#FFB3BF" />
      <circle cx="15.600" cy="14.500" r="1.100" fill="#F28C9D" />
    </>
  ),
  'flair-bolt': (
    <>
      <path d="M14 1.500 4.500 13.500h6L9 22.500l10.500-13h-6.300L14 1.500z" fill="#FFD23F" />
      <path
        d="M14 1.500 12.800 9.500h6.700L9 22.500l2.200-9h-1.700L14 1.500z"
        fill="#F59E0B"
        opacity=".55"
      />
    </>
  ),
  'flair-horseshoe': (
    <>
      <path
        d="M5 3.500v8.200a7 7 0 0 0 14 0V3.500h-4v8.200a3 3 0 0 1-6 0V3.500H5z"
        fill="#B8C4D0"
      />
      <path
        d="M15 3.500h4v8.200a7 7 0 0 1-7 7v-4a3 3 0 0 0 3-3V3.500z"
        fill="#7C8A99"
        opacity=".7"
      />
      <rect x="4" y="2.500" width="6" height="2.600" rx=".8" fill="#5E6B78" />
      <rect x="14" y="2.500" width="6" height="2.600" rx=".8" fill="#5E6B78" />
      {[
        [7, 8],
        [7, 12],
        [17, 8],
        [17, 12],
        [12, 16.7],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r=".9" fill="#3D4852" />
      ))}
    </>
  ),
  'flair-bullseye': (
    <>
      <circle cx="12" cy="12" r="10" fill="#E5484D" />
      <circle cx="12" cy="12" r="7" fill="#F4EDE1" />
      <circle cx="12" cy="12" r="4.200" fill="#E5484D" />
      <circle cx="12" cy="12" r="1.600" fill="#F4EDE1" />
      <path d="M12 12 21 3" stroke="#2B2B33" strokeWidth="1.500" strokeLinecap="round" />
      <path d="m18.500 2.500 3 3-2.200.500-.800-2.300z" fill="#FFD23F" />
    </>
  ),
  'flair-chips': (
    <>
      {[
        [17.5, '#3B82C4', '#1F5C94'],
        [12.5, '#E5484D', '#A32A2E'],
        [7.5, '#4FB477', '#2E7D4F'],
      ].map(([y, top, side]) => (
        <g key={y as number}>
          <path d={`M3 ${y}v3c0 1.900 4 3.400 9 3.400s9-1.500 9-3.400v-3z`} fill={side as string} />
          <ellipse cx="12" cy={y as number} rx="9" ry="3.400" fill={top as string} />
          <ellipse
            cx="12"
            cy={y as number}
            rx="5.500"
            ry="1.900"
            fill="none"
            stroke="#F4EDE1"
            strokeWidth=".9"
            strokeDasharray="2 1.600"
          />
        </g>
      ))}
    </>
  ),
  'flair-rocket': (
    <>
      <path
        d="M9 17.500c-1.500 1-2.300 2.800-2.300 4.700 1.900 0 3.600-.9 4.600-2.400z"
        fill="#FF8A3D"
      />
      <path
        d="M15 17.500c1.500 1 2.300 2.800 2.300 4.700-1.900 0-3.600-.9-4.600-2.400z"
        fill="#FF8A3D"
      />
      <path
        d="M12 1.500c4.500 3 6 8 5 13.500l-2 2.500H9l-2-2.500C6 9.500 7.500 4.500 12 1.500z"
        fill="#E8EDF2"
      />
      <path d="M12 1.500c4.500 3 6 8 5 13.500l-2 2.500h-3V1.500z" fill="#B8C4D0" />
      <path
        d="M12 1.500c1.700 1.100 2.900 2.500 3.800 4H8.200c.9-1.500 2.100-2.900 3.800-4z"
        fill="#E5484D"
      />
      <circle cx="12" cy="9.500" r="2.300" fill="#3B82C4" />
      <circle cx="12" cy="9.500" r="2.300" fill="none" stroke="#5E6B78" strokeWidth=".8" />
      <path d="M7 13 3.500 17.500 7.500 17zM17 13l3.500 4.500-4-.500z" fill="#E5484D" />
      <path d="M10 17.500h4l-2 5z" fill="#FFD23F" />
    </>
  ),
  'flair-star': (
    <>
      <path
        d="m12 1.800 3.100 6.500 7.100.900-5.200 4.900 1.400 7-6.400-3.500-6.400 3.500 1.400-7L1.800 9.200l7.100-.900z"
        fill={GOLD}
      />
      <path
        d="m12 1.800 3.100 6.500 7.100.900-5.200 4.900 1.400 7L12 17.600z"
        fill={GOLD_DEEP}
        opacity=".5"
      />
      <path d="m12 5.500 1.300 2.900-2.600 0z" fill={GOLD_LIGHT} />
    </>
  ),
  'flair-gem': (
    <>
      <path d="M6.500 3h11L22 9 12 21.500 2 9z" fill="#5CC8E8" />
      <path d="M6.500 3 2 9h6zM17.500 3 22 9h-6z" fill="#8EDDF2" />
      <path d="M6.500 3h11L16 9H8z" fill="#C5F0FA" />
      <path d="M2 9h6l4 12.500zM22 9h-6l-4 12.500z" fill="#2E9CC4" />
      <path d="M8 9h8l-4 12.500z" fill="#44B4D9" />
    </>
  ),
  'flair-trophy': (
    <>
      <path
        d="M6 5H2.500c0 4 1.500 6.500 4.500 7M18 5h3.500c0 4-1.500 6.500-4.500 7"
        fill="none"
        stroke={GOLD_DEEP}
        strokeWidth="1.700"
        strokeLinecap="round"
      />
      <path d="M6 2.500h12v6.500a6 6 0 0 1-12 0z" fill={GOLD} />
      <path d="M12 2.500h6v6.500a6 6 0 0 1-6 6z" fill={GOLD_DEEP} opacity=".45" />
      <rect x="10.700" y="14.500" width="2.600" height="3.500" fill={GOLD_DEEP} />
      <rect x="7" y="18" width="10" height="3.500" rx="1" fill="#6B4A2B" />
      <path
        d="M8 4.500c0 2.500.500 4.500 1.500 5.500"
        fill="none"
        stroke={GOLD_LIGHT}
        strokeWidth="1.100"
        strokeLinecap="round"
      />
    </>
  ),
  'flair-crown': (
    <>
      <path d="M2.500 7.500 6.500 16h11l4-8.500-5 3.500L12 4l-4.500 7z" fill={GOLD} />
      <path d="M12 4v12h5.500l4-8.500-5 3.500z" fill={GOLD_DEEP} opacity=".45" />
      <rect x="6" y="16.500" width="12" height="3.500" rx="1" fill={GOLD_DEEP} />
      <circle cx="2.500" cy="7" r="1.500" fill={GOLD_LIGHT} />
      <circle cx="21.500" cy="7" r="1.500" fill={GOLD_LIGHT} />
      <circle cx="12" cy="3.500" r="1.700" fill={GOLD_LIGHT} />
      <circle cx="12" cy="18.250" r="1.100" fill="#E5484D" />
      <circle cx="8.300" cy="18.250" r=".9" fill="#5CC8E8" />
      <circle cx="15.700" cy="18.250" r=".9" fill="#5CC8E8" />
    </>
  ),
  'flair-ingot': (
    <>
      <path d="M6.500 8h11l4.500 10.500H2z" fill={GOLD} />
      <path d="M6.500 8h11l-1.700-3H8.200z" fill={GOLD_LIGHT} />
      <path d="M17.500 8 22 18.500h-6L14 8z" fill={GOLD_DEEP} opacity=".55" />
      <path d="M7.800 10.500h8.400l2 5.500H5.800z" fill="none" stroke={GOLD_DEEP} strokeWidth="1" />
      <path
        d="m19.500 1.500.700 1.800 1.800.700-1.800.700-.700 1.800-.700-1.800L17 4l1.800-.700z"
        fill="#FFFFFF"
      />
    </>
  ),
  'flair-ember': (
    <>
      <path
        d="M12 1.500c1 4 5.500 6 5.500 11.500a5.500 5.500 0 0 1-11 0c0-2.200 1-3.800 2.200-5 .2 1.500.8 2.500 1.800 3 0-3.500.5-6.500 1.500-9.500z"
        fill="#FF8A3D"
      />
      <path
        d="M12 9.500c.6 2 2.800 3 2.800 5.700a2.800 2.800 0 0 1-5.600 0c0-1.700 1.200-2.700 2-3.500.2-.7.500-1.400.8-2.200z"
        fill="#FFD23F"
      />
      <path
        d="M12 14c.3.800 1.100 1.200 1.100 2.200a1.100 1.100 0 0 1-2.200 0c0-.9.700-1.400 1.100-2.200z"
        fill="#FFF3C4"
      />
      <rect x="6" y="20" width="12" height="2.200" rx="1.100" fill="#6B4A2B" />
    </>
  ),
  'flair-comet': (
    <>
      <path d="M2 2.500 15 11.500 11.500 15z" fill="#8FB8FF" opacity=".55" />
      <path d="M5.500 1.500 16.500 10 14 12.500z" fill="#C7DBFF" opacity=".8" />
      <path d="M1.500 6.500 12 13.500 10 16z" fill="#C7DBFF" opacity=".5" />
      <circle cx="16" cy="16" r="6" fill="#E8F0FF" />
      <circle cx="16" cy="16" r="6" fill="#5B8DEF" opacity=".35" />
      <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
    </>
  ),
  'flair-pip': (
    <>
      <rect x="2" y="2" width="20" height="20" rx="6" fill="#7C8CF0" />
      <rect x="2" y="2" width="20" height="20" rx="6" fill="#4C58B8" opacity=".35" />
      <circle cx="8.500" cy="8.500" r="2.300" fill="#F4EDE1" />
      <circle cx="15.500" cy="15.500" r="2.300" fill="#F4EDE1" />
      <path
        d="M4 8a6 6 0 0 1 6-5.500"
        fill="none"
        stroke="#C5CCFF"
        strokeWidth="1.100"
        strokeLinecap="round"
      />
    </>
  ),
  'flair-laurel': (
    <>
      {[-1, 1].map((d) => (
        <g key={d} transform={`translate(12 12) scale(${d} 1)`}>
          <path
            d="M-1.500 9.500C-7 8-9.500 3.500-8.500-3"
            fill="none"
            stroke="#3F7A4B"
            strokeWidth="1.300"
            strokeLinecap="round"
          />
          {[
            [-8.3, -3, -20],
            [-8.6, 0.5, -5],
            [-7.8, 3.8, 15],
            [-5.8, 6.6, 40],
            [-3, 8.6, 65],
          ].map(([x, y, r]) => (
            <ellipse
              key={`${x}`}
              cx={x}
              cy={y}
              rx="1.500"
              ry="3"
              fill="#5FAE6C"
              transform={`rotate(${r} ${x} ${y})`}
            />
          ))}
        </g>
      ))}
      <path
        d="m12 6.500 1.300 2.700 3 .400-2.200 2 .600 2.900-2.700-1.500-2.700 1.500.600-2.900-2.200-2 3-.400z"
        fill={GOLD}
      />
    </>
  ),
}

/**
 * A flair at `size` pixels. Renders nothing for no flair, or an id Pip no
 * longer has, so a caller can put it after any name unconditionally.
 */
export function Flair({
  id,
  size = 16,
  className,
}: {
  id: string | null | undefined
  size?: number
  className?: string
}) {
  const flair = flairById(id)
  if (!flair) return null
  if (flair.emoji) {
    return (
      <span
        role="img"
        aria-label={flair.name}
        title={flair.name}
        className={cn('inline-block shrink-0 leading-none select-none', className)}
        style={{ fontSize: size * 0.95, width: size, textAlign: 'center' }}
      >
        {flair.emoji}
      </span>
    )
  }
  return (
    <svg
      role="img"
      aria-label={flair.name}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn('inline-block shrink-0', className)}
    >
      <title>{flair.name}</title>
      {ART[flair.id]}
    </svg>
  )
}

/** Every drawn flair has a drawing: for the test that keeps the two in step. */
export const DRAWN_FLAIRS: readonly string[] = Object.keys(ART)
