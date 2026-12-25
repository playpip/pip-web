'use client'

// "Cards face down" (Settings → At the table): whether your cards are down, and
// whether you are holding them up to look. One hook per table, because the
// cards and the panel beside them have to agree: the hand's name and the win %
// would tell you what the cards are.

import { useEffect, useState } from 'react'
import type { HandState, Player } from '@/lib/poker/engine'
import { useProfile } from '@/store/profile'
import { sound } from '@/lib/sound'

export interface Peek {
  /** The cards are lying face down. */
  down: boolean
  /** They are down and the corner is up. */
  looking: boolean
  /** Held by a finger, which covers the card, so it has to lift clear. */
  touch: boolean
  /** Nobody has looked at this table yet: say how. */
  hint: boolean
  /** Start looking. The hook lets go by itself. */
  hold: (by: PointerHold | 'key') => void
}

type PointerHold = { pointerId: number; pointerType: string }

/** Null with the setting off, which leaves the table exactly as it was. */
export function usePeek(
  hand: HandState | null,
  hero: Player | undefined,
  /** The cards have to be seen to be used: Five-Card Draw's discard round. */
  open = false,
): Peek | null {
  const on = useProfile((s) => s.cardsFaceDown)
  const [held, setHeld] = useState<PointerHold | 'key' | null>(null)
  const [looked, setLooked] = useState(false)

  // Let go anywhere, not only over the cards. The window also covers the ways a
  // press ends without a release: a cancelled touch, or the app losing focus.
  useEffect(() => {
    if (!held) return
    const letGo = () => setHeld(null)
    const pointer = (e: PointerEvent) => {
      if (held !== 'key' && e.pointerId === held.pointerId) letGo()
    }
    const key = () => {
      if (held === 'key') letGo()
    }
    window.addEventListener('pointerup', pointer)
    window.addEventListener('pointercancel', pointer)
    window.addEventListener('keyup', key)
    window.addEventListener('blur', letGo)
    document.addEventListener('visibilitychange', letGo)
    return () => {
      window.removeEventListener('pointerup', pointer)
      window.removeEventListener('pointercancel', pointer)
      window.removeEventListener('keyup', key)
      window.removeEventListener('blur', letGo)
      document.removeEventListener('visibilitychange', letGo)
    }
  }, [held])

  if (!on) return null
  // The hand is over and you were in it: the cards turn over. Folded cards stay down.
  const over = hand?.result != null && hero?.status !== 'folded'
  const down = !open && !over && (hero?.hole.length ?? 0) > 0
  return {
    down,
    looking: down && held !== null,
    touch: held !== null && held !== 'key' && held.pointerType !== 'mouse',
    hint: down && !looked,
    hold: (by) => {
      sound.play('draw')
      setLooked(true)
      setHeld(by)
    },
  }
}
