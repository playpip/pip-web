'use client'

// The part-by-part avatar picker (pip-web#259), a members' feature.
//
// Its own dialog, as wide as the screen allows, rather than a strip inside
// Edit player (Will, 2026-10-23: the drop-down was cramped and the face was
// hard to see while changing it). The face stays big and in view the whole
// time; the options wrap into a grid that fills whatever width there is.
//
// A phone has no room for a big face and a row of tabs (Will, 2027-01-02), and
// a menu like the shop's would put a step back between every two features. So
// the face sits beside its colours, and the parts are pictures of this face's
// own hair, eyes and nose, all of them in view at once.

import { useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PillTabs, ROOMY_DIALOG, usePhonePicker } from '@/components/ui/picker'
import {
  AVATAR_BG_SWATCH_NAMES,
  AVATAR_BG_SWATCHES,
  avatarCloseUpUri,
  freshSeed,
  resolvedFeatures,
  type AvatarSpec,
} from '@/lib/avatar'
import { AVATAR_PARTS, type AvatarPart, isOptionalPart, NO_PART } from '@/lib/avatarParts'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

export function AvatarCustomiser({
  open,
  onOpenChange,
  spec,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  spec: AvatarSpec
  /** The finished face, handed back to Edit player. Closing any other way keeps the old one. */
  onDone: (spec: AvatarSpec) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* `data-page`: the whole screen on a phone, as the shop is (globals.css). */}
      <DialogContent data-page className={cn(ROOMY_DIALOG, 'gap-0 overflow-hidden p-0')}>
        {/* The padding is in here: `data-page` keeps the popup's own for the notch. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
          <DialogHeader className="max-md:gap-0.5">
            <DialogTitle>Customise avatar</DialogTitle>
            <DialogDescription>Pick each feature.</DialogDescription>
          </DialogHeader>
          {/* Mounted only while open, so the draft starts from the face each time. */}
          {open && (
            <Customiser
              initial={spec}
              onCancel={() => onOpenChange(false)}
              onDone={(next) => {
                onDone(next)
                onOpenChange(false)
              }}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Where each part's thumbnails look, as a crop of the avatar's 1744-unit frame
 * (centre and width). A whole avatar at this size makes a nose a few pixels,
 * so the face parts are drawn close up and the rest on the head or the figure.
 */
const CROP: Record<AvatarPart, { x: number; y: number; w: number }> = {
  hair: { x: 880, y: 640, w: 1000 },
  eyes: { x: 860, y: 740, w: 520 },
  brows: { x: 870, y: 700, w: 520 },
  lips: { x: 870, y: 900, w: 520 },
  nose: { x: 900, y: 760, w: 520 },
  glasses: { x: 860, y: 740, w: 560 },
  beard: { x: 870, y: 900, w: 640 },
  body: { x: 872, y: 1100, w: 1300 },
  gesture: { x: 872, y: 1000, w: 1744 },
}

/**
 * Glasses hide the eyes, brows and nose they sit on, so those are shown bare.
 * Only the thumbnail: the face itself keeps its glasses.
 */
const SHOWN_BARE: readonly AvatarPart[] = ['eyes', 'brows', 'nose']

/** Drawn at twice the largest size a grid cell reaches, so it stays sharp. */
const THUMB_PX = 192

function Customiser({
  initial,
  onCancel,
  onDone,
}: {
  initial: AvatarSpec
  onCancel: () => void
  onDone: (spec: AvatarSpec) => void
}) {
  const [spec, setSpec] = useState(initial)
  const [part, setPart] = useState<AvatarPart>('hair')
  const current = useMemo(() => resolvedFeatures(spec), [spec])
  const entry = AVATAR_PARTS.find((p) => p.part === part) ?? AVATAR_PARTS[0]
  const values = useMemo(
    () => (isOptionalPart(part) ? [NO_PART, ...entry.values] : entry.values),
    [part, entry],
  )

  // Every option drawn on this face, so what you tap is what you get. Only the
  // part on show is drawn, and only when the face changes.
  const thumbs = useMemo(
    () =>
      values.map((value) => ({
        value,
        src: avatarCloseUpUri(
          {
            ...spec,
            features: {
              ...spec.features,
              ...(SHOWN_BARE.includes(part) ? { glasses: NO_PART } : {}),
              [part]: value,
            },
          },
          THUMB_PX,
          CROP[part],
        ),
      })),
    [spec, part, values],
  )

  const phone = usePhonePicker()

  const shuffle = () => {
    sound.play('tap')
    setSpec({ seed: freshSeed(), backgroundColor: spec.backgroundColor })
  }

  const choose = (value: string) => {
    sound.play('tap')
    setSpec({ ...spec, features: { ...spec.features, [part]: value } })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* On a phone this scrolls only when large text leaves the options no room. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 max-md:overflow-y-auto md:flex-row md:gap-8">
        {/* The face, big and always in view. */}
        <div className="flex shrink-0 items-center gap-4 md:w-64 md:flex-col md:justify-center md:gap-3">
          <PlayerAvatar
            spec={spec}
            size={256}
            className="size-[min(7rem,30vw)] shrink-0 md:size-56"
          />
          <div className="flex min-w-0 flex-col items-start gap-3 md:items-center">
            <div className="flex flex-wrap items-center gap-2.5 md:gap-2">
              {AVATAR_BG_SWATCHES.map((swatch) => {
                const isSelected = spec.backgroundColor === swatch
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => {
                      sound.play('tap')
                      setSpec({ ...spec, backgroundColor: swatch })
                    }}
                    aria-label={AVATAR_BG_SWATCH_NAMES[swatch]}
                    aria-pressed={isSelected}
                    className={cn(
                      'size-[min(1.75rem,8vw)] rounded-full ring-2 md:size-6 ring-transparent transition',
                      isSelected && 'ring-foreground/70',
                    )}
                    style={{ backgroundColor: `#${swatch}` }}
                  />
                )
              })}
            </div>
            <button
              type="button"
              onClick={shuffle}
              className="hidden items-center gap-2 md:flex rounded-full bg-foreground/5 px-4 py-1.5 text-sm font-medium text-foreground transition hover:bg-foreground/10 active:scale-95"
            >
              <Shuffle className="size-4" /> Shuffle
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 md:min-h-0">
          {phone ? (
            <PartPictures spec={spec} value={part} onChange={setPart} onShuffle={shuffle} />
          ) : (
            <PillTabs
              tabs={AVATAR_PARTS.map((p) => ({ id: p.part, label: p.label }))}
              value={part}
              onChange={setPart}
            />
          )}
          <div className="-mx-1 min-h-32 shrink grow basis-0 overflow-y-auto px-1 py-1 md:min-h-0">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))]">
              {thumbs.map(({ value, src }) => {
                const selected = current[part] === value
                const label =
                  value === NO_PART
                    ? `No ${entry.label.toLowerCase()}`
                    : `${entry.label} ${entry.values.indexOf(value) + 1}`
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => choose(value)}
                    aria-label={label}
                    aria-pressed={selected}
                    className={cn(
                      'relative aspect-square w-full overflow-hidden rounded-full ring-offset-2 ring-offset-popover transition active:scale-95',
                      selected
                        ? 'ring-2 ring-foreground/80'
                        : 'hover:ring-2 hover:ring-foreground/25',
                    )}
                  >
                    <img src={src} alt="" draggable={false} className="size-full" />
                    {value === NO_PART && (
                      <span className="absolute inset-0 flex items-center justify-center bg-background/55 text-xs font-medium text-foreground">
                        None
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => {
            sound.play('tap')
            onCancel()
          }}
          className="flex-1 rounded-2xl bg-foreground/[0.06] py-3 font-medium transition hover:bg-foreground/[0.12] md:flex-none md:px-8"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            sound.play('call')
            onDone(spec)
          }}
          className="flex-1 rounded-2xl bg-primary py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98] md:ml-auto md:flex-none md:px-10"
        >
          Done
        </button>
      </div>
    </div>
  )
}

