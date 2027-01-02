'use client'

// The Chip Shop — Pearl's counter. Spend the Roll on style: card backs, the
// deck, table finishes, rings, dealer buttons, the sound the table makes,
// souvenirs of venues you've conquered. Style and story, never edge
// (docs/shop.md) — nothing here touches gameplay. No sale banners, no NEW dots:
// the shop is here when you go looking.
//
// **A roomy picker, like the avatar Customise** (Will, 2026-10-25: the old shop
// was one long list in a narrow dialog). The selected item is shown big, in
// use — a card back dealt on the felt, a ring on your own face, a finish as the
// cloth — and the shelves are tabs over a wrapping grid. On a desktop the
// preview sits beside the grid. A phone is a menu of shelves, then a shelf with
// the whole screen, then a sheet with the preview and the button (2027-01-02).
//
// Free stock and the members' shelf were rulings of 2026-09-21 (docs/shop.md
// rule 3, rewritten): a free item shows "Use", never a Buy reading 0, and the
// members' shelf is its own tab. Nothing in this room has ever been payable in
// cash.

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Bookmark, Check, Flame, Lock, Play, XIcon } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  PickerBack,
  PickerCard,
  PickerMenu,
  PillTabs,
  ROOMY_DIALOG,
  usePhonePicker,
} from '@/components/ui/picker'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayingCard } from '@/components/PlayingCard'
import { CardBack } from '@/components/CardBack'
import { CountUp } from '@/components/CountUp'
import { AwardChip } from '@/components/AwardChip'
import { accentFromSwatch, type AvatarSpec } from '@/lib/avatar'
import { useProfile } from '@/store/profile'
import { useEntitlement } from '@/store/entitlement'
import { characterById } from '@/config/cast'
import { SHOP_BACKS, cardBackById, type CardBackDesign } from '@/config/cardBacks'
import { avatarRingById, dealerButtonById, soundPackById, type SoundPack } from '@/config/cosmetics'
import { venueById } from '@/config/venues'
import { backdropByOwnedId } from '@/config/backdrops'
import { Flair } from '@/components/Flair'
import { clothStyle } from '@/components/table/surface'
import { LookStage, themeLook, wornLook } from '@/components/settings/LookStage'
import { THEMES, piecesPrice, themeById, themeItem, themePieces } from '@/config/themes'
import {
  DECK_FACES,
  SHOP_ITEMS,
  SHOP_KIND_LABELS,
  SOUVENIRS,
  TABLE_FINISHES,
  membershipForShopItem,
  shopStatus,
  souvenirAward,
  tableFinishById,
  type ShopItem,
  type ShopStatus,
} from '@/config/shop'
import type { Card } from '@/lib/poker/cards'
import { useMoney } from '@/lib/useMoney'
import { track } from '@/lib/analytics'
import { markShopSeen } from '@/lib/shopWant'
import { loanDaysLeft, ownedNow } from '@/lib/loans'
import { dailyDateKey } from '@/lib/daily'
import { sound, type Cue } from '@/lib/sound'
import { isWorn, wear } from '@/lib/wear'
import { cn } from '@/lib/utils'

// --- the shelves ----------------------------------------------------------------

type ShelfId = ShopItem['kind'] | 'members' | 'streak'

/** Earned by the daily reward, never sold: they live on their own tab. */
const earned = (item: ShopItem) => item.streakDay !== undefined

/** The rows of one kind that belong on the open shelf. */
const openShelf = (kind: ShopItem['kind']) =>
  SHOP_ITEMS.filter(
    // A gift is never stock: it was handed out, and is worn from Style.
    (item) => item.kind === kind && !item.membersOnly && !earned(item) && item.gift === undefined,
  )

const SHELVES: readonly { id: ShelfId; label: string; items: readonly ShopItem[] }[] = [
  // Priced for this player when the shop is drawn: see `themes` in `Shop`.
  { id: 'theme', label: 'Themes', items: [] },
  {
    id: 'back',
    label: 'Card backs',
    items: SHOP_BACKS.map((d) => SHOP_ITEMS.find((i) => i.id === d.id)!),
  },
  { id: 'face', label: 'Deck', items: DECK_FACES.filter((f) => !f.membersOnly) },
  {
    id: 'finish',
    label: 'Table',
    items: TABLE_FINISHES.filter((f) => !f.membersOnly && !earned(f)),
  },
  { id: 'ring', label: 'Rings', items: openShelf('ring') },
  { id: 'button', label: 'Buttons', items: openShelf('button') },
  { id: 'sound', label: 'Sound', items: openShelf('sound') },
  { id: 'flair', label: 'Flairs', items: openShelf('flair') },
  { id: 'backdrop', label: 'Backgrounds', items: openShelf('backdrop') },
  { id: 'souvenir', label: 'Souvenirs', items: SOUVENIRS.filter((s) => !earned(s)) },
  { id: 'members', label: 'Members', items: SHOP_ITEMS.filter((item) => item.membersOnly) },
  {
    id: 'streak',
    label: 'Streak',
    items: SHOP_ITEMS.filter(earned).sort((a, b) => (a.streakDay ?? 0) - (b.streakDay ?? 0)),
  },
]

