// Putting a cosmetic on, in the one place that knows which setting each kind
// is. The shop, the Style dialog and the daily reward all equip through here,
// and a theme is its pieces put on one after another.

import { soundPackById } from '@/config/cosmetics'
import type { ShopItemKind } from '@/config/shop'
import { themeById, themePieces } from '@/config/themes'
import { sound } from '@/lib/sound'
import { useProfile } from '@/store/profile'

type Profile = ReturnType<typeof useProfile.getState>

/** Wear `id`. Null takes a kind off, where it has a "nothing" to go back to. */
export function wear(kind: ShopItemKind, id: string | null): void {
  const profile = useProfile.getState()
  switch (kind) {
    case 'theme': {
      const theme = themeById(id)
      if (theme) for (const piece of themePieces(theme)) wear(piece.kind, piece.id)
      return
    }
    case 'face':
      profile.setDeckFace(id ?? 'classic')
      return
    case 'finish':
      profile.setTableFinish(id)
      return
    case 'ring':
      profile.setAvatarRing(id)
      return
    case 'flair':
      profile.setFlair(id)
      return
    case 'back':
      if (id) profile.setCardBack(id)
      return
    case 'button':
      if (id) profile.setDealerButton(id)
      return
    case 'sound':
      if (id) {
        // Engine first, so the confirming blip is already the new pack.
        sound.setPack(soundPackById(id))
        profile.setSoundPack(id)
      }
      return
    // Kept on a shelf, or chosen on the profile: not worn.
    case 'souvenir':
    case 'backdrop':
  }
}

/** Is this on? A theme is on when every piece of it is. */
export function isWorn(profile: Profile, kind: ShopItemKind, id: string): boolean {
  switch (kind) {
    case 'theme': {
      const theme = themeById(id)
      return theme !== undefined && themePieces(theme).every((p) => isWorn(profile, p.kind, p.id))
    }
    case 'face':
      return profile.deckFace === id
    case 'finish':
      return profile.tableFinish === id
    case 'ring':
      return profile.avatarRing === id
    case 'flair':
      return profile.flair === id
    case 'back':
      return profile.cardBack === id
    case 'button':
      return profile.dealerButton === id
    case 'sound':
      return profile.soundPack === id
    default:
      return false
  }
}
