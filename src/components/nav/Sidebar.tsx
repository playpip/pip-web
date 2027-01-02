'use client'

// The sidebar: who you are, and everywhere you can go (Will, 2026-11-22).
//
// One list, two homes. On a desktop menu screen it stands at the left the whole
// time (`DesktopSidebar`, from PageShell). On a phone it slides in from the left
// when you tap More in the bottom bar (`SidebarDrawer`, from `BottomBar`). It is never on a table:
// the felt keeps the whole screen, and its bar keeps Style and Settings.
//
// It took Style, Settings and the profile off the top bar, which now says pip
// and shows the Friends count only when something is waiting.

import { useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { motion } from 'framer-motion'
import {
  BarChart3,
  CalendarDays,
  Crown,
  Dumbbell,
  Gauge,
  GraduationCap,
  ListChecks,
  Milestone,
  House,
  type LucideIcon,
  Map as MapIcon,
  Palette,
  Settings,
  ShoppingBag,
  Smartphone,
  Trophy,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react'
import { DialogOverlay, DialogPortal } from '@/components/ui/dialog'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { ProfileDialog } from '@/components/profile/ProfileDialog'
import { useOpenOwnProfile } from '@/components/social/useOpenOwnProfile'
import { ShopDialog } from '@/components/menu/ShopDialog'
import { AccountDialog } from '@/components/settings/AccountDialog'
import { StyleDialog } from '@/components/settings/StyleDialog'
import { useTeam } from '@/lib/admin/api'
import { avatarRingById } from '@/config/cosmetics'
import { tablePagePath, THE_DAILY } from '@/config/venues'
import { roomsConfigured } from '@/lib/multiplayer/client'
import { bandFor, isProvisional, ratingOf } from '@/lib/rating'
import { ratingEnabled } from '@/lib/rating/local'
import { socialEnabled } from '@/lib/social/api'
import { syncConfigured } from '@/lib/sync/client'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { Flair } from '@/components/Flair'
import { useHydrated } from '@/lib/useHydrated'
import { shortChips } from '@/lib/useMoney'
import { useEntitlement } from '@/store/entitlement'
import { formatChips } from '@/lib/useMoney'
import { useProfile } from '@/store/profile'
import { useSocial } from '@/store/social'
import { useSync } from '@/store/sync'

interface Item {
  href: string
  label: string
  icon: LucideIcon
  /** Also lit on these paths, for pages a section opens. */
  also?: string[]
  /** Never lit on these, for a page another row owns. */
  except?: string[]
  badge?: number
}

/**
 * Your face and name, and your Pip Rating with its band at the end of the row,
 * the way a chess site carries your rating beside your name. The band is the only
 * rank there is: the Roll's own titles went on 2026-12-23. Tapping the row opens your profile (`useOpenOwnProfile`).
 */
function Who({ onOpen }: { onOpen: () => void }) {
  const { name, avatar, roll, avatarRing, rating, flair } = useProfile()
  const handle = useSocial((s) => s.me?.handle)
  const rated = ratingEnabled()
  const value = ratingOf(rating.core)
  const decisions = rating.core.decisions
  return (
    <button
      type="button"
      onClick={() => {
        sound.play('tap')
        onOpen()
      }}
      className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-foreground/[0.05] active:scale-[0.98]"
    >
      {avatar ? (
        <PlayerAvatar spec={avatar} size={44} ring={avatarRingById(avatarRing)} />
      ) : (
        <span className="size-11 shrink-0 rounded-full bg-foreground/[0.08]" />
      )}
      <span className="min-w-0 flex-1 leading-tight">
        <span className="flex min-w-0 items-center gap-1.5 font-medium">
          <span className="truncate">{name || 'Player'}</span>
          <Flair id={flair} size={15} />
        </span>
        {/* The rating sits under the name, where the eye already is, rather than
            out at the row's end beside the drawer's close button. */}
        {rated ? (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {decisions === 0 ? (
              'Unrated'
            ) : (
              <>
                <span className="font-semibold tabular-nums text-foreground">
                  {value.toLocaleString('en-GB')}
                </span>
                {' · '}
                {isProvisional(decisions) ? 'Provisional' : bandFor(value)}
              </>
            )}
          </span>
        ) : (
          <span className="block truncate text-xs text-muted-foreground">
            {handle ? `@${handle}` : `${formatChips(roll)} chips`}
          </span>
        )}
      </span>
    </button>
  )
}

function NavLink({ item, onGo }: { item: Item; onGo?: () => void }) {
  const path = usePathname()
  const on =
    item.href === '/game'
      ? path === '/game'
      : path === item.href ||
        path.startsWith(`${item.href}/`) ||
        ((item.also ?? []).some((p) => path.startsWith(p)) &&
          !(item.except ?? []).some((p) => path.startsWith(p)))
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      onClick={() => {
        sound.play('tap')
        onGo?.()
      }}
      aria-current={on ? 'page' : undefined}
      className={cn(
        // 44px rows in the phone drawer, for a thumb; Mac-sized on a desktop.
        'relative flex min-h-11 items-center gap-3.5 rounded-xl px-3 py-2 text-[0.9375rem] font-medium transition lg:min-h-8 lg:gap-3 lg:py-1 lg:text-sm',
        on
          ? 'text-foreground'
          : 'text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground',
      )}
    >
      {on && (
        <motion.span
          layoutId="sidebar-on"
          className="absolute inset-0 rounded-xl bg-foreground/[0.08]"
          transition={{ type: 'spring', stiffness: 500, damping: 38 }}
        />
      )}
      <Icon className="relative size-5 shrink-0 lg:size-[1.125rem]" />
      <span className="relative min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge ? (
        <span className="relative rounded-full bg-primary px-1.5 text-2xs font-semibold leading-5 text-primary-foreground tabular-nums">
          {item.badge > 9 ? '9+' : item.badge}
        </span>
      ) : null}
    </Link>
  )
}

