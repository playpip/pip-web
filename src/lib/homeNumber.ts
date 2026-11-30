// Which number is big on Home: the Pip Rating or the Roll (Will, 2026-11-30).
// Tapping the number swaps them, and the choice is kept on this device.

export type HomeNumber = 'rating' | 'roll'

const KEY = 'pip.homeNumber'

export function readHomeNumber(): HomeNumber {
  try {
    return localStorage.getItem(KEY) === 'roll' ? 'roll' : 'rating'
  } catch {
    return 'rating'
  }
}

export function saveHomeNumber(value: HomeNumber): void {
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // Private mode or blocked storage: the swap still holds for this visit.
  }
}
