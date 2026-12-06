'use client'

import { sound } from '@/lib/sound'
import { useServiceWorkerUpdate } from '@/lib/useServiceWorker'

/**
 * A quiet nudge, top-centre, when a new version has been deployed and has
 * waited a minute to take over (lib/useServiceWorker). Tapping Reload applies
 * it (the page refreshes onto the new assets). Non-blocking — the user can keep
 * playing and reload later. At the top because the bottom of a table is the
 * action row, and this used to sit on Call.
 */
export function UpdatePrompt() {
  const { updateReady, applyUpdate } = useServiceWorkerUpdate()
  if (!updateReady) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-foreground px-4 py-2.5 text-background shadow-lg">
        <span className="text-sm font-medium">A new version of Pip is ready.</span>
        <button
          onClick={() => {
            sound.play('tap')
            applyUpdate()
          }}
          className="rounded-full bg-background/15 px-3 py-1 text-sm font-semibold transition hover:bg-background/25"
        >
          Reload
        </button>
      </div>
    </div>
  )
}
