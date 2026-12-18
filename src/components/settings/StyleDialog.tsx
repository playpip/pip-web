'use client'

// Your style — one place to choose everything you own: card back, deck, table
// finish, avatar ring, dealer button and the sound the table makes. Buying
// happens at Pearl's counter; choosing happens here.
//
// **A roomy picker, like the shop and the avatar Customise** (Will,
// 2026-12-06: the old one was six scrolling strips of small swatches in a
// narrow dialog). One stretch of table shows the whole look at once — your
// cloth, your cards, your face with its ring and the dealer button — and each
// kind is a tab over a grid of tiles.
//
// A tile you own goes straight on. A tile you do not own is tried on: the table
// shows it, nothing is equipped, and the button under the table says how to get
// it. For anything chips buy, that button opens the shop on the item.

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Check, Flame, Lock, ShoppingBag, XIcon } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { PillTabs, ROOMY_DIALOG } from '@/components/ui/picker'
import { CardBack } from '@/components/CardBack'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayingCard } from '@/components/PlayingCard'
import {
  DealerDisc,
  FALLBACK_AVATAR,
  ShopDialog,
  SoundBars,
  SuitRow,
  clothOf,
  playPhrase,
} from '@/components/menu/ShopDialog'
import { ALL_CARD_BACKS, cardBackById, cardBackUnlocked } from '@/config/cardBacks'
import {
  AVATAR_RINGS,
  DEALER_BUTTONS,
  SOUND_PACKS,
  avatarRingById,
  soundPackById,
} from '@/config/cosmetics'
import {
  DECK_FACES,
  SHOP_ITEMS,
  listed as isListed,
  TABLE_FINISHES,
  membershipForShopItem,
  shopStatus,
  tableFinishById,
  type ShopContext,
  type ShopItem,
} from '@/config/shop'
import { venueById } from '@/config/venues'
import { FLAIRS } from '@/config/flairs'
import { Flair } from '@/components/Flair'
import type { Card } from '@/lib/poker/cards'
import { useMoney } from '@/lib/useMoney'
import { loanDaysLeft, ownedNow } from '@/lib/loans'
import { dailyDateKey } from '@/lib/daily'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useEntitlement } from '@/store/entitlement'
import { useProfile } from '@/store/profile'

// --- what can be chosen ---------------------------------------------------------

type Kind = 'back' | 'face' | 'finish' | 'ring' | 'flair' | 'button' | 'sound'

/** How a thing you do not have is come by. */
type Gate =
  | { by: 'shop'; item: ShopItem }
  | { by: 'members'; item: ShopItem }
  | { by: 'win'; venue: string }
  | { by: 'streak'; day: number }

interface Option {
  kind: Kind
  /** Null is the "nothing" of its kind: the plain table, no ring. */
  id: string | null
  name: string
  blurb: string
  /** Absent when it is yours to wear. */
  lock?: Gate
}

const TABS: readonly { id: Kind; label: string }[] = [
  { id: 'back', label: 'Card back' },
  { id: 'face', label: 'Deck' },
  { id: 'finish', label: 'Table' },
  { id: 'ring', label: 'Ring' },
  { id: 'flair', label: 'Flair' },
  { id: 'button', label: 'Button' },
  { id: 'sound', label: 'Sound' },
]

const LOCK_ORDER: readonly Gate['by'][] = ['shop', 'win', 'streak', 'members']

const shopItem = (id: string) => SHOP_ITEMS.find((entry) => entry.id === id)

/** A shop item as an option: yours, or locked the way the shop says it is. */
function fromShop(kind: Kind, item: ShopItem, ctx: ShopContext): Option {
  const base = { kind, id: item.id, name: item.name.replace(' Deck', ''), blurb: item.blurb }
  switch (shopStatus(item, ctx)) {
    case 'usable':
      return base
    case 'members':
      return { ...base, lock: { by: 'members', item } }
    case 'win':
      return { ...base, lock: { by: 'win', venue: item.requiresVenueWin ?? '' } }
    case 'streak':
      return { ...base, lock: { by: 'streak', day: item.streakDay ?? 0 } }
    default:
      return { ...base, lock: { by: 'shop', item } }
  }
}

