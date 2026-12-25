'use client'

// A hole card lying face down whose near corner bends up while you hold it, and
// which turns over when the hand is done. The fold itself is `lib/peek`.

import { useEffect } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { CardBack } from '@/components/CardBack'
import { CornerFace, PlayingCard, type CardSize } from '@/components/PlayingCard'
import type { CardBackDesign } from '@/config/cardBacks'
import type { Card } from '@/lib/poker/cards'
import { FOLD_ANGLE, foldAt } from '@/lib/peek'
import { cn } from '@/lib/utils'

export function PeekCard({
  card,
  size,
  back,
  down,
  looking,
  index = 0,
  flat = false,
  className,
}: {
  card: Card
  size: CardSize
  back: CardBackDesign
  down: boolean
  looking: boolean
  index?: number
  /** No shadows: a folded hand is dimmed (see `HeroCards` on the iOS halo). */
  flat?: boolean
  className?: string
}) {
  const still = useReducedMotion()
  const lift = useMotionValue(0)
  useEffect(() => {
    const to = looking ? 1 : 0
    if (still) {
      lift.jump(to)
      return
    }
    // Up with a little give, each card just behind the last, the way a thumb
    // runs along them. Down together and quicker: let go and they drop.
    const curl = animate(
      lift,
      to,
      looking
        ? { type: 'spring', stiffness: 210, damping: 21, delay: index * 0.05 }
        : { type: 'spring', stiffness: 420, damping: 38 },
    )
    return () => curl.stop()
  }, [looking, still, lift, index])

  const fold = useTransform(lift, (p) => foldAt(p))
  // Flat, the back is not clipped at all, so its rounded edge stays crisp.
  const backClip = useTransform(lift, (p) => (p <= 0.001 ? 'none' : foldAt(p).back))
  const flapClip = useTransform(fold, (f) => f.flap)
  const flapMove = useTransform(fold, (f) => f.transform)
  const flapShown = useTransform(lift, (p) => (p <= 0.001 ? 'hidden' : 'visible'))
  // The bend: dark in the crease, a highlight where the card curls, then flat.
  const shade = useTransform(
    fold,
    ({ crease: c }) =>
      `linear-gradient(${FOLD_ANGLE}, rgba(0,0,0,0.34) ${c}%, rgba(0,0,0,0.08) ${c + 6}%, rgba(255,255,255,0.22) ${c + 11}%, rgba(0,0,0,0) ${c + 20}%)`,
  )

  return (
    <motion.div
      className={cn('relative', className)}
      style={{ perspective: 900 }}
      initial={{ opacity: 0, y: -14, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26, delay: index * 0.06 }}
    >
      <motion.div
        className="relative"
        style={{ transformStyle: 'preserve-3d' }}
        initial={false}
        animate={{ rotateY: down ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 170, damping: 20, delay: down ? 0 : index * 0.08 }}
      >
        <div style={{ backfaceVisibility: 'hidden' }} aria-hidden={down}>
          <PlayingCard
            card={card}
            size={size}
            className={cn(flat && 'shadow-none dark:shadow-none')}
          />
        </div>
        <div
          className="absolute inset-0"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          aria-hidden={!looking}
        >
          {/* Shadows sit on wrappers outside the clips, never on the card: a
              clipped card loses its own, and it popped back in the moment the
              corner landed. Out here it follows the card's shape all the way. */}
          <div className={cn(!flat && 'drop-shadow-[0_6px_7px_rgba(0,0,0,0.4)]')}>
            <motion.div style={{ clipPath: backClip }}>
              <CardBack design={back} size={size} className="shadow-none dark:shadow-none" />
            </motion.div>
          </div>
          <motion.div
            className={cn(
              'pointer-events-none absolute inset-0',
              !flat && 'drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]',
            )}
            style={{ visibility: flapShown }}
          >
            <motion.div
              className="absolute inset-0"
              style={{ clipPath: flapClip, transform: flapMove, transformOrigin: '0 0' }}
            >
              <CornerFace card={card} size={size} />
              <motion.span className="absolute inset-0" style={{ backgroundImage: shade }} />
            </motion.div>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  )
}
