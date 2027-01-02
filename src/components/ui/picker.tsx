'use client'

// The parts of a roomy picker: a dialog as wide as the screen allows, and the
// two ways into its options. Shared by the avatar Customise, the Chip Shop and
// Style, so a picker with many options looks the same wherever it is.
//
// **A wide screen has pill tabs; a phone has a menu** (Will, 2027-01-02: the
// tabs were "a bad use of space and kinda hard to do"). Twelve pills in a row
// that scrolls sideways showed four of them. A menu shows every shelf at once
// with a picture of what is on it, and the shelf then has the whole screen.

import { motion } from 'framer-motion'
import { ChevronLeft } from 'lucide-react'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

/**
 * `DialogContent` sizing for a picker with a big preview: nearly the whole
 * screen on a phone, a wide box with a height cap on anything larger.
 */
export const ROOMY_DIALOG =
  'h-[calc(100dvh-2rem)] sm:h-[min(44rem,calc(100dvh-2rem))] sm:max-w-[min(64rem,calc(100%-2rem))]'

/** Below `md`, where a picker is a menu and a shelf rather than two columns. */
export const usePhonePicker = () => useMediaQuery('(max-width: 767.98px)')

/** A phone's menu: every shelf as a picture, a name, and what you have on from it. */
export function PickerMenu({ children }: { children: React.ReactNode }) {
  // Three across while three names fit, in rem so large text gets fewer.
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-2.5 @[12rem]:grid-cols-2 @[20rem]:grid-cols-3">
        {children}
      </div>
    </div>
  )
}

export function PickerCard({
  label,
  note,
  span = 1,
  onClick,
  children,
}: {
  label: string
  /** The line under the name: what is on, or what the shelf is. */
  note: string
  /** Columns of the three it takes, for the one shelf that leads. */
  span?: 1 | 2 | 3
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <motion.button
      type="button"
      // The picture is cards and letters, which a screen reader would read out first.
      aria-label={`${label}: ${note}`}
      whileTap={{ scale: 0.97 }}
      onClick={() => {
        sound.play('tap')
        onClick()
      }}
      className={cn(
        'flex min-w-0 flex-col items-center overflow-hidden rounded-2xl bg-foreground/[0.05] px-2 pt-3 pb-2.5 transition-colors hover:bg-foreground/[0.08]',
        span === 2 && 'col-span-full @[20rem]:col-span-2',
        span === 3 && 'col-span-full',
      )}
    >
      <span className="pointer-events-none flex h-16 items-center justify-center gap-3">
        {children}
      </span>
      <span className="mt-1.5 w-full truncate text-center text-sm font-semibold">{label}</span>
      <span className="w-full truncate text-center text-2xs text-muted-foreground">{note}</span>
    </motion.button>
  )
}

/** Back from a shelf to the menu. */
export function PickerBack({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        sound.play('tap')
        onClick()
      }}
      className="-ml-1 grid size-10 shrink-0 place-items-center rounded-full bg-foreground/[0.07] transition hover:bg-foreground/[0.14] active:scale-95"
    >
      <ChevronLeft className="size-5" />
    </button>
  )
}

/**
 * A row of pill tabs, for a screen wide enough to show them all. Wraps rather
 * than scrolls from `md` up.
 */
export function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: readonly { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn(
        '-mx-1 flex shrink-0 gap-1.5 overflow-x-auto px-1 [-ms-overflow-style:none] [scrollbar-width:none] md:flex-wrap [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === value}
          onClick={() => {
            sound.play('tap')
            onChange(tab.id)
          }}
          className={cn(
            'shrink-0 rounded-full px-3.5 py-1.5 text-sm md:px-3 font-medium transition active:scale-95',
            tab.id === value
              ? 'bg-foreground text-background'
              : 'bg-foreground/5 text-foreground hover:bg-foreground/10',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