function optionsFor(kind: Kind, ctx: ShopContext): Option[] {
  // A gift nobody gave this player is left out (config/shop `listed`).
  const listed = (items: readonly { id: string }[]) =>
    items.flatMap((entry) => {
      const item = shopItem(entry.id)
      return item && isListed(item, ctx.owned) ? [fromShop(kind, item, ctx)] : []
    })
  switch (kind) {
    case 'back': {
      // Yours first, so the grid opens on what can be worn; the rest keep the
      // order the set is written in.
      const all = ALL_CARD_BACKS.map((design): Option => {
        const item = shopItem(design.id)
        if (item) return fromShop('back', item, ctx)
        const base = { kind: 'back' as const, id: design.id, name: design.name, blurb: '' }
        if (cardBackUnlocked(design, ctx.wonVenues, ctx.owned, ctx.member)) return base
        const venue = design.unlock?.venueWin ?? ''
        return {
          ...base,
          blurb: `Yours when you win ${venueById(venue)?.name ?? 'its table'}.`,
          lock: { by: 'win', venue },
        }
      })
      // Then what chips buy, then what a win, a streak or the membership opens.
      const rank = (o: Option) => (o.lock ? LOCK_ORDER.indexOf(o.lock.by) + 1 : 0)
      return all
        .map((option, i) => ({ option, i }))
        .sort((a, b) => rank(a.option) - rank(b.option) || a.i - b.i)
        .map(({ option }) => option)
    }
    case 'face':
      return [
        { kind, id: 'classic', name: 'Classic', blurb: 'The deck Pip has always dealt.' },
        ...listed(DECK_FACES),
      ]
    case 'finish':
      return [
        { kind, id: null, name: 'Plain', blurb: 'The table as it comes.' },
        ...listed(TABLE_FINISHES),
      ]
    case 'ring':
      return [
        { kind, id: null, name: 'No ring', blurb: 'Your face and nothing round it.' },
        ...listed(AVATAR_RINGS),
      ]
    case 'flair':
      return [
        { kind, id: null, name: 'No flair', blurb: 'Your name and nothing after it.' },
        ...listed(FLAIRS),
      ]
    case 'button':
      return listed(DEALER_BUTTONS)
    case 'sound':
      return listed(SOUND_PACKS)
  }
}

/** Everything on the table at once: what is equipped, or what is being tried on. */
interface Look {
  back: string
  face: string
  finish: string | null
  ring: string | null
  flair: string | null
  button: string
  sound: string
}

const SPRING = { type: 'spring', stiffness: 380, damping: 28 } as const

/** Your two cards in the preview: a diamond and a club, so a four-colour deck shows. */
const HOLE: readonly Card[] = [
  { rank: 'A', suit: 'd' },
  { rank: 'K', suit: 'c' },
]

// --- the dialog -------------------------------------------------------------------

export function StyleDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(ROOMY_DIALOG, 'gap-0 overflow-hidden p-0')}
        showCloseButton={false}
      >
        {/* Mounted only while open, so nothing tried on outlives the visit. */}
        {open && <Style />}
      </DialogContent>
    </Dialog>
  )
}

