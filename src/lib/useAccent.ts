import { accentFromSwatch } from '@/lib/avatar'
import { useProfile } from '@/store/profile'

/** The player's own colour, from their avatar's background; pip's before they have one. */
export function useAccent(): string {
  const swatch = useProfile((s) => s.avatar?.backgroundColor)
  return swatch ? accentFromSwatch(swatch) : 'var(--color-pip)'
}
