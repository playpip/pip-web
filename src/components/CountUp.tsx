'use client'

import { useEffect, useRef, useState } from 'react'
import { animate } from 'framer-motion'

/** Smoothly tweens between numeric values instead of snapping. */
export function CountUp({
  value,
  className,
  format = (n) => Math.round(n).toLocaleString(),
  duration = 0.6,
  delay = 0,
}: {
  value: number
  className?: string
  format?: (n: number) => string
  duration?: number
  /** Seconds to hold the old value before moving. */
  delay?: number
}) {
  const [display, setDisplay] = useState(value)
  const prev = useRef(value)

  useEffect(() => {
    const controls = animate(prev.current, value, {
      duration,
      delay,
      ease: 'easeOut',
      onUpdate: (v) => setDisplay(v),
    })
    prev.current = value
    return () => controls.stop()
  }, [value, duration, delay])

  return <span className={className}>{format(display)}</span>
}
