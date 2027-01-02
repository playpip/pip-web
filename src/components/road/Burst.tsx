'use client'

import { motion, useReducedMotion } from 'framer-motion'

// The moment a step is done: a ring going out along the floor and a few pips
// rising off the chip. Leaving a place behind, a second ring and more of them.
// It is over in under a second, covers nothing, and asks for nothing.

const PIPS = 7
const PIPS_AT_THE_END = 14

export function Burst({ accent, big, width }: { accent: string; big: boolean; width: number }) {
  const still = useReducedMotion()
  if (still) return null
  const count = big ? PIPS_AT_THE_END : PIPS
  const reach = width * (big ? 1.15 : 0.8)
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 grid place-items-center"
    >
      {[0, ...(big ? [0.16] : [])].map((delay) => (
        <motion.span
          key={delay}
          className="absolute rounded-[50%] border-2"
          style={{ width, height: width * 0.55, borderColor: accent, top: 0 }}
          initial={{ scale: 0.9, opacity: 0.9 }}
          animate={{ scale: big ? 2.3 : 1.7, opacity: 0 }}
          transition={{ duration: big ? 0.9 : 0.65, delay, ease: 'easeOut' }}
        />
      ))}
      {Array.from({ length: count }, (_, i) => {
        const angle = (Math.PI * (i + 0.5)) / count
        // Every other one goes less far, so they read as a scatter and not a fan.
        const far = reach * (i % 2 ? 0.72 : 1)
        return (
          <motion.span
            key={i}
            className="absolute size-1.5 rounded-full"
            style={{ backgroundColor: i % 3 ? accent : 'var(--color-cardface)', top: width * 0.25 }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{
              x: -Math.cos(angle) * far,
              y: [0, -Math.sin(angle) * far * 0.9 - 14, -Math.sin(angle) * far * 0.55],
              opacity: [1, 1, 0],
              scale: [1, 1, 0.5],
            }}
            transition={{ duration: big ? 0.95 : 0.75, ease: 'easeOut' }}
          />
        )
      })}
    </span>
  )
}