function Style() {
  const profile = useProfile()
  const member = useEntitlement()

  const ctx: ShopContext = useMemo(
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

  const equipped: Look = {
    back: profile.cardBack,
    face: profile.deckFace,
    finish: profile.tableFinish,
    ring: profile.avatarRing,
    flair: profile.flair,
    button: profile.dealerButton,
    sound: profile.soundPack,
  }

  const [kind, setKind] = useState<Kind>('back')
  // The one thing being tried on: shown on the table, not equipped.
  const [tried, setTried] = useState<Option | null>(null)
  // Bought since it was tried on (the shop puts it straight on): no longer a try.
  const trying = tried && equipped[tried.kind] !== tried.id ? tried : null
  const look: Look = trying ? { ...equipped, [trying.kind]: trying.id } : equipped

  const options = optionsFor(kind, ctx)
  const selected =
    (trying?.kind === kind ? options.find((o) => o.id === trying.id) : undefined) ??
    options.find((o) => o.id === equipped[kind]) ??
    options[0]

  const equip = (option: Option) => {
    const id = option.id
    if (option.kind === 'back' && id) profile.setCardBack(id)
    if (option.kind === 'face' && id) profile.setDeckFace(id)
    if (option.kind === 'finish') profile.setTableFinish(id)
    if (option.kind === 'ring') profile.setAvatarRing(id)
    if (option.kind === 'flair') profile.setFlair(id)
    if (option.kind === 'button' && id) profile.setDealerButton(id)
    if (option.kind === 'sound' && id) {
      // Engine first, so the confirming blip is already the new pack.
      sound.setPack(soundPackById(id))
      profile.setSoundPack(id)
    }
  }

  const pick = (option: Option) => {
    if (option.lock) {
      // Tried on. A sound pack is tried by hearing it.
      if (option.kind === 'sound') playPhrase(soundPackById(option.id), profile.soundPack)
      else sound.play('tap')
      setTried(option)
      return
    }
    setTried(null)
    equip(option)
    sound.play(option.kind === 'sound' ? 'call' : 'tap')
  }

  // The shop, opened on the item being tried on.
  const [shopItemId, setShopItemId] = useState<string | null>(null)

  return (
    <MotionConfig reducedMotion="user">
      <header className="relative flex shrink-0 items-center gap-3 border-b border-foreground/[0.07] px-4 py-3 pr-12">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-base">Style</DialogTitle>
          <DialogDescription className="truncate text-xs">
            How your table looks and sounds.
          </DialogDescription>
        </div>
        <DialogClose
          aria-label="Close"
          className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-foreground/[0.07] text-muted-foreground transition hover:bg-foreground/[0.14] hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:outline-none"
        >
          <XIcon className="size-4" />
        </DialogClose>
      </header>

      {/* The shop's grid: a phone stacks it, from md the table, the name and
          the action make a column on the left. */}
      <div
        className={cn(
          'grid min-h-0 flex-1 gap-x-6 gap-y-2.5 p-4 pt-3 md:gap-y-3',
          "grid-cols-1 grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] [grid-template-areas:'stage'_'info'_'tabs'_'grid'_'action']",
          "md:grid-cols-[20rem_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)_auto_auto] md:[grid-template-areas:'stage_tabs'_'stage_grid'_'info_grid'_'action_grid']",
        )}
      >
        <div className="[grid-area:stage]">
          <LookStage look={look} trying={trying !== null} />
        </div>

        <div className="min-w-0 [grid-area:info]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${selected.kind}-${selected.id}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.1 }}
            >
              <p className="truncate text-lg font-semibold leading-tight">{selected.name}</p>
              <p className="mt-0.5 line-clamp-1 min-h-[1lh] text-sm text-muted-foreground md:line-clamp-3 md:min-h-[3lh]">
                {selected.blurb}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        <PillTabs
          className="[grid-area:tabs]"
          tabs={TABS}
          value={kind}
          onChange={(next) => {
            // A try belongs to its tab: the button that says how to get it is
            // the selected tile's, and that changes with the tab.
            setTried(null)
            setKind(next)
          }}
        />

        <div className="-mx-1.5 min-h-0 overflow-y-auto p-1.5 [grid-area:grid]">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]">
            {options.map((option) => (
              <Tile
                key={option.id ?? 'none'}
                option={option}
                equipped={equipped[kind] === option.id}
                selected={option.id === selected.id}
                onSelect={() => pick(option)}
              />
            ))}
          </div>
        </div>

        <div className="[grid-area:action]">
          <Action option={selected} onShop={(id) => setShopItemId(id)} />
        </div>
      </div>

      <ShopDialog
        open={shopItemId !== null}
        onOpenChange={(next) => !next && setShopItemId(null)}
        item={shopItemId ?? undefined}
      />
    </MotionConfig>
  )
}

// --- the table ------------------------------------------------------------------

