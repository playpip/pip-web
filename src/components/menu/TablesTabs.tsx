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

import Link from 'next/link'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

export type TablesTab = 'ladder' | 'rail' | 'side'

export const TABLES_TABS: readonly { id: TablesTab; href: string; label: string }[] = [
  { id: 'ladder', href: '/game/ladder', label: 'The Ladder' },
  { id: 'rail', href: '/game/rail', label: 'Cash' },
  { id: 'side', href: '/game/side', label: 'Side tables' },
]

export function TablesTabs({ on }: { on: TablesTab }) {
  return (
    <nav aria-label="Kinds of table" className="-mt-2 mb-5">
      <ul className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl bg-foreground/[0.04] p-1">
        {TABLES_TABS.map((tab) => (
          <li key={tab.id}>
            <Link
              href={tab.href}
              aria-current={tab.id === on ? 'page' : undefined}
              onClick={() => sound.play('tap')}
              className={cn(
                'flex min-h-11 items-center rounded-xl px-4 text-sm font-medium transition',
                tab.id === on
                  ? 'bg-foreground/[0.1] text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
