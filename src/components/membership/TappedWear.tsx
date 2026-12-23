'use client'

// Things to wear: a wall of faces for the avatar, and for the members' shelf
// the item that was tapped, drawn by the shop itself, or a handful of them.

import { Stage } from '@/components/membership/Stage'
import { ShopItemArt } from '@/components/menu/ShopDialog'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayingCard } from '@/components/PlayingCard'
import { CAST } from '@/config/cast'
import { SHOP_ITEMS, tappedShopItem } from '@/config/shop'
import { cardFromString } from '@/lib/poker/cards'

const FACES = CAST.slice(0, 15)
const MEMBERS = SHOP_ITEMS.filter((item) => item.membersOnly)
/** The first two of each kind, so the shelf is not all card backs. */
const SHELF = MEMBERS.filter(
  (item) => MEMBERS.filter((other) => other.kind === item.kind).indexOf(item) < 2,
).slice(0, 12)
const DECK = ['As', 'Kh', 'Qc', 'Jd'].map(cardFromString)

export function TappedAvatar() {
  return (
    <Stage className="grid grid-cols-5 place-items-center gap-3 p-4">
      {FACES.map((face) => (
        <PlayerAvatar key={face.id} spec={face.avatar} size={54} />
      ))}
    </Stage>
  )
}

export function TappedShelf({ search }: { search: string }) {
  const item = tappedShopItem(search)
  if (item?.kind === 'face')
    return (
      <Stage className="flex h-56 items-center justify-center gap-2">
        {DECK.map((card) => (
          <PlayingCard key={card.rank + card.suit} card={card} face={item.id} />
        ))}
      </Stage>
    )
  if (item)
    return (
      <Stage className="grid h-56 place-items-center">
        <div className="scale-[2]">
          <ShopItemArt item={item} />
        </div>
      </Stage>
    )
  return (
    <Stage className="grid grid-cols-4 place-items-center gap-x-2 gap-y-5 px-3 py-6">
      {SHELF.map((shelfItem) => (
        <ShopItemArt key={shelfItem.id} item={shelfItem} />
      ))}
    </Stage>
  )
}
