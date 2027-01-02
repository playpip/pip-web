'use client'

// One Tables screen, three kinds of table (Will, 2026-12-20).
//
// Venues, The Rail and Side Tables were three rows in the drawer and three
// screens with three names, and a new player had to learn all three words to
// find out they were all "somewhere to sit down". They are one place now:
// **Tables**, with these tabs across the top saying which kind is showing.
//
// The three routes are the same routes (`/game/ladder`, `/game/rail`,
// `/game/side`), so every link, back button and bookmark still lands where it
// did. The tabs are links between them, not state: the browser's back button
// walks them like pages, because they are.

import { useLayoutEffect, useRef } from 'react'
import Link from 'next/link'
import { animate, useReducedMotion } from 'framer-motion'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

export type TablesTab = 'ladder' | 'rail' | 'side'

// A tab is a link to another route, so the screen it opens is a new page and
// would play its enter again: the title and the tabs sliding up on every tap,
// as though the player had gone somewhere (Will, 2026-12-20). A tap on a tab
// leaves a mark here, and the screen it opens reads it once and stands still.
let fromTab = false

/** True once, on the screen a tab was just tapped to open. */
export function arrivedByTab(): boolean {
  const was = fromTab
  fromTab = false
  return was
}

// Which tab was lit when another was tapped, so the thumb can slide from it.
let slideFrom: TablesTab | null = null

export const TABLES_TABS: readonly { id: TablesTab; href: string; label: string }[] = [
  { id: 'ladder', href: '/game/ladder', label: 'The Ladder' },
  { id: 'rail', href: '/game/rail', label: 'Cash' },
  { id: 'side', href: '/game/side', label: 'Side tables' },
]

export function TablesTabs({
  on,
  className,
  oneRow = false,
}: {
  on: TablesTab
  className?: string
  /** Scrolls sideways rather than wrapping, where height is what is short. */
  oneRow?: boolean
}) {
  const thumb = useRef<HTMLSpanElement>(null)
  const items = useRef<Partial<Record<TablesTab, HTMLLIElement | null>>>({})
  const reduced = useReducedMotion()

  // The same sliding thumb as every other set of tabs, done by hand. A shared
  // `layoutId` would remember where the thumb was on the *last* screen, and the
  // bar sits lower on a screen whose subtitle runs a line longer, so the thumb
  // flew in from outside its track. Measuring the old tab in this bar keeps it
  // on the track whatever is above it.
  useLayoutEffect(() => {
    const from = slideFrom && items.current[slideFrom]
    slideFrom = null
    const to = items.current[on]
    const el = thumb.current
    if (!from || !to || !el || reduced) return
    const x = from.offsetLeft - to.offsetLeft
    const y = from.offsetTop - to.offsetTop
    // In place before the first paint: `animate` only draws on the next frame.
    el.style.transform = `translate(${x}px, ${y}px)`
    el.style.width = `${from.offsetWidth}px`
    animate(
      el,
      { x: [x, 0], y: [y, 0], width: [from.offsetWidth, to.offsetWidth] },
      {
        type: 'spring',
        stiffness: 500,
        damping: 36,
        // Back to filling its tab, so a change of text size still fits.
        onComplete: () => {
          el.style.width = ''
        },
      },
    )
  }, [on, reduced])

  return (
    <nav aria-label="Kinds of table" className={className ?? '-mt-2 mb-5'}>
      <ul
        className={cn(
          'inline-flex max-w-full gap-1 rounded-2xl bg-foreground/[0.04] p-1',
          oneRow ? 'road-scroll overflow-x-auto whitespace-nowrap' : 'flex-wrap',
        )}
      >
        {TABLES_TABS.map((tab) => (
          <li
            key={tab.id}
            ref={(el) => {
              items.current[tab.id] = el
            }}
          >
            <Link
              href={tab.href}
              aria-current={tab.id === on ? 'page' : undefined}
              onClick={() => {
                sound.play('tap')
                if (tab.id === on) return
                fromTab = true
                slideFrom = on
              }}
              className={cn(
                'relative flex min-h-11 items-center rounded-xl px-4 text-sm font-medium transition',
                tab.id === on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.id === on && (
                <span
                  ref={thumb}
                  className="absolute inset-y-0 left-0 w-full rounded-xl bg-foreground/[0.1] shadow-sm shadow-black/30"
                />
              )}
              <span className="relative">{tab.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
