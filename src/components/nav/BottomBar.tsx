'use client'

// The bar at the foot of a phone's menu screens (Will, 2026-12-19).
//
// Until now the only way to anywhere on a phone was the drawer, and the only
// way to the drawer was tapping your own face on Home. Every other menu screen
// mounted the drawer and gave nothing to open it with, so Drills, Learn and
// Stats were a trip back to Home and a guess that a face is a menu.
//
// Four places and More. The four are the things worth a thumb: playing, the
// drills, the lessons and your own numbers. **More opens the drawer**, which
// still holds everything, and your face in the top bar now opens your profile,
// which is what a face says it does.
//
// Below `lg` only: from there up the sidebar is standing at the left. Never on
// a table, a drill, a lesson or a review (`PageShell`'s `tabs`).
//
// **The labels go before the bar does.** The bar is a container, measured in
// rem, so at a bigger text size (Settings → Text size) a phone's width is fewer
// rem and the words give way to the icons alone, each still named for a screen
// reader. Five 44px targets fit a 320px phone at any text size; five words do
// not.

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, Dumbbell, GraduationCap, type LucideIcon, Menu, Spade } from 'lucide-react'
import { track } from '@/lib/analytics'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useSocial } from '@/store/social'
import { SidebarDrawer } from './Sidebar'

interface Tab {
  href: string
  label: string
  icon: LucideIcon
  /** The paths it is lit on, by prefix. */
  under: readonly string[]
  /** Counted when tapped (tests/analyticsClaims). */
  tap: () => void
}

// Longest prefix wins, so `/game/drills` lights Drills and not Play.
export const TABS: readonly Tab[] = [
  {
    href: '/game',
    label: 'Play',
    icon: Spade,
    under: ['/game'],
    tap: () => track('nav-play-tapped'),
  },
  {
    href: '/game/drills',
    label: 'Drills',
    icon: Dumbbell,
    under: ['/game/drills'],
    tap: () => track('nav-drills-tapped'),
  },
  {
    href: '/game/learn',
    label: 'Learn',
    icon: GraduationCap,
    under: ['/game/learn', '/game/lessons'],
    tap: () => track('nav-learn-tapped'),
  },
  {
    href: '/stats',
    label: 'Stats',
    icon: BarChart3,
    under: ['/stats', '/game/report', '/game/review', '/game/games'],
    tap: () => track('nav-stats-tapped'),
  },
]

/** Which tab a path belongs to: the one with the longest matching prefix. */
export function tabFor(path: string): string | null {
  let best: { href: string; length: number } | null = null
  for (const tab of TABS) {
    for (const prefix of tab.under) {
      if (path !== prefix && !path.startsWith(`${prefix}/`)) continue
      if (!best || prefix.length > best.length) best = { href: tab.href, length: prefix.length }
    }
  }
  return best?.href ?? null
}

const cell =
  'relative flex min-h-12 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-muted-foreground transition active:scale-95'

export function BottomBar() {
  const path = usePathname()
  const on = tabFor(path)
  const [menuOpen, setMenuOpen] = useState(false)
  // What is waiting in the drawer: the Friends count, as the bell shows it.
  const unread = useSocial((s) => s.unread)

  return (
    <>
      <nav
        aria-label="Main"
        className="@container fixed inset-x-0 bottom-0 z-30 border-t border-foreground/[0.08] bg-background/85 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="mx-auto flex max-w-md items-stretch justify-between gap-1 py-1">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const lit = on === tab.href
            return (
              <li key={tab.href} className="flex flex-1">
                <Link
                  href={tab.href}
                  aria-label={tab.label}
                  aria-current={lit ? 'page' : undefined}
                  onClick={() => {
                    sound.play('tap')
                    tab.tap()
                  }}
                  className={cn(cell, lit && 'text-foreground')}
                >
                  <Icon className={cn('size-[1.375rem]', lit && 'text-pip')} aria-hidden />
                  <span aria-hidden className="hidden text-2xs font-medium @[20rem]:block">
                    {tab.label}
                  </span>
                </Link>
              </li>
            )
          })}
          <li className="flex flex-1">
            <button
              type="button"
              aria-label={unread > 0 ? `More, ${unread} waiting` : 'More'}
              aria-haspopup="dialog"
              onClick={() => {
                sound.play('tap')
                track('nav-more-tapped')
                setMenuOpen(true)
              }}
              className={cell}
            >
              <span className="relative">
                <Menu className="size-[1.375rem]" aria-hidden />
                {unread > 0 && (
                  <span
                    aria-hidden
                    className="absolute -top-0.5 -right-1 size-2 rounded-full bg-primary ring-2 ring-background"
                  />
                )}
              </span>
              <span aria-hidden className="hidden text-2xs font-medium @[20rem]:block">
                More
              </span>
            </button>
          </li>
        </ul>
      </nav>
      <SidebarDrawer open={menuOpen} onOpenChange={setMenuOpen} />
    </>
  )
}