/** The cards every deck preview deals: all four suits, so the four-colour deck shows. */
const PREVIEW_HAND: readonly Card[] = [
  { rank: 'A', suit: 'h' },
  { rank: 'K', suit: 's' },
  { rank: 'Q', suit: 'd' },
  { rank: 'J', suit: 'c' },
]

/** A phrase of cues for hearing a sound pack: a deal, a bet, a win. */
const SOUND_PHRASE: readonly { cue: Cue; at: number }[] = [
  { cue: 'deal', at: 0 },
  { cue: 'deal', at: 140 },
  { cue: 'check', at: 420 },
  { cue: 'bet', at: 720 },
  { cue: 'win', at: 1100 },
]

const SPRING = { type: 'spring', stiffness: 380, damping: 28 } as const

// --- the dialog ---------------------------------------------------------------

export function ShopDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Open on this item's shelf with it selected (the Home card). */
  item?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* `data-page`: on a phone the shop is the whole screen, not a box with a
          margin round it (globals.css). */}
      <DialogContent
        data-page
        className={cn(ROOMY_DIALOG, 'gap-0 overflow-hidden p-0')}
        showCloseButton={false}
      >
        {/* Mounted only while open, so each visit starts on the themes. */}
        {open && <Shop initial={item} />}
      </DialogContent>
    </Dialog>
  )
}

