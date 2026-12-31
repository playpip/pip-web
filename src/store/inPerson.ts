'use client'

// The game in person this phone is running (lib/inPerson/game): the live hand,
// the steps to undo, and the last set-up, so the same people next week is one
// tap.
//
// Kept on this device under its own key rather than on the profile. It is a
// table, not a player: it is other people's names, it has nothing to do with
// the Roll, and it must not follow an account to another device.

import { create } from 'zustand'
import type { LiveGame, LiveSetup } from '@/lib/inPerson/game'

const KEY = 'pip.inPerson'
/** Bumped when the shape changes; an older save is dropped, not migrated. */
const VERSION = 1
/** About two hands of taps. Each step is a whole hand, so it is not free. */
const UNDO_STEPS = 40

interface Saved {
  /** The last game's set-up. */
  setup: LiveSetup | null
  game: LiveGame | null
  /** Earlier states of the game, oldest first. */
  past: LiveGame[]
  /** Turn the middle of the screen to face whoever it is talking to. */
  facing: boolean
}

interface InPersonStore extends Saved {
  start: (game: LiveGame) => void
  /** Move the game on, keeping where it was for undo. */
  play: (move: (game: LiveGame) => LiveGame) => void
  undo: () => void
  end: () => void
  setFacing: (facing: boolean) => void
}

const EMPTY: Saved = { setup: null, game: null, past: [], facing: true }

function read(): Saved {
  if (typeof window === 'undefined') return EMPTY
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved?.version !== VERSION) return EMPTY
    const { setup, game, past, facing } = saved
    return { setup, game, past, facing }
  } catch {
    return EMPTY
  }
}

export const useInPerson = create<InPersonStore>((set, get) => {
  const save = (next: Partial<Saved>) => {
    set(next)
    const { setup, game, past, facing } = get()
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: VERSION, setup, game, past, facing }))
    } catch {
      // Private mode or full: the game carries on, it just will not survive a reload.
    }
  }
  return {
    ...read(),
    start: (game) => save({ game, setup: game.setup, past: [] }),
    play: (move) => {
      const { game, past } = get()
      if (!game) return
      save({ game: move(game), past: [...past, game].slice(-UNDO_STEPS) })
    },
    undo: () => {
      const { past } = get()
      if (past.length > 0) save({ game: past[past.length - 1], past: past.slice(0, -1) })
    },
    end: () => save({ game: null, past: [] }),
    setFacing: (facing) => save({ facing }),
  }
})