/** A stretch of table wearing the whole look: cloth, cards, your face, the button. */
function LookStage({ look, trying }: { look: Look; trying: boolean }) {
  const avatar = useProfile((s) => s.avatar) ?? FALLBACK_AVATAR
  const name = useProfile((s) => s.name)
  const back = cardBackById(look.back)
  const ring = avatarRingById(look.ring)
  return (
    <div className="relative isolate h-36 overflow-hidden rounded-3xl bg-background sm:h-56 md:h-full md:min-h-72">
      <div
        aria-hidden
        className="absolute top-[30%] left-1/2 aspect-[2/1] w-[150%] -translate-x-1/2 rounded-[50%] p-3 md:top-[8%] md:w-[230%]"
        style={{
          background:
            'linear-gradient(to bottom, var(--color-table-rail-edge), var(--color-table-rail) 30%, var(--color-table-shade))',
          boxShadow:
            '0 40px 80px -30px var(--color-table-shade), inset 0 1px 0 color-mix(in oklab, var(--foreground) 12%, transparent)',
        }}
      >
        <motion.div
          key={look.finish ?? 'plain'}
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          className="size-full rounded-[50%]"
          style={{
            background: clothOf(tableFinishById(look.finish)?.swatch),
            boxShadow:
              'inset 0 0 0 1px color-mix(in oklab, var(--color-table-shade) 60%, transparent), inset 0 14px 40px color-mix(in oklab, var(--color-table-shade) 65%, transparent)',
          }}
        />
      </div>

      {trying && (
        <span className="absolute top-3 left-3 z-10 rounded-full bg-background/70 px-2.5 py-1 text-2xs font-medium text-muted-foreground backdrop-blur">
          Trying on
        </span>
      )}

      {/* A phone lays the three in a row; from md they stack down the cloth,
          the way a seat reads: the deck, your cards, then you. */}
      <div className="absolute inset-x-0 top-[34%] bottom-0 flex items-center justify-center gap-3.5 md:top-[12%] md:bottom-4 md:flex-col md:gap-5">
        <motion.div key={`back-${back.id}`} className="flex" {...POP}>
          <span className="-rotate-6">
            <CardBack design={back} size="sm" className="md:h-24 md:w-16" />
          </span>
          <span className="-ml-5 rotate-6 md:-ml-7">
            <CardBack design={back} size="sm" className="md:h-24 md:w-16" />
          </span>
        </motion.div>

        <motion.div key={`face-${look.face}`} className="flex gap-1.5" {...POP}>
          {HOLE.map((card) => (
            <span key={card.suit}>
              <PlayingCard card={card} face={look.face} size="sm" className="md:hidden" />
              <PlayingCard card={card} face={look.face} size="md" className="hidden md:flex" />
            </span>
          ))}
        </motion.div>

        <div className="relative">
          <motion.span
            key={`ring-${look.ring ?? 'none'}`}
            className="block rounded-full shadow-xl shadow-black/40"
            style={{ background: ring?.ring, padding: ring ? 4 : 0 }}
            {...POP}
          >
            <PlayerAvatar spec={avatar} size={192} className="size-14 md:size-24" />
          </motion.span>
          <motion.span
            key={`button-${look.button}`}
            className="absolute -top-1.5 -right-4 md:-right-6"
            initial={{ scale: 0.4, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={SPRING}
          >
            <DealerDisc
              id={look.button}
              className="size-7 text-xs shadow-lg shadow-black/40 md:size-10 md:text-base"
            />
          </motion.span>
        </div>
        <motion.p
          key={`flair-${look.flair ?? 'none'}`}
          // A phone has no room for the name beside the cards: the flair alone,
          // and nothing at all when there is none.
          className={cn(
            'items-center gap-1.5 rounded-full bg-background/70 px-2 py-1 text-sm font-semibold backdrop-blur md:flex md:px-3',
            look.flair ? 'flex' : 'hidden',
          )}
          {...POP}
        >
          <span className="hidden max-w-[10rem] truncate md:inline">{name || 'Player'}</span>
          <Flair id={look.flair} size={18} />
        </motion.p>
      </div>
    </div>
  )
}

/** A changed piece settles in rather than swapping. */
const POP = {
  initial: { opacity: 0, scale: 0.9, y: 6 },
  animate: { opacity: 1, scale: 1, y: 0 },
  transition: SPRING,
} as const

// --- the grid -------------------------------------------------------------------

function Tile({
  option,
  equipped,
  selected,
  onSelect,
}: {
  option: Option
  equipped: boolean
  selected: boolean
  onSelect: () => void
}) {
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={option.name}
      whileTap={{ scale: 0.95 }}
      transition={SPRING}
      className={cn(
        'relative flex flex-col items-center gap-2 rounded-2xl bg-foreground/[0.04] px-2 pt-3 pb-2.5 ring-offset-2 ring-offset-popover transition-[background-color,box-shadow]',
        selected ? 'bg-foreground/[0.08] ring-2 ring-foreground/80' : 'hover:bg-foreground/[0.07]',
      )}
    >
      <span className={cn('flex h-16 items-center justify-center', option.lock && 'opacity-60')}>
        <OptionArt option={option} />
      </span>
      <span className="w-full truncate text-center text-xs font-medium">{option.name}</span>
      <TileTag option={option} equipped={equipped} />
    </motion.button>
  )
}

function TileTag({ option, equipped }: { option: Option; equipped: boolean }) {
  const money = useMoney()
  const base = 'flex h-4 max-w-full items-center gap-1 text-2xs tabular-nums'
  const lock = option.lock
  // A taster, to somebody who does not have it some other way (lib/loans).
  const loans = useProfile((s) => s.loans)
  const owned = useProfile((s) => s.owned)
  const left =
    option.id && !owned.includes(option.id) ? loanDaysLeft(loans, option.id, dailyDateKey()) : 0
  if (!lock) {
    return equipped ? (
      <span className={cn(base, 'font-semibold text-primary')}>
        <Check className="size-3" strokeWidth={3} /> In use
      </span>
    ) : (
      <span className={cn(base, 'text-muted-foreground')}>
        {left > 0 ? (left === 1 ? 'Last day' : `${left} days left`) : 'Yours'}
      </span>
    )
  }
  if (lock.by === 'streak') {
    return (
      <span className={cn(base, 'text-streak')}>
        <Flame className="size-2.5 shrink-0" />
        Day {lock.day}
      </span>
    )
  }
  if (lock.by === 'shop') {
    return (
      <span className={cn(base, 'text-muted-foreground')}>
        <ShoppingBag className="size-2.5 shrink-0" />
        {money(lock.item.price)}
      </span>
    )
  }
  return (
    <span className={cn(base, 'text-muted-foreground')}>
      <Lock className="size-2.5 shrink-0" />
      <span className="truncate">
        {lock.by === 'members' ? 'Members' : `Win ${venueById(lock.venue)?.name ?? ''}`}
      </span>
    </span>
  )
}

function OptionArt({ option }: { option: Option }) {
  const avatar = useProfile((s) => s.avatar) ?? FALLBACK_AVATAR
  const nothing = (
    <span className="grid size-11 place-items-center rounded-full border border-dashed border-foreground/25 text-xs text-muted-foreground">
      —
    </span>
  )
  switch (option.kind) {
    case 'back':
      return <CardBack design={cardBackById(option.id ?? '')} size="sm" />
    case 'face':
      return <SuitRow face={option.id ?? 'classic'} className="text-lg" />
    case 'finish':
      return (
        <span
          className="block h-11 w-16 rounded-[50%] shadow-inner shadow-black/40 ring-[3px] ring-table-rail"
          style={{ background: clothOf(tableFinishById(option.id)?.swatch) }}
        />
      )
    case 'ring':
      return (
        <span
          className="block rounded-full"
          style={{ background: avatarRingById(option.id)?.ring, padding: option.id ? 3 : 0 }}
        >
          <PlayerAvatar spec={avatar} size={96} className="size-12" />
        </span>
      )
    case 'flair':
      return option.id ? <Flair id={option.id} size={40} /> : nothing
    case 'button':
      return option.id ? <DealerDisc id={option.id} className="size-10 text-sm" /> : nothing
    case 'sound':
      return <SoundBars pack={soundPackById(option.id)} className="h-9 gap-1" bar="w-1.5" />
  }
}

// --- the action -----------------------------------------------------------------

/** Under the table: that it is on, or how the thing being tried on is come by. */
function Action({ option, onShop }: { option: Option; onShop: (id: string) => void }) {
  const money = useMoney()
  const base =
    'flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-[0.9375rem] font-semibold transition active:scale-[0.98]'
  const inert = cn(base, 'bg-foreground/[0.05] text-muted-foreground active:scale-100')
  const lock = option.lock

  if (!lock) {
    return (
      <p className={inert}>
        <Check className="size-4" /> In use
      </p>
    )
  }
  if (lock.by === 'shop') {
    return (
      <button
        type="button"
        onClick={() => {
          sound.play('tap')
          onShop(lock.item.id)
        }}
        className={cn(base, 'bg-primary text-primary-foreground hover:bg-primary/90')}
      >
        <ShoppingBag className="size-4 shrink-0" />
        <span className="truncate tabular-nums">At Pearl’s counter · {money(lock.item.price)}</span>
      </button>
    )
  }
  if (lock.by === 'members') {
    return (
      <Link
        href={membershipForShopItem(lock.item.id)}
        className={cn(base, 'bg-foreground/[0.07] text-foreground hover:bg-foreground/[0.12]')}
      >
        <Lock className="size-4 shrink-0" />
        <span className="truncate tabular-nums">
          {lock.item.price > 0 ? `Members · ${money(lock.item.price)}` : 'With the membership'}
        </span>
      </Link>
    )
  }
  if (lock.by === 'streak') {
    return (
      <p className={inert}>
        <Flame className="size-4 shrink-0 text-streak" />
        <span className="truncate">Keep a {lock.day}-day streak</span>
      </p>
    )
  }
  return (
    <p className={inert}>
      <Lock className="size-4 shrink-0" />
      <span className="truncate">Win {venueById(lock.venue)?.name ?? ''} first</span>
    </p>
  )
}