function Shop({ initial }: { initial?: string }) {
  const money = useMoney()
  const profile = useProfile()
  const member = useEntitlement()
  const isEquipped = (item: ShopItem) => isWorn(profile, item.kind, item.id)
  const pearl = characterById('pearl')

  // One dry line per visit.
  const [line] = useState(() => {
    const lines = pearl?.lines.seat ?? []
    return lines.length > 0 ? lines[Math.floor(Math.random() * lines.length)] : null
  })

  const ctx = useMemo(
    () => ({
      // What is on loan counts as owned while the loan runs (lib/loans).
      owned: new Set(ownedNow(profile.owned, profile.loans, dailyDateKey())),
      member,
      wonVenues: new Set(
        Object.keys(profile.venueRecords).filter((id) => profile.venueRecords[id].won > 0),
      ),
      roll: profile.roll,
    }),
    [profile.owned, profile.loans, profile.venueRecords, profile.roll, member],
  )

  // A visit: counted, and everything this Roll covers has now been seen
  // (lib/shopWant), so Home stops saying what came into reach.
  useEffect(() => {
    track('shop-open')
    markShopSeen(useProfile.getState().roll)
  }, [])

  // Opened on an item (the Home card): its shelf, with it selected.
  const from = themeById(initial)
    ? SHELVES[0]
    : SHELVES.find((s) => s.items.some((i) => i.id === initial))
  const [shelfId, setShelfId] = useState<ShelfId>(from?.id ?? 'theme')
  const shelf = SHELVES.find((s) => s.id === shelfId) ?? SHELVES[0]
  // A theme costs what is missing from it, so its price is this player's own:
  // what they bought, and never a taster on loan.
  const themes = useMemo(() => {
    const bought = new Set(profile.owned)
    return THEMES.map((theme) => themeItem(theme, bought))
  }, [profile.owned])
  const items = shelf.id === 'theme' ? themes : shelf.items

  // What each shelf has selected, remembered while the shop is open. A shelf
  // you have not touched opens on the thing you are wearing from it.
  const [picked, setPicked] = useState<Partial<Record<ShelfId, string>>>(
    from && initial ? { [from.id]: initial } : {},
  )
  const item = items.find((i) => i.id === picked[shelfId]) ?? items.find(isEquipped) ?? items[0]
  const status = shopStatus(item, ctx)

  // A phone goes menu, shelf, item. Opened on an item, it starts at the item.
  const phone = usePhonePicker()
  const [browsing, setBrowsing] = useState(from !== undefined)
  const [sheetOpen, setSheetOpen] = useState(from !== undefined)

  const select = (next: ShopItem) => {
    if (next.kind === 'sound') playPhrase(soundPackById(next.id), profile.soundPack)
    else sound.play('tap')
    setPicked((p) => ({ ...p, [shelfId]: next.id }))
    setSheetOpen(true)
  }

  const pearlSwatch = pearl ? `#${pearl.avatar.backgroundColor}` : '#f4e7b6'
  const accent = pearl ? accentFromSwatch(pearl.avatar.backgroundColor) : '#c9a94e'

  const preview =
    item.kind === 'theme' ? (
      <LookStage look={themeLook(wornLook(profile), item.id)} />
    ) : (
      <Stage item={item} accent={accent} />
    )

  const info = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={item.id}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.1 }}
      >
        {/* A phone's sheet has the name for its title. */}
        {!phone && <p className="truncate text-lg font-semibold leading-tight">{item.name}</p>}
        <p
          className={cn(
            'mt-0.5 line-clamp-3 text-sm text-muted-foreground',
            // Held at three lines so the button never jumps; a theme lists its pieces there.
            item.kind !== 'theme' && 'md:min-h-[3lh]',
          )}
        >
          {item.blurb}
        </p>
        <ThemeContents id={item.id} owned={ctx.owned} />
      </motion.div>
    </AnimatePresence>
  )

  const grid = (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]">
      {items.map((entry) => (
        <Tile
          key={entry.id}
          item={entry}
          status={shopStatus(entry, ctx)}
          equipped={isEquipped(entry)}
          saving={profile.savingFor === entry.id}
          selected={entry.id === item.id}
          onSelect={() => select(entry)}
        />
      ))}
    </div>
  )

  // Keyed on the item so a half-made purchase never carries over.
  const action = <Action key={item.id} item={item} status={status} equipped={isEquipped(item)} />

  return (
    <MotionConfig reducedMotion="user">
      {/* --- header ------------------------------------------------------- */}
      {/* Large text or a small phone drops the word, then Pearl, to keep the title. */}
      <div className="@container shrink-0">
        <header
          className="relative flex shrink-0 items-center gap-3 px-4 py-3 pr-12"
          style={{
            backgroundImage: `linear-gradient(135deg, color-mix(in oklab, ${accent} 26%, transparent), color-mix(in oklab, ${pearlSwatch} 10%, transparent) 60%, transparent)`,
          }}
        >
          {phone && browsing ? (
            <PickerBack label="Back to the shop" onClick={() => setBrowsing(false)} />
          ) : (
            pearl && (
              <PlayerAvatar
                spec={pearl.avatar}
                size={44}
                className="size-10 shrink-0 @max-[16rem]:hidden"
              />
            )
          )}
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base">
              {phone && browsing ? shelf.label : 'The Chip Shop'}
            </DialogTitle>
            <DialogDescription className="truncate text-xs">
              {phone && browsing ? 'The Chip Shop' : (line ?? 'Style, never edge.')}
            </DialogDescription>
          </div>
          <p className="shrink-0 rounded-full bg-foreground/[0.07] px-3 py-1 text-sm font-semibold tabular-nums">
            <CountUp value={profile.roll} format={(n) => money(Math.round(n))} />
            <span className="ml-1 text-xs font-medium text-muted-foreground @max-[22rem]:hidden">
              chips
            </span>
          </p>
          <DialogClose
            aria-label="Close"
            className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-foreground/[0.07] text-muted-foreground transition hover:bg-foreground/[0.14] hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:outline-none"
          >
            <XIcon className="size-4" />
          </DialogClose>
        </header>
      </div>

      {/* --- body ----------------------------------------------------------
          The preview, name and action make a column on the left and the tabs
          and grid fill the right. */}
      {phone ? (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {browsing ? (
              grid
            ) : (
              <PickerMenu>
                {SHELVES.map((s) => (
                  <PickerCard
                    key={s.id}
                    label={s.label}
                    note={shelfNote(s.id, profile)}
                    span={s.id === 'theme' ? 3 : 1}
                    onClick={() => {
                      setShelfId(s.id)
                      setBrowsing(true)
                    }}
                  >
                    <ShelfArt id={s.id} />
                  </PickerCard>
                ))}
              </PickerMenu>
            )}
          </div>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetContent title={item.name} onClose={() => setSheetOpen(false)}>
              {preview}
              <div className="mt-3 mb-4">{info}</div>
              {action}
            </SheetContent>
          </Sheet>
        </>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[20rem_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-x-6 gap-y-3 p-4 pt-3 [grid-template-areas:'stage_tabs'_'stage_grid'_'info_grid'_'action_grid']">
          <div className="[grid-area:stage]">{preview}</div>

          <div className="min-w-0 [grid-area:info]">{info}</div>

          <PillTabs
            className="[grid-area:tabs]"
            tabs={SHELVES}
            value={shelfId}
            onChange={setShelfId}
          />

          <div className="-mx-1.5 min-h-0 overflow-y-auto p-1.5 [grid-area:grid]">{grid}</div>

          <div className="[grid-area:action]">{action}</div>
        </div>
      )}
    </MotionConfig>
  )
}

