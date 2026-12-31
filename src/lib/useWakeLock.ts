'use client'

import { useEffect } from 'react'

/**
 * Keeps the screen on while the component is mounted. A phone in the middle of
 * a table goes minutes between taps, and one that sleeps is a phone somebody
 * has to unlock every hand.
 *
 * The browser drops the lock whenever the page is hidden, so it is asked for
 * again on the way back. Where it is not supported, or refused on low battery,
 * the phone sleeps as it always did.
 */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const got = await navigator.wakeLock.request('screen')
        if (gone) void got.release()
        else lock = got
      } catch {
        // Refused. Nothing to tell anybody.
      }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [])
}
