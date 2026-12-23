'use client'

// Share your Pip Rating (docs/rating.md → "The share card"): a square picture,
// made on this device, handed to the system's share sheet where there is one
// and downloaded where there is not. `lib/rating/shareCard` draws it.

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Share2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { track } from '@/lib/analytics'
import { accentFromSwatch, avatarDataUri } from '@/lib/avatar'
import { isProvisional, ratingOf } from '@/lib/rating'
import {
  drawShareCard,
  SHARE_SIZE,
  type ShareCard,
  shareFileName,
  shareText,
} from '@/lib/rating/shareCard'
import { sound } from '@/lib/sound'
import { useCopied } from '@/lib/useCopied'
import { useProfile } from '@/store/profile'

export function ShareRating({
  open,
  onOpenChange,
  place,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Your place on the leaderboard, when you are on it. */
  place?: number
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share your rating</DialogTitle>
          <DialogDescription>A picture to send. It is made on this device.</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so the picture is drawn from today's number. */}
        {open && <Card place={place} />}
      </DialogContent>
    </Dialog>
  )
}

function Card({ place }: { place?: number }) {
  const name = useProfile((s) => s.name)
  const avatar = useProfile((s) => s.avatar)
  const rating = useProfile((s) => s.rating)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [copied, markCopied] = useCopied()
  // Whether the system can share a picture: known only once we have one.
  const [canShareFile, setCanShareFile] = useState(false)

  const card: ShareCard = {
    name: name || 'Player',
    rating: ratingOf(rating.core),
    provisional: isProvisional(rating.core.decisions),
    place,
  }
  const key = `${card.name}|${card.rating}|${card.provisional}|${card.place ?? ''}`

  useEffect(() => {
    track('rating-share-opened')
  }, [])

  // Draw once the face has loaded (it is an inline SVG, so that is at once).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is the card.
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif'
    let live = true
    const paint = (face: HTMLImageElement | null) => {
      if (!live) return
      drawShareCard(ctx, card, {
        avatar: face,
        font,
        // A canvas cannot read the theme's variable, so no face means the card's own default.
        accent: avatar ? accentFromSwatch(avatar.backgroundColor) : undefined,
      })
      el.toBlob((blob) => {
        if (!live || !blob) return
        const file = new File([blob], shareFileName(card), { type: 'image/png' })
        setCanShareFile(
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }),
        )
      })
    }
    if (!avatar) {
      paint(null)
    } else {
      const img = new Image()
      img.onload = () => paint(img)
      img.onerror = () => paint(null)
      img.src = avatarDataUri(avatar, 336)
    }
    return () => {
      live = false
    }
  }, [key, avatar])

  const blob = () =>
    new Promise<Blob | null>((resolve) => {
      const el = canvas.current
      if (!el) resolve(null)
      else el.toBlob(resolve, 'image/png')
    })

  const share = async () => {
    sound.play('tap')
    const picture = await blob()
    if (!picture) return
    const file = new File([picture], shareFileName(card), { type: 'image/png' })
    try {
      await navigator.share({ files: [file], text: shareText(card) })
      track('rating-shared')
    } catch {
      // Closed the sheet without sending: nothing to say.
    }
  }

  const download = async () => {
    sound.play('tap')
    const picture = await blob()
    if (!picture) return
    const url = URL.createObjectURL(picture)
    const a = document.createElement('a')
    a.href = url
    a.download = shareFileName(card)
    a.click()
    URL.revokeObjectURL(url)
    track('rating-shared')
  }

  const copy = async () => {
    sound.play('tap')
    try {
      await navigator.clipboard.writeText(shareText(card))
      markCopied()
    } catch {
      // No clipboard here: the picture still saves.
    }
  }

  const main =
    'flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]'
  const quiet =
    'flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-foreground/[0.07] px-4 font-semibold transition hover:bg-foreground/[0.12] active:scale-[0.98]'

  return (
    <div className="flex flex-col gap-3">
      <canvas
        ref={canvas}
        width={SHARE_SIZE}
        height={SHARE_SIZE}
        role="img"
        aria-label={shareText(card)}
        className="aspect-square w-full rounded-2xl border border-foreground/10"
      />
      <div className="flex gap-2">
        {canShareFile ? (
          <button type="button" onClick={() => void share()} className={main}>
            <Share2 className="size-4" /> Share
          </button>
        ) : (
          <button type="button" onClick={() => void download()} className={main}>
            <Download className="size-4" /> Save picture
          </button>
        )}
        <button type="button" onClick={() => void copy()} className={quiet}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? 'Copied' : 'Copy text'}
        </button>
      </div>
      {canShareFile && (
        <button
          type="button"
          onClick={() => void download()}
          className="text-center text-sm text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
        >
          Save the picture instead
        </button>
      )}
    </div>
  )
}