/** What a shelf's card says under its name: what you have on from it, or what it is. */
function shelfNote(id: ShelfId, profile: ReturnType<typeof useProfile.getState>): string {
  const named = (itemId: string | null, none: string) =>
    SHOP_ITEMS.find((item) => item.id === itemId)?.name.replace(' Deck', '') ?? none
  switch (id) {
    case 'theme':
      return 'A whole look for one price'
    case 'back':
      return cardBackById(profile.cardBack).name
    case 'face':
      return named(profile.deckFace, 'Classic')
    case 'finish':
      return named(profile.tableFinish, 'Plain')
    case 'ring':
      return named(profile.avatarRing, 'None')
    case 'flair':
      return named(profile.flair, 'None')
    case 'button':
      return named(profile.dealerButton, 'The House')
    case 'sound':
      return named(profile.soundPack, 'The House')
    case 'backdrop':
      return 'For your profile'
    case 'souvenir':
      return 'From your wins'
    case 'members':
      return 'With membership'
    case 'streak':
      return 'Earned daily'
  }
}

/** A shelf's picture: what you have on from it, or something off it. */
function ShelfArt({ id }: { id: ShelfId }) {
  const profile = useProfile()
  const show = (itemId: string) => {
    const item = SHOP_ITEMS.find((entry) => entry.id === itemId)
    return item ? <ShopItemArt item={item} /> : null
  }
  switch (id) {
    case 'theme':
      return ['theme-seaside', 'theme-oldmoney', 'theme-nightshift'].map((theme) => (
        <ThemeArt key={theme} id={theme} />
      ))
    case 'back':
      return <CardBack design={cardBackById(profile.cardBack)} size="sm" />
    case 'face':
      return <FaceFan face={profile.deckFace} />
    case 'finish':
      return <FinishDisc id={profile.tableFinish} />
    case 'ring':
      return show(profile.avatarRing ?? 'ring-brass')
    case 'flair':
      return show(profile.flair ?? 'flair-crown')
    case 'button':
      return show(profile.dealerButton)
    case 'sound':
      return show(profile.soundPack)
    case 'backdrop':
      return show('backdrop-cabin')
    case 'souvenir':
      return show(SOUVENIRS[0].id)
    case 'members':
      return show('back-eclipse')
    case 'streak':
      return show('ring-ember')
  }
}

/** Plays the phrase in `pack`, then puts the player's own pack back. */
export function playPhrase(pack: SoundPack, equipped: string) {
  for (const { cue, at } of SOUND_PHRASE) {
    setTimeout(() => {
      sound.setPack(pack)
      sound.play(cue)
      sound.setPack(soundPackById(useProfile.getState().soundPack ?? equipped))
    }, at)
  }
}

// --- the grid -----------------------------------------------------------------

function Tile({
  item,
  status,
  equipped,
  saving,
  selected,
  onSelect,
}: {
  item: ShopItem
  status: ShopStatus
  equipped: boolean
  /** The one item being saved for: it wears a bookmark. */
  saving: boolean
  selected: boolean
  onSelect: () => void
}) {
  const locked = status === 'members' || status === 'win' || status === 'streak'
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={item.name}
      whileTap={{ scale: 0.95 }}
      transition={SPRING}
      className={cn(
        'relative flex flex-col items-center gap-2 rounded-2xl bg-foreground/[0.04] px-2 pt-3 pb-2.5 ring-offset-2 ring-offset-popover transition-[background-color,box-shadow]',
        selected ? 'bg-foreground/[0.08] ring-2 ring-foreground/80' : 'hover:bg-foreground/[0.07]',
      )}
    >
      {saving && status === 'short' && (
        <Bookmark
          aria-label="Saving for this"
          className="absolute top-1.5 right-1.5 size-3.5 fill-primary text-primary"
        />
      )}
      <span className={cn('flex h-16 items-center justify-center', locked && 'opacity-60')}>
        <ShopItemArt item={item} />
      </span>
      <span className="w-full truncate text-center text-xs font-medium">{item.name}</span>
      <TileStatus item={item} status={status} equipped={equipped} />
    </motion.button>
  )
}

