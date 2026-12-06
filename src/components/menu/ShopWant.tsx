'use client'

// The Chip Shop on Home (lib/shopWant): the one item you are saving for, with
// how far there is to go, or the dearest thing your chips have come to cover
// since you last opened the shop. One card, one item, and nothing at all when
// neither is true.

import { useMemo } from 'react'
import { Bookmark, ChevronRight } from 'lucide-react'
import { CardBack } from '@/components/CardBack'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { cardBackById } from '@/config/cardBacks'
import { characterById } from '@/config/cast'
import { SHOP_KIND_LABELS, type ShopContext } from '@/config/shop'
import { inReach, readShopSeenRoll, saving } from '@/lib/shopWant'
import { useHydrated } from '@/lib/useHydrated'
import { ownedNow } from '@/lib/loans'
import { dailyDateKey } from '@/lib/daily'
import { useMoney } from '@/lib/useMoney'
import { sound } from '@/lib/sound'
import { useEntitlement } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { ShopItemArt } from './ShopDialog'

export function ShopWant({ onOpen }: { onOpen: (itemId: string) => void }) {
  const hydrated = useHydrated()
  const money = useMoney()
  const member = useEntitlement()
  const roll = useProfile((s) => s.roll)
  const owned = useProfile((s) => s.owned)
  const loans = useProfile((s) => s.loans)
  const venueRecords = useProfile((s) => s.venueRecords)
  const savingFor = useProfile((s) => s.savingFor)
  const ctx: ShopContext = useMemo(
    () => ({
      owned: new Set(ownedNow(owned, loans, dailyDateKey())),
      member,
      wonVenues: new Set(Object.keys(venueRecords).filter((id) => venueRecords[id].won > 0)),
      roll,
    }),
    [owned, loans, venueRecords, roll, member],
  )
  if (!hydrated) return null

  const want = saving(savingFor, ctx)
  const reach = want ? null : inReach(ctx, readShopSeenRoll())
  const item = want?.item ?? reach
  if (!item) return null

  const open = () => {
    sound.play('tap')
    onOpen(item.id)
  }
  const shell =
    'mt-3 flex w-full max-w-md items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3 text-left transition hover:border-foreground/20 hover:bg-foreground/[0.06] active:scale-[0.99]'
  const art = (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-foreground/[0.05]">
      {item.kind === 'back' ? (
        // A card is taller than this box: drawn at its smallest size, whole,
        // rather than the shop's size scaled down and cut off top and bottom.
        <CardBack design={cardBackById(item.id)} size="xs" />
      ) : (
        <span className="scale-[0.8]">
          <ShopItemArt item={item} />
        </span>
      )}
    </span>
  )

  if (want) {
    const ready = want.toGo === 0
    return (
      <button type="button" onClick={open} className={shell}>
        {art}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
            <Bookmark className="size-3 fill-primary text-primary" />
            {ready ? 'You can buy it now' : 'Saving for'}
          </span>
          <span className="mt-0.5 block truncate font-medium">{item.name}</span>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.max(2, want.progress * 100)}%` }}
            />
          </span>
          <span className="mt-1 block text-xs tabular-nums text-muted-foreground">
            {ready
              ? `${money(item.price)} chips`
              : `${money(roll)} of ${money(item.price)} · ${money(want.toGo)} to go`}
          </span>
        </span>
        {ready ? (
          <span className="shrink-0 rounded-full bg-primary px-3.5 py-1.5 text-sm font-semibold text-primary-foreground">
            Buy
          </span>
        ) : (
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        )}
      </button>
    )
  }

  const pearl = characterById('pearl')
  return (
    <button type="button" onClick={open} className={shell}>
      {art}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
          {pearl && <PlayerAvatar spec={pearl.avatar} size={16} />}
          Pearl’s counter
        </span>
        <span className="mt-0.5 block truncate font-medium">You can afford {item.name}</span>
        <span className="block text-xs tabular-nums text-muted-foreground">
          {SHOP_KIND_LABELS[item.kind]} · {money(item.price)} chips
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  )
}
