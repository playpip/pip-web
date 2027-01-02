// What the Chip Shop says outside the shop (docs/shop.md → "Surfacing").
//
// Two things, both about one item at a time:
//
// - **Saving for.** The player pins one item they cannot afford yet
//   (`profile.savingFor`). Home shows it with how far there is to go, and says
//   so when the Roll covers it.
// - **Now in reach.** With nothing pinned, the dearest item the Roll has come
//   to cover since the player last opened the shop. One item, said once: a
//   visit to the shop marks everything up to that Roll as seen.
//
// Pure, so the rules are tested rather than read off the screen.

import { SHOP_ITEMS, shopStatus, type ShopContext, type ShopItem } from '@/config/shop'
import { themeById, themeItem } from '@/config/themes'

export interface Saving {
  item: ShopItem
  /** Chips still needed; 0 when the Roll covers it. */
  toGo: number
  /** 0–1, how much of the price the Roll covers. */
  progress: number
}

/**
 * The pinned item and how far off it is, or null when nothing is pinned or the
 * pin no longer makes sense: bought, earned, or behind a lock chips cannot open.
 */
export function saving(savingFor: string | null, ctx: ShopContext): Saving | null {
  if (!savingFor) return null
  const theme = themeById(savingFor)
  const item = theme
    ? themeItem(theme, ctx.owned)
    : SHOP_ITEMS.find((entry) => entry.id === savingFor)
  if (!item) return null
  const status = shopStatus(item, ctx)
  if (status !== 'short' && status !== 'buy') return null
  const toGo = Math.max(0, item.price - ctx.roll)
  return { item, toGo, progress: item.price > 0 ? Math.min(1, ctx.roll / item.price) : 1 }
}

/** Whether this item can be pinned: priced, and only chips stand in the way. */
export function canSaveFor(item: ShopItem, ctx: ShopContext): boolean {
  return shopStatus(item, ctx) === 'short'
}

/**
 * The dearest item the Roll covers now that it did not at `seenRoll`, the Roll
 * the player last saw the shop with. Null when nothing has come into reach.
 */
export function inReach(ctx: ShopContext, seenRoll: number): ShopItem | null {
  let best: ShopItem | null = null
  for (const item of SHOP_ITEMS) {
    if (item.price <= seenRoll) continue
    if (shopStatus(item, ctx) !== 'buy') continue
    if (!best || item.price > best.price) best = item
  }
  return best
}

// --- the Roll the shop was last seen with ---------------------------------------
// Kept on this device, not the account: it is about what this screen has
// already told you.

const KEY = 'pip.shopSeenRoll'

export function readShopSeenRoll(): number {
  try {
    const value = Number(localStorage.getItem(KEY))
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

/** Opening the shop: everything this Roll covers has now been seen. */
export function markShopSeen(roll: number): void {
  try {
    if (roll > readShopSeenRoll()) localStorage.setItem(KEY, String(roll))
  } catch {
    // Private mode or blocked storage: the line simply shows again.
  }
}