function TileStatus({
  item,
  status,
  equipped,
}: {
  item: ShopItem
  status: ShopStatus
  equipped: boolean
}) {
  const money = useMoney()
  const loans = useProfile((s) => s.loans)
  const owned = useProfile((s) => s.owned)
  const base = 'flex h-4 items-center gap-1 text-2xs tabular-nums'
  if (status === 'usable') {
    if (equipped) {
      return (
        <span className={cn(base, 'font-semibold text-primary')}>
          <Check className="size-3" strokeWidth={3} /> In use
        </span>
      )
    }
    // A taster, to somebody who does not have it some other way.
    const left = loanDaysLeft(loans, item.id, dailyDateKey())
    const label =
      left > 0 && !owned.includes(item.id)
        ? left === 1
          ? 'Last day'
          : `${left} days left`
        : item.kind === 'souvenir'
          ? 'On your shelf'
          : item.kind === 'backdrop' || item.kind === 'theme'
            ? 'Yours'
            : item.price > 0
              ? 'Owned'
              : item.membersOnly
                ? 'Included'
                : 'Free'
    return <span className={cn(base, 'text-muted-foreground')}>{label}</span>
  }
  if (status === 'streak') {
    return (
      <span className={cn(base, 'text-streak')}>
        <Flame className="size-2.5 shrink-0" />
        Day {item.streakDay}
      </span>
    )
  }
  if (status === 'members' || status === 'win') {
    return (
      <span className={cn(base, 'max-w-full text-muted-foreground')}>
        <Lock className="size-2.5 shrink-0" />
        <span className="truncate">
          {status === 'members'
            ? 'Members'
            : `Win ${venueById(item.requiresVenueWin ?? '')?.name ?? ''}`}
        </span>
      </span>
    )
  }
  return (
    <span
      className={cn(
        base,
        'font-semibold',
        status === 'buy' ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      {money(item.price)}
    </span>
  )
}

/** A finish as a small table: its cloth in its own rail. */
export function FinishDisc({ id }: { id: string | null }) {
  const finish = tableFinishById(id)
  return (
    <span
      className={cn('block h-11 w-16 rounded-[50%] p-[3px]', !finish?.rail && 'bg-table-rail')}
      style={{ background: finish?.rail }}
    >
      <span
        className="block size-full rounded-[50%] shadow-inner shadow-black/40"
        style={{ background: clothStyle(finish).background }}
      />
    </span>
  )
}

/** A theme in little: its back and its deck on its own table. */
export function ThemeArt({ id }: { id: string }) {
  const pieces = themePieces(themeById(id) ?? THEMES[0])
  const of = (kind: ShopItem['kind']) => pieces.find((piece) => piece.kind === kind)?.id
  return (
    <span className="relative flex h-14 w-20 items-center justify-center rounded-[50%] bg-table-rail p-[3px]">
      <span
        className="absolute inset-[3px] rounded-[50%]"
        style={{ background: clothStyle(tableFinishById(of('finish') ?? null)).background }}
      />
      <span className="relative -rotate-6">
        <CardBack design={cardBackById(of('back') ?? '')} size="xs" />
      </span>
      <span className="relative -ml-2 rotate-6">
        <PlayingCard card={FAN_CARDS[0]} face={of('face')} size="xs" />
      </span>
    </span>
  )
}

/** What is in a theme, piece by piece, and that it is a quarter off. */
function ThemeContents({ id, owned }: { id: string; owned: ReadonlySet<string> }) {
  const money = useMoney()
  const theme = themeById(id)
  if (!theme) return null
  const apart = piecesPrice(theme, owned)
  return (
    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
      {themePieces(theme).map((piece, i) => (
        <span key={piece.id}>
          {i > 0 && ', '}
          <span className="text-foreground/85">{piece.name.replace(' Deck', '')}</span>{' '}
          {SHOP_KIND_LABELS[piece.kind].toLowerCase()}
          {owned.has(piece.id) && ' (yours)'}
        </span>
      ))}
      .{apart > 0 && <span className="tabular-nums"> {money(apart)} bought apart.</span>}
    </p>
  )
}

/** The small picture on a tile — also Home's picture of the item being saved for. */
export function ShopItemArt({ item }: { item: ShopItem }) {
  const avatar = useProfile((s) => s.avatar)
  switch (item.kind) {
    case 'theme':
      return <ThemeArt id={item.id} />
    case 'back':
      return <CardBack design={cardBackById(item.id)} size="sm" />
    case 'face':
      return <FaceFan face={item.id} />
    case 'finish':
      return <FinishDisc id={item.id} />
    case 'ring': {
      const ring = avatarRingById(item.id)
      return (
        <span className="block rounded-full" style={{ background: ring?.ring, padding: 3 }}>
          <PlayerAvatar spec={avatar ?? FALLBACK_AVATAR} size={96} className="size-12" />
        </span>
      )
    }
    case 'button':
      return <DealerDisc id={item.id} className="size-10 text-sm" />
    case 'sound':
      return <SoundBars pack={soundPackById(item.id)} className="h-9 gap-1" bar="w-1.5" />
    case 'souvenir':
      return <AwardChip award={souvenirAward(item)} earned size={48} />
    case 'flair':
      return <Flair id={item.id} size={40} />
    case 'backdrop':
      return (
        <img
          src={backdropByOwnedId(item.id)?.src}
          alt=""
          loading="lazy"
          className="h-14 w-[5.25rem] rounded-lg object-cover"
        />
      )
  }
}

// --- the preview ----------------------------------------------------------------

export const FALLBACK_AVATAR: AvatarSpec = { seed: 'pip', backgroundColor: 'b6e3f4' }

/**
 * The selected item, big and in use, on a stretch of table: the room's lamp,
 * the rail, and the cloth — your own finish, or the one you are looking at.
 */
function Stage({ item, accent }: { item: ShopItem; accent: string }) {
  const equippedFinish = useProfile((s) => s.tableFinish)
  const finish = tableFinishById(item.kind === 'finish' ? item.id : equippedFinish)
  return (
    <div
      className="relative isolate h-56 overflow-hidden rounded-3xl bg-background md:h-full md:min-h-72"
      style={{
        backgroundImage: `radial-gradient(70% 60% at 50% 35%, color-mix(in oklab, ${accent} 22%, transparent), transparent 75%)`,
      }}
    >
      {/* The rail and the cloth. */}
      <div
        aria-hidden
        className="absolute top-[42%] left-1/2 aspect-[2/1] w-[150%] -translate-x-1/2 rounded-[50%] p-3 md:top-[46%] md:w-[190%]"
        style={{
          background:
            finish?.rail ??
            'linear-gradient(to bottom, var(--color-table-rail-edge), var(--color-table-rail) 30%, var(--color-table-shade))',
          boxShadow:
            '0 40px 80px -30px var(--color-table-shade), inset 0 1px 0 color-mix(in oklab, var(--foreground) 12%, transparent)',
        }}
      >
        <div className="size-full rounded-[50%]" style={clothStyle(finish, accent)} />
      </div>

      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={item.id}
          className="absolute inset-x-0 top-[16%] bottom-0 flex items-center justify-center md:top-[22%]"
          initial={{ opacity: 0, scale: 0.9, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.1 } }}
          transition={SPRING}
        >
          <StageArt item={item} />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function StageArt({ item }: { item: ShopItem }) {
  const profile = useProfile()
  const avatar = profile.avatar ?? FALLBACK_AVATAR
  switch (item.kind) {
    case 'theme':
      // Drawn as a whole look instead (`LookStage`).
      return null
    case 'back':
      return <BackPair design={cardBackById(item.id)} />
    case 'face':
      return (
        <div className="flex gap-1.5">
          {PREVIEW_HAND.map((card, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: -12, rotate: -4 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ ...SPRING, delay: i * 0.05 }}
            >
              <PlayingCard card={card} face={item.id} size="sm" className="sm:hidden" />
              <PlayingCard card={card} face={item.id} size="md" className="hidden sm:flex" />
            </motion.div>
          ))}
        </div>
      )
    case 'finish':
      // Your own back on the cloth, laid the way the back preview lays it, so
      // a felt can be picked to go with it.
      return <BackPair design={cardBackById(profile.cardBack)} />
    case 'ring': {
      const ring = avatarRingById(item.id)
      return (
        <span
          className="block rounded-full shadow-2xl shadow-black/50"
          style={{ background: ring?.ring, padding: 5 }}
        >
          <PlayerAvatar spec={avatar} size={256} className="size-24 sm:size-32 md:size-40" />
        </span>
      )
    }
    case 'button':
      return (
        <div className="relative">
          <PlayerAvatar
            spec={avatar}
            size={192}
            ring={avatarRingById(profile.avatarRing)}
            className="size-20 sm:size-24 md:size-28"
          />
          <motion.span
            className="absolute -top-2 -right-4"
            initial={{ scale: 0.4, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ ...SPRING, delay: 0.05 }}
          >
            <DealerDisc
              id={item.id}
              className="size-11 text-lg shadow-lg shadow-black/40 md:size-14 md:text-xl"
            />
          </motion.span>
        </div>
      )
    case 'sound':
      return <SoundStage item={item} />
    case 'flair':
      // Your name, wearing it, the way it reads everywhere else.
      return (
        <div className="flex flex-col items-center gap-3">
          {/* A phone's stage is short: the name wearing it is the preview there. */}
          <span className="hidden sm:block">
            <Flair id={item.id} size={88} className="drop-shadow-2xl" />
          </span>
          <p className="flex max-w-[16rem] items-center gap-2 rounded-full bg-background/70 py-1.5 pr-3.5 pl-1.5 text-base font-semibold backdrop-blur">
            <PlayerAvatar spec={avatar} size={56} className="size-7" />
            <span className="truncate">{profile.name}</span>
            <Flair id={item.id} size={18} />
          </p>
        </div>
      )
    case 'backdrop':
      // The top of your profile, wearing it.
      return (
        <div className="w-[min(17rem,82%)] overflow-hidden rounded-2xl border border-white/10 bg-card shadow-2xl shadow-black/50">
          <div className="relative h-14 sm:h-28 md:h-36">
            <img
              src={backdropByOwnedId(item.id)?.src}
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/20 to-card" />
          </div>
          <div className="relative -mt-7 flex flex-col items-center pb-3 md:-mt-9 md:pb-4">
            <PlayerAvatar
              spec={avatar}
              size={128}
              ring={avatarRingById(profile.avatarRing)}
              className="size-12 ring-4 ring-card md:size-16"
            />
            <p className="mt-1 hidden max-w-[90%] truncate text-sm font-semibold sm:block">
              {profile.name}
            </p>
          </div>
        </div>
      )
    case 'souvenir':
      return (
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          className="drop-shadow-2xl"
        >
          <AwardChip
            award={souvenirAward(item)}
            earned
            size={160}
            className="size-24 sm:size-32 md:size-40"
          />
        </motion.div>
      )
  }
}

/** Two backs fanned on the felt — the card back preview, and the finish's. */
function BackPair({ design }: { design: CardBackDesign }) {
  return (
    <div className="flex md:scale-125">
      <motion.div initial={{ rotate: 0, x: 14 }} animate={{ rotate: -9, x: 0 }} transition={SPRING}>
        <CardBack design={design} size="lg" />
      </motion.div>
      <motion.div
        className="-ml-8"
        initial={{ rotate: 0, x: -14 }}
        animate={{ rotate: 9, x: 0 }}
        transition={SPRING}
      >
        <CardBack design={design} size="lg" />
      </motion.div>
    </div>
  )
}

function SoundStage({ item }: { item: ShopItem }) {
  const pack = soundPackById(item.id)
  const equipped = useProfile((s) => s.soundPack)
  const [beat, setBeat] = useState(0)
  return (
    <div className="flex flex-col items-center gap-3 pb-2 sm:gap-4 sm:pb-0">
      <SoundBars pack={pack} className="h-12 gap-1.5 sm:h-16 md:h-20" bar="w-3" beat={beat} />
      <button
        type="button"
        onClick={() => {
          playPhrase(pack, equipped)
          setBeat((b) => b + 1)
        }}
        className="flex items-center gap-1.5 rounded-full bg-foreground/90 px-4 py-1.5 text-sm font-semibold text-background shadow-lg shadow-black/30 transition active:scale-95"
      >
        <Play className="size-3.5 fill-current" /> Listen
      </button>
    </div>
  )
}

// --- the action -----------------------------------------------------------------

/**
 * The one button under the preview: Buy, Use, Take off, or why not. A buy
 * takes two taps — the first turns the button into a confirm, the second
 * spends — so a stray tap on a 120,000-chip finish costs nothing.
 */
function Action({
  item,
  status,
  equipped,
}: {
  item: ShopItem
  status: ShopStatus
  equipped: boolean
}) {
  const money = useMoney()
  const profile = useProfile()
  const [confirming, setConfirming] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const equip = (on: boolean) => wear(item.kind, on ? item.id : null)

  const base =
    'flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[0.9375rem] font-semibold transition active:scale-[0.98] disabled:active:scale-100'
  const primary = cn(base, 'bg-primary text-primary-foreground hover:bg-primary/90')
  const quiet = cn(base, 'bg-foreground/[0.07] text-foreground hover:bg-foreground/[0.12]')
  const inert = cn(base, 'bg-foreground/[0.05] text-muted-foreground')

  if (status === 'usable') {
    if (item.kind === 'souvenir') {
      return (
        <button type="button" disabled className={inert}>
          <Check className="size-4" /> On your shelf
        </button>
      )
    }
    if (item.kind === 'backdrop') {
      // Chosen on the profile itself, where it is seen (social/BackdropDialog).
      return (
        <p className={inert}>
          <Check className="size-4" /> Yours. Choose it on your profile.
        </p>
      )
    }
    if (equipped) {
      // Only the categories with a "nothing" can be taken off; a card back,
      // a dealer button and a sound pack are always something.
      const removable =
        item.kind === 'face' ||
        item.kind === 'finish' ||
        item.kind === 'ring' ||
        item.kind === 'flair'
      return removable ? (
        <button
          type="button"
          onClick={() => {
            sound.play('tap')
            equip(false)
          }}
          className={quiet}
        >
          Take off
        </button>
      ) : (
        <button type="button" disabled className={inert}>
          <Check className="size-4" /> In use
        </button>
      )
    }
    return (
      <button
        type="button"
        onClick={() => {
          equip(true)
          sound.play('tap')
        }}
        className={primary}
      >
        Use
      </button>
    )
  }

  if (status === 'members') {
    // The one lock chips cannot open, so it goes to the page that says what
    // the members' shelf is, and names this item.
    return (
      <Link href={membershipForShopItem(item.id)} className={quiet}>
        <Lock className="size-4" />
        {item.price > 0 ? `Members · ${money(item.price)}` : 'With the membership'}
      </Link>
    )
  }

  if (status === 'streak') {
    return (
      <button type="button" disabled className={inert}>
        <Flame className="size-4 text-streak" /> Keep a {item.streakDay}-day streak
      </button>
    )
  }

  if (status === 'win') {
    return (
      <button type="button" disabled className={inert}>
        <Lock className="size-4" /> Win {venueById(item.requiresVenueWin ?? '')?.name ?? ''} first
      </button>
    )
  }

  if (status === 'short') {
    const short = item.price - profile.roll
    if (profile.savingFor === item.id) {
      // The bar is the button's own fill: how much of the price the Roll covers.
      return (
        <div className={cn(inert, 'relative overflow-hidden px-4 text-foreground')}>
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 bg-primary/25"
            style={{ width: `${Math.min(100, (profile.roll / item.price) * 100)}%` }}
          />
          <span className="relative flex min-w-0 flex-1 items-center gap-2">
            <Bookmark className="size-4 shrink-0 fill-primary text-primary" />
            <span className="truncate tabular-nums">Saving · {money(short)} to go</span>
          </span>
          <button
            type="button"
            onClick={() => {
              sound.play('tap')
              profile.setSavingFor(null)
            }}
            className="relative shrink-0 rounded-full px-3 py-1 text-sm font-medium text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground"
          >
            Stop
          </button>
        </div>
      )
    }
    return (
      <button
        type="button"
        onClick={() => {
          sound.play('tap')
          profile.setSavingFor(item.id)
          track('shop-save')
        }}
        className={quiet}
      >
        <Bookmark className="size-4 shrink-0" />
        <span className="truncate tabular-nums">Save up for this · {money(short)} to go</span>
      </button>
    )
  }

  return (
    <motion.button
      type="button"
      layout
      onClick={() => {
        if (!confirming) {
          sound.play('tap')
          setConfirming(true)
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => setConfirming(false), 3500)
          return
        }
        if (timer.current) clearTimeout(timer.current)
        sound.play('call')
        profile.buyItem(item.id, item.price, themeById(item.id)?.pieces)
        track('shop-buy')
        // Bought things go straight on. A souvenir goes on the shelf.
        if (item.kind !== 'souvenir' && item.kind !== 'backdrop') equip(true)
      }}
      className={cn(primary, confirming && 'bg-foreground text-background hover:bg-foreground/90')}
    >
      {confirming ? `Tap again to buy · ${money(item.price)}` : `Buy · ${money(item.price)}`}
    </motion.button>
  )
}

