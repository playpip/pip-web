'use client'

// The month as a short road of its own (components/road is the long ones): a
// wave from nothing to a hundred, a chip at each stop, and a face for everybody
// on it. Yours is the big one.

import { useId } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Stone } from '@/components/road/Stone'
import type { AvatarSpec } from '@/lib/avatar'
import { MONTH_GOAL, MONTH_STOPS } from '@/lib/month'
import { useProfile } from '@/store/profile'

const W = 1000
const H = 300

/** A point on the wave, for a share of the way along, in the box's own units. */
export function along(share: number): readonly [x: number, y: number] {
  const s = Math.max(0, Math.min(1, share))
  return [70 + s * (W - 140), H * 0.6 - Math.sin(s * Math.PI * 3) * 62 - s * 34]
}

/** Counts are bunched low early in a month, so the road gives them more room. */
export const shareOf = (right: number) => Math.sqrt(Math.min(1, right / MONTH_GOAL))

const draw = (to: number) =>
  Array.from({ length: 61 }, (_, i) => {
    const [x, y] = along((to * i) / 60)
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join('')

const pct = (n: number, of: number) => `${(100 * n) / of}%`

export interface Walker {
  handle: string
  name: string
  avatar: AvatarSpec | null
  right: number
}

export function MonthPath({
  right,
  accent,
  friends,
}: {
  right: number
  accent: string
  friends: readonly Walker[]
}) {
  const avatar = useProfile((s) => s.avatar)
  const still = useReducedMotion()
  const id = useId()
  const [x, y] = along(shareOf(right))
  return (
    <div
      role="img"
      aria-label={`${right} of ${MONTH_GOAL} right`}
      className="relative w-full"
      style={{ aspectRatio: `${W} / ${H}` }}
    >
      <svg
        aria-hidden
        viewBox={`0 0 ${W} ${H}`}
        className="absolute inset-0 size-full overflow-visible"
        fill="none"
      >
        <defs>
          <radialGradient id={id}>
            <stop offset="0" stopColor={accent} stopOpacity="0.3" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx={W / 2} cy={H * 0.55} rx={W * 0.55} ry={H * 0.6} fill={`url(#${id})`} />
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d={draw(1)}
            stroke="var(--color-table-shade)"
            strokeWidth="46"
            transform="translate(0 10)"
          />
          <path d={draw(1)} stroke="var(--color-table-rail-edge)" strokeWidth="42" />
          <path d={draw(1)} stroke="var(--color-table-cloth)" strokeWidth="36" />
          <path
            d={draw(1)}
            stroke="var(--color-chip-slate)"
            strokeWidth="3"
            strokeDasharray="12 14"
          />
          <motion.path
            d={draw(1)}
            stroke={accent}
            strokeWidth="7"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: shareOf(right) }}
            transition={still ? { duration: 0 } : { duration: 1.1, ease: 'easeOut', delay: 0.2 }}
          />
        </g>
      </svg>
      {MONTH_STOPS.map((stop) => {
        const [sx, sy] = along(shareOf(stop))
        return (
          <span
            key={stop}
            aria-hidden
            className="absolute flex w-[9%] min-w-8 -translate-x-1/2 -translate-y-1/3 flex-col items-center [&_svg]:h-auto [&_svg]:w-full"
            style={{ left: pct(sx, W), top: pct(sy, H) }}
          >
            <Stone
              state={right >= stop ? 'done' : 'ahead'}
              accent={accent}
              kind="table"
              number={stop}
              big={stop === MONTH_GOAL}
              width={80}
            />
          </span>
        )
      })}
      {friends.map((f, i) => {
        const [fx, fy] = along(shareOf(f.right))
        return (
          <span
            key={f.handle}
            aria-hidden
            title={f.name}
            className="absolute -translate-x-1/2 rounded-full ring-2 ring-foreground/70"
            // Under the road, every other one lower, so a crowd stays readable.
            style={{ left: pct(fx, W), top: pct(fy + 34 + (i % 2) * 26, H) }}
          >
            {f.avatar && <PlayerAvatar spec={f.avatar} size={26} className="bg-background" />}
          </span>
        )
      })}
      {avatar && (
        <motion.span
          aria-hidden
          className="absolute"
          initial={still ? false : { left: pct(along(0)[0], W), top: pct(along(0)[1], H) }}
          animate={{ left: pct(x, W), top: pct(y, H) }}
          transition={still ? { duration: 0 } : { duration: 1.1, ease: 'easeOut', delay: 0.2 }}
        >
          <span className="road-bob flex -translate-x-1/2 -translate-y-full flex-col items-center">
            <PlayerAvatar
              spec={avatar}
              size={44}
              className="bg-background shadow-lg shadow-black/60 ring-4 ring-pip"
            />
            <span className="mt-[3px] border-x-[7px] border-t-[10px] border-x-transparent border-t-pip" />
          </span>
        </motion.span>
      )}
    </div>
  )
}