/** Tighter than `CROP`: at this size the eyes, brows and nose have to be only that. */
const TAB_CROP: Record<AvatarPart, { x: number; y: number; w: number }> = {
  ...CROP,
  eyes: { x: 870, y: 770, w: 330 },
  brows: { x: 870, y: 690, w: 330 },
  lips: { x: 880, y: 950, w: 330 },
  nose: { x: 930, y: 820, w: 300 },
  glasses: { x: 870, y: 760, w: 430 },
  beard: { x: 870, y: 930, w: 520 },
}

/** The parts of this face, each drawn close up, as the phone's tabs. */
function PartPictures({
  spec,
  value,
  onChange,
  onShuffle,
}: {
  spec: AvatarSpec
  value: AvatarPart
  onChange: (part: AvatarPart) => void
  /** The tenth square: a new face altogether. */
  onShuffle: () => void
}) {
  const pictures = useMemo(
    () =>
      AVATAR_PARTS.map(({ part, label }) => ({
        part,
        label,
        src: avatarCloseUpUri(
          SHOWN_BARE.includes(part)
            ? { ...spec, features: { ...spec.features, glasses: NO_PART } }
            : spec,
          THUMB_PX / 2,
          TAB_CROP[part],
        ),
      })),
    [spec],
  )
  return (
    <div className="@container shrink-0">
      <div role="tablist" className="grid grid-cols-3 gap-1.5 @[17rem]:grid-cols-5">
        {pictures.map(({ part, label, src }) => (
          <button
            key={part}
            type="button"
            role="tab"
            aria-selected={part === value}
            onClick={() => {
              sound.play('tap')
              onChange(part)
            }}
            className={cn(
              PART_SQUARE,
              part === value
                ? 'bg-foreground/[0.14] text-foreground'
                : 'bg-foreground/[0.04] text-muted-foreground hover:bg-foreground/[0.08]',
            )}
          >
            <img
              src={src}
              alt=""
              draggable={false}
              className={cn('size-10 rounded-lg', part !== value && 'opacity-80')}
            />
            <span className="max-w-full truncate">{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={onShuffle}
          className={cn(PART_SQUARE, 'bg-foreground/[0.04] text-foreground')}
        >
          <span className="grid size-10 place-items-center">
            <Shuffle className="size-5" />
          </span>
          Shuffle
        </button>
      </div>
    </div>
  )
}

const PART_SQUARE =
  'flex min-w-0 flex-col items-center gap-1 rounded-xl py-1.5 text-2xs font-medium transition active:scale-95'