// --- small pieces ----------------------------------------------------------------

export function DealerDisc({
  id,
  className,
  style,
}: {
  id: string
  className?: string
  style?: React.CSSProperties
}) {
  const button = dealerButtonById(id)
  return (
    <span
      className={cn('flex items-center justify-center rounded-full font-bold', className)}
      style={{
        ...style,
        background: button.face,
        color: button.ink,
        boxShadow: button.edge ? `inset 0 0 0 1.5px ${button.edge}` : undefined,
      }}
      aria-hidden
    >
      D
    </span>
  )
}

/**
 * Five bars whose heights follow the pack's own pitch and loudness, so the
 * packs look as different as they sound. They bounce when the pack plays.
 */
export function SoundBars({
  pack,
  className,
  bar,
  beat = 0,
}: {
  pack: SoundPack
  className?: string
  bar: string
  beat?: number
}) {
  const shape = [0.45, 0.8, 1, 0.7, 0.5]
  return (
    <span className={cn('flex items-end justify-center', className)} aria-hidden>
      {shape.map((h, i) => {
        const height = Math.min(100, Math.max(18, h * pack.pitch * (0.5 + pack.gain / 2) * 95))
        return (
          <motion.span
            key={`${i}-${beat}`}
            className={cn('rounded-full bg-foreground/60', bar)}
            initial={beat > 0 ? { height: '15%' } : false}
            animate={{ height: `${height}%` }}
            transition={{ ...SPRING, delay: beat > 0 ? i * 0.06 : 0 }}
          />
        )
      })}
    </span>
  )
}

/** A deck as three small cards: a red, and the two suits a four-colour deck repaints. */
export function FaceFan({ face }: { face: string }) {
  return (
    <span className="flex">
      {FAN_CARDS.map((card) => (
        <PlayingCard
          key={card.suit}
          card={card}
          face={face}
          size="xs"
          className="-ml-2.5 first:ml-0"
        />
      ))}
    </span>
  )
}

const FAN_CARDS: readonly Card[] = [
  { rank: 'A', suit: 'h' },
  { rank: 'Q', suit: 'd' },
  { rank: 'J', suit: 'c' },
]
