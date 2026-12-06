'use client'

// Choosing the painting behind your profile (config/backdrops). A roomy picker
// (ui/picker): the top of your profile as others will see it, over a grid of
// every painting. The game's own are free; the places at the end are earned
// by a streak, and can be looked at before they are.

import { useMemo, useState } from 'react'
import { Check, Flame, Loader2, ShoppingBag, Wand2, XIcon } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { ROOMY_DIALOG } from '@/components/ui/picker'
import { BACKDROPS, backdropById, backdropUnlocked } from '@/config/backdrops'
import { useProfile } from '@/store/profile'
import { type Player, setProfileBackdrop } from '@/lib/social/api'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { Face } from './parts'

export function BackdropDialog({
  open,
  onOpenChange,
  player,
  fallback,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  player: Player
  /** What the profile wears with nothing chosen, for the Automatic tile and the preview. */
  fallback: React.ReactNode
  onSaved: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(ROOMY_DIALOG, 'gap-0 overflow-hidden p-0')}
        showCloseButton={false}
      >
        {/* Mounted only while open, so each visit starts from what is saved. */}
        {open && (
          <Picker
            player={player}
            fallback={fallback}
            onDone={() => {
              onSaved()
              onOpenChange(false)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Picker({
  player,
  fallback,
  onDone,
}: {
  player: Player
  fallback: React.ReactNode
  onDone: () => void
}) {
  const saved = backdropById(player.backdrop)?.id ?? null
  const [picked, setPicked] = useState<string | null>(saved)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const painting = backdropById(picked)
  const ownedIds = useProfile((s) => s.owned)
  const owned = useMemo(() => new Set(ownedIds), [ownedIds])
  // Looked at, not yet earned: shown in the preview, not saveable.
  const locked = painting !== undefined && !backdropUnlocked(painting, owned)

  const save = async () => {
    sound.play('tap')
    setBusy(true)
    setProblem(null)
    const r = await setProfileBackdrop(picked)
    setBusy(false)
    if (!r.ok) {
      setProblem(r.problem)
      return
    }
    onDone()
  }

  const pick = (id: string | null) => {
    sound.play('tap')
    setPicked(id)
  }

  return (
    <>
      <header className="relative flex shrink-0 items-center gap-3 border-b border-foreground/[0.07] px-4 py-3 pr-12">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-base">Background</DialogTitle>
          <DialogDescription className="truncate text-xs">
            The painting behind your profile.
          </DialogDescription>
        </div>
        <DialogClose
          aria-label="Close"
          className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-foreground/[0.07] text-muted-foreground transition hover:bg-foreground/[0.14] hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:outline-none"
        >
          <XIcon className="size-4" />
        </DialogClose>
      </header>

      {/* A phone stacks it: preview, the grid, then Save. From md the preview
          and Save make a column on the left. */}
      <div
        className={cn(
          'grid min-h-0 flex-1 gap-x-6 gap-y-3 p-4 pt-3',
          "grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] [grid-template-areas:'stage'_'grid'_'action']",
          "md:grid-cols-[20rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto] md:[grid-template-areas:'stage_grid'_'action_grid']",
        )}
      >
        {/* The top of the profile, as it will look. */}
        <div className="overflow-hidden rounded-3xl border border-foreground/10 bg-card [grid-area:stage] md:self-start">
          <div className="relative h-20 overflow-hidden sm:h-32 md:h-44">
            {painting ? (
              <img
                key={painting.id}
                src={painting.src}
                alt=""
                className="absolute inset-0 size-full animate-in object-cover fade-in duration-300"
              />
            ) : (
              fallback
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-card" />
          </div>
          <div className="relative -mt-10 flex flex-col items-center gap-1 px-4 pb-3 text-center md:-mt-12 md:gap-2 md:pb-6">
            <span className="rounded-full ring-4 ring-card">
              <Face avatar={player.avatar} ring={player.ring} size={72} />
            </span>
            <p className="max-w-full truncate text-lg font-semibold tracking-tight">
              {player.name}
            </p>
            <p className="-mt-1 hidden text-xs text-muted-foreground md:block">
              {painting ? painting.name : 'Automatic'}
            </p>
          </div>
        </div>

        <div className="-mx-1.5 min-h-0 overflow-y-auto p-1.5 [grid-area:grid]">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]">
            <Tile
              name="Automatic"
              selected={picked === null}
              current={saved === null}
              onSelect={() => pick(null)}
            >
              <span className="absolute inset-0 grid place-items-center bg-foreground/[0.06] text-muted-foreground">
                <Wand2 className="size-5" />
              </span>
            </Tile>
            {BACKDROPS.map((b) => (
              <Tile
                key={b.id}
                name={b.name}
                selected={picked === b.id}
                current={saved === b.id}
                streakDay={backdropUnlocked(b, owned) ? undefined : b.streakDay}
                price={backdropUnlocked(b, owned) ? undefined : b.price}
                onSelect={() => pick(b.id)}
              >
                <img
                  src={b.src}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 size-full object-cover"
                />
              </Tile>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 [grid-area:action]">
          {problem && <p className="text-center text-sm text-destructive">{problem}</p>}
          <button
            type="button"
            disabled={busy || picked === saved || locked}
            onClick={() => void save()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[0.9375rem] font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98] disabled:bg-foreground/[0.05] disabled:text-muted-foreground disabled:active:scale-100"
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : locked && painting?.price !== undefined ? (
              <>
                <ShoppingBag className="size-4" /> At Pearl’s counter ·{' '}
                {painting.price.toLocaleString('en-GB')}
              </>
            ) : locked ? (
              <>
                <Flame className="size-4 text-streak" /> Keep a {painting?.streakDay}-day streak
              </>
            ) : picked === saved ? (
              <>
                <Check className="size-4" /> In use
              </>
            ) : (
              'Save'
            )}
          </button>
        </div>
      </div>
    </>
  )
}

function Tile({
  name,
  selected,
  current,
  streakDay,
  price,
  onSelect,
  children,
}: {
  name: string
  selected: boolean
  /** The one saved on the profile now. */
  current: boolean
  /** Not earned yet: the streak day that hands it over. */
  streakDay?: number
  /** Not bought yet: what it costs at Pearl's counter. */
  price?: number
  onSelect: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'group flex flex-col gap-1.5 rounded-2xl p-1.5 text-left ring-offset-2 ring-offset-popover transition active:scale-[0.97]',
        selected ? 'bg-foreground/[0.08] ring-2 ring-foreground/80' : 'hover:bg-foreground/[0.06]',
      )}
    >
      <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl bg-foreground/[0.05]">
        {children}
        {current && (
          <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-3" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="flex items-center gap-1.5 px-1 pb-0.5 text-xs font-medium">
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {price !== undefined && (
          <span className="flex shrink-0 items-center gap-0.5 text-2xs text-muted-foreground tabular-nums">
            <ShoppingBag className="size-2.5" />
            {price.toLocaleString('en-GB')}
          </span>
        )}
        {streakDay !== undefined && (
          <span className="flex shrink-0 items-center gap-0.5 text-2xs text-streak tabular-nums">
            <Flame className="size-2.5" />
            Day {streakDay}
          </span>
        )}
      </span>
    </button>
  )
}