function Action({
  icon: Icon,
  label,
  trail,
  trailLabel,
  onClick,
}: {
  icon: LucideIcon
  label: string
  /** A quiet figure at the row's end: your chips, on the shop's row. */
  trail?: string
  /** What the figure counts, for a screen reader: the row has no room for the word. */
  trailLabel?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={() => {
        sound.play('tap')
        onClick()
      }}
      className="flex min-h-11 w-full items-center gap-3.5 rounded-xl px-3 py-2 text-left text-[0.9375rem] font-medium text-muted-foreground lg:min-h-8 lg:gap-3 lg:py-1 lg:text-sm transition hover:bg-foreground/[0.04] hover:text-foreground"
    >
      <Icon className="size-5 shrink-0 lg:size-[1.125rem]" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {trail && (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground/80">
          {trail}
          {trailLabel && <span className="sr-only"> {trailLabel}</span>}
        </span>
      )}
    </button>
  )
}

/** The list itself. `onGo` closes the drawer on a phone. */
function SidebarBody({ onGo }: { onGo?: () => void }) {
  const unread = useSocial((s) => s.unread)
  const member = useEntitlement()
  // Team Pip's own page (docs/admin.md). The server checks again before it answers.
  const team = useTeam()
  const signedOut = useSync((s) => s.ready && s.status === 'signed-out') && syncConfigured()
  const hydrated = useHydrated()
  const roll = useProfile((s) => s.roll)
  const [profileOpen, setProfileOpen] = useState(false)
  const openOwn = useOpenOwnProfile(() => setProfileOpen(true))
  const [styleOpen, setStyleOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  const play: Item[] = [
    { href: '/game', label: 'Home', icon: House },
    // One row for the three kinds of table (menu/TablesTabs). They were
    // Venues, The Rail and Side Tables: three words for somewhere to sit down.
    {
      href: '/game/ladder',
      label: 'Tables',
      icon: MapIcon,
      also: [
        '/game/table',
        '/game/rail',
        '/game/side',
        '/game/blackjack',
        '/game/custom',
        '/game/bots',
      ],
      except: [tablePagePath(THE_DAILY)],
    },
    // The Daily had no way in but its tile on Home (2026-12-20).
    { href: tablePagePath(THE_DAILY), label: 'The Daily', icon: CalendarDays },
    ...(roomsConfigured()
      ? [{ href: '/game/multiplayer', label: 'Multiplayer', icon: Wifi, also: ['/game/room'] }]
      : []),
    { href: '/game/in-person', label: 'In person', icon: Smartphone },
  ]
  const people: Item[] = [
    ...(socialEnabled()
      ? [
          {
            href: '/game/friends',
            label: 'Friends',
            icon: Users,
            also: ['/game/player'],
            badge: unread,
          },
        ]
      : []),
    ...(ratingEnabled() ? [{ href: '/game/leaderboard', label: 'Leaderboard', icon: Trophy }] : []),
  ]
  const better: Item[] = [
    { href: '/game/drills', label: 'Drills', icon: Dumbbell },
    { href: '/game/learn', label: 'Learn with Webb', icon: GraduationCap, also: ['/game/lessons'] },
    { href: '/game/week', label: 'Webb’s week', icon: ListChecks },
    { href: '/game/month', label: 'This month', icon: Milestone },
    { href: '/stats', label: 'Your stats', icon: BarChart3 },
  ]

  return (
    // In the phone drawer the whole list scrolls as one, so nothing hides under
    // a pinned footer; on a desktop the footer stays put and the places scroll.
    <div className="-mx-1 flex h-full min-h-0 flex-col gap-4 overflow-y-auto px-1 lg:mx-0 lg:overflow-visible lg:px-0">
      <Who
        onOpen={() => {
          // The editor is a dialog of this body's, so closing the drawer would
          // unmount it as it opened. Close only when we have left for the page.
          if (openOwn()) onGo?.()
        }}
      />
      {signedOut && (
        <button
          type="button"
          onClick={() => {
            sound.play('tap')
            setAccountOpen(true)
          }}
          className="flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/85 active:scale-[0.98]"
        >
          <UserPlus className="size-4" /> Create a free account
        </button>
      )}
      {/* A small heading over each group, as a sidebar on a Mac has: space
          alone between groups did not read as a break. */}
      <nav className="flex shrink-0 flex-col gap-3.5 lg:-mx-1 lg:min-h-0 lg:flex-1 lg:shrink lg:overflow-y-auto lg:px-1">
        {(
          [
            ['Play', play],
            ['People', people],
            ['Learn', better],
          ] as const
        )
          .filter(([, items]) => items.length > 0)
          .map(([heading, items]) => (
            <section key={heading} className="flex flex-col gap-0.5">
              <h2 className="px-3 pb-0.5 text-2xs font-medium uppercase tracking-[0.15em] text-muted-foreground/60">
                {heading}
              </h2>
              <ul className="flex flex-col gap-0.5">
                {items.map((item) => (
                  <li key={item.href}>
                    <NavLink item={item} onGo={onGo} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </nav>
      <div className="flex flex-col gap-0.5 border-t border-foreground/[0.07] pt-3">
        <Action
          icon={ShoppingBag}
          label="Pearl’s counter"
          // Your chips, where they are spent. Your own Roll, shown only to you.
          trail={hydrated ? shortChips(roll) : undefined}
          trailLabel="chips"
          onClick={() => setShopOpen(true)}
        />
        <Action icon={Palette} label="Style" onClick={() => setStyleOpen(true)} />
        {!member && (
          <NavLink item={{ href: '/membership', label: 'Membership', icon: Crown }} onGo={onGo} />
        )}
        <NavLink item={{ href: '/settings', label: 'Settings', icon: Settings }} onGo={onGo} />
        {team && (
          <NavLink item={{ href: '/game/admin', label: 'Admin', icon: Gauge }} onGo={onGo} />
        )}
      </div>
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
      <StyleDialog open={styleOpen} onOpenChange={setStyleOpen} />
      <ShopDialog open={shopOpen} onOpenChange={setShopOpen} />
      <AccountDialog open={accountOpen} mode="signup" onOpenChange={setAccountOpen} />
    </div>
  )
}

/** Desktop menu screens: always there, at the left. */
export function DesktopSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-foreground/[0.07] bg-foreground/[0.015] px-3 pt-5 pb-3 lg:flex">
      <SidebarBody />
    </aside>
  )
}

/** Phones and narrow windows: slides in from the left. */
export function SidebarDrawer({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  // Focus lands on the drawer itself, not the profile row: focused on open, the
  // row drew its ring as though it were selected.
  const popup = useRef<HTMLDivElement>(null)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay
          forceRender
          className="bg-background/60 duration-300 data-closed:duration-200 data-closed:fill-mode-forwards"
        />
        <DialogPrimitive.Popup
          ref={popup}
          initialFocus={popup}
          aria-label="Menu"
          className={cn(
            'fixed inset-y-0 left-0 z-50 flex w-[min(20rem,calc(100%-3rem))] flex-col bg-popover text-popover-foreground ring-1 ring-foreground/10 outline-none',
            'pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] px-3',
            'shadow-[24px_0_60px_-20px_rgba(0,0,0,0.6)] rounded-r-[1.75rem]',
            'duration-300 ease-out data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left data-closed:duration-200 data-closed:fill-mode-forwards',
          )}
        >
          <SidebarBody onGo={() => onOpenChange(false)} />
          {/* No cross on show: a tap outside or Escape closes the drawer, and a
              cross sat on top of the profile row. This one is for a screen
              reader, last in the drawer so the profile row takes first focus. */}
          <DialogPrimitive.Close className="sr-only">Close menu</DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPortal>
    </DialogPrimitive.Root>
  )
}
