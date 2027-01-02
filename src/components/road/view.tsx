'use client'

// The road, or the plain list it grew out of. The list is every table (or every
// lesson, guide and drill) as cards: quicker to scan, and what somebody who
// would rather not have a road can keep. The choice is this device's.

import { useSyncExternalStore } from 'react'
import { List, Route } from 'lucide-react'
import { sound } from '@/lib/sound'

type View = 'road' | 'list'

const KEY = 'pip.road.view'
const listeners = new Set<() => void>()
/** What was chosen where storage is refused: for this visit only. */
let chosen: View | null = null

function read(): View {
  if (chosen) return chosen
  try {
    return localStorage.getItem(KEY) === 'list' ? 'list' : 'road'
  } catch {
    return 'road'
  }
}

function choose(view: View) {
  chosen = view
  try {
    localStorage.setItem(KEY, view)
  } catch {
    // Kept for the visit, above.
  }
  for (const tell of listeners) tell()
}

/**
 * Whether there is room for a road, measured in the reader's own text size. At
 * 150% and up on a phone, or on a phone on its side, the bars take the screen
 * and the road is a strip between them, so the list stands in for it
 * (docs/design.md, "Every screen holds at 200%").
 */
function fits(): boolean {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  return window.innerWidth / rem >= 18 && window.innerHeight / rem >= 30
}

function subscribe(tell: () => void) {
  listeners.add(tell)
  window.addEventListener('resize', tell)
  return () => {
    listeners.delete(tell)
    window.removeEventListener('resize', tell)
  }
}

const useFits = () => useSyncExternalStore(subscribe, fits, () => true)

/** What to show: the choice, or the list where a road would not fit. */
export function useRoadView(): View {
  const view = useSyncExternalStore(subscribe, read, (): View => 'road')
  return useFits() ? view : 'list'
}

/** The button that swaps one for the other, named for where it goes. */
export function ViewButton({ view }: { view: View }) {
  const room = useFits()
  // Nothing to swap to.
  if (!room) return null
  const Icon = view === 'road' ? List : Route
  return (
    <button
      type="button"
      aria-label={view === 'road' ? 'Show as a list' : 'Show the road'}
      onClick={() => {
        sound.play('tap')
        choose(view === 'road' ? 'list' : 'road')
      }}
      className="grid size-11 shrink-0 place-items-center rounded-2xl bg-foreground/[0.06] text-muted-foreground transition hover:text-foreground active:scale-95"
    >
      <Icon className="size-5" />
    </button>
  )
}
