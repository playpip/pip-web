'use client'

// A row you swipe left to take away, as in a phone's own inbox: a short swipe
// leaves Delete showing, a long one does it. One row is open at a time, and a
// tap anywhere on an open row shuts it.
//
// A swipe is never the only way (a mouse, a keyboard, a screen reader): pair it
// with `ClearButton`, which is seen beside a mouse and heard everywhere.

import { useRef } from 'react'
import {
  animate,
  motion,
  type MotionNodeOptions,
  type PanInfo,
  useMotionValue,
  useTransform,
} from 'framer-motion'
import { Trash2, X } from 'lucide-react'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

/** How far a row stays open, which is how wide Delete is. */
const OPEN_PX = 84
/** Past this share of the row, letting go deletes. */
const FULL = 0.55
/** A flick this fast opens the row however short it was, in px a second. */
const FLICK = 350
/** Space between a card and its Delete. */
const CARD_GAP = 8

const SPRING = { type: 'spring', stiffness: 520, damping: 42 } as const

/** Shuts whichever row is open. */
let shutOpen: (() => void) | null = null

export function SwipeToClear({
  onClear,
  card = false,
  children,
  ...entrance
}: {
  onClear: () => void
  /** A free-standing card with its own corners, not a row in a list. */
  card?: boolean
  children: React.ReactNode
} & Pick<MotionNodeOptions, 'variants' | 'initial' | 'animate' | 'transition'>) {
  const box = useRef<HTMLLIElement>(null)
  const x = useMotionValue(0)
  const width = useTransform(x, (v) => Math.max(0, -v - (card ? CARD_GAP : 0)))
  const dragged = useRef(false)

  const shut = useRef(() => {
    animate(x, 0, SPRING)
  }).current
  const close = () => {
    if (shutOpen === shut) shutOpen = null
    shut()
  }

  const clear = () => {
    if (shutOpen === shut) shutOpen = null
    sound.play('tap')
    animate(x, -(box.current?.offsetWidth ?? 400), { duration: 0.18, ease: 'easeOut' })
    onClear()
  }

  const settle = (_: unknown, info: PanInfo) => {
    const at = x.get()
    if (at < -(box.current?.offsetWidth ?? 400) * FULL) return clear()
    if (at < 0 && info.velocity.x < FLICK && (at < -OPEN_PX / 2 || info.velocity.x < -FLICK)) {
      shutOpen = shut
      animate(x, -OPEN_PX, SPRING)
      return
    }
    close()
  }

  return (
    <motion.li
      ref={box}
      {...entrance}
      exit={{
        opacity: 0,
        height: 0,
        // The list's own gap closes with the card.
        ...(card ? { marginBottom: -12 } : {}),
        transition: { duration: 0.22, ease: 'easeOut' },
      }}
      className={cn('relative', !card && 'overflow-hidden')}
    >
      {/* Delete is as wide as the row has moved, so a row with no background
          of its own never shows it through. */}
      <motion.button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={clear}
        style={{ width }}
        className={cn(
          'absolute inset-y-0 right-0 grid place-items-center overflow-hidden bg-suit-red text-foreground',
          card && 'rounded-[1.5rem]',
        )}
      >
        <span className="flex flex-col items-center gap-0.5 text-2xs font-medium">
          <Trash2 className="size-5" />
          Delete
        </span>
      </motion.button>
      <motion.div
        drag="x"
        dragDirectionLock
        dragMomentum={false}
        dragConstraints={{ left: -2000, right: 0 }}
        dragElastic={0}
        style={{ x }}
        onPointerDownCapture={() => {
          dragged.current = false
          if (shutOpen !== shut) {
            shutOpen?.()
            shutOpen = null
          }
        }}
        onDragStart={() => {
          dragged.current = true
        }}
        onDragEnd={settle}
        // The end of a swipe is not a tap, and a tap on an open row shuts it.
        onClickCapture={(e) => {
          if (!dragged.current && x.get() > -1) return
          e.preventDefault()
          e.stopPropagation()
          if (!dragged.current) close()
        }}
        className="relative [&_a]:[-webkit-user-drag:none] [&_img]:[-webkit-user-drag:none]"
      >
        {children}
      </motion.div>
    </motion.li>
  )
}

/** The same thing without a swipe: a cross beside a mouse, spoken on a touch screen. */
export function ClearButton({
  label,
  onClear,
  className,
}: {
  label: string
  onClear: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={() => {
        sound.play('tap')
        onClear()
      }}
      aria-label={label}
      className={cn(
        'grid size-10 place-items-center rounded-full transition active:scale-95 pointer-coarse:sr-only',
        className,
      )}
    >
      <X className="size-4" />
    </button>
  )
}
