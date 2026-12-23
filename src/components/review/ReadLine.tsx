'use client'

// The read under the board: two lines of it, and a way to the rest.
//
// The box it sits in is a fixed height (see `commentaryLine` in `ReviewTable`),
// so a long read on a narrow phone has to stop early. When it does, the last
// line fades into "See more…", and a tap anywhere on the read opens all of it
// in a sheet (Will, 2026-12-23).

import { useEffect, useRef, useState } from 'react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import type { Commentary } from '@/lib/review/commentary'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { MoveChip } from './GradeChip'

const toneInk = (tone: Commentary['tone']) =>
  tone === 'good' ? 'text-emerald-500' : tone === 'bad' ? 'text-suit-red' : 'text-muted-foreground'

/** Whether a clamped paragraph is hiding any of its text at its current size. */
function useClamped(ref: React.RefObject<HTMLElement | null>): boolean {
  const [clamped, setClamped] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // A pixel of slack, because the two heights round differently.
    const observer = new ResizeObserver(() => setClamped(el.scrollHeight > el.clientHeight + 1))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return clamped
}

/** The read, clamped to two lines. Mount it fresh for each step. */
export function ReadLine({ commentary, onMore }: { commentary: Commentary; onMore: () => void }) {
  const text = useRef<HTMLParagraphElement>(null)
  const clamped = useClamped(text)
  return (
    <div className="relative mt-0.5 text-2xs leading-snug sm:text-xs sm:leading-snug">
      <p
        ref={text}
        className={cn(
          'line-clamp-2',
          toneInk(commentary.tone),
          // Fades the end of the second line only. A mask rather than a
          // gradient over the top: what is behind it is the felt, not a colour.
          clamped &&
            '[mask-image:linear-gradient(#000,#000),linear-gradient(to_right,#000_calc(100%-7.5em),transparent_calc(100%-5.5em))] [mask-position:top,bottom] [mask-repeat:no-repeat] [mask-size:100%_calc(100%-1lh),100%_1lh]',
        )}
      >
        {commentary.verdict}
      </p>
      {clamped && (
        <button
          type="button"
          onClick={() => {
            sound.play('tap')
            onMore()
          }}
          // Space steps the hand forward everywhere else on this screen; on a
          // focused button it presses the button.
          onKeyDown={(e) => {
            if (e.key === ' ') e.stopPropagation()
          }}
          aria-haspopup="dialog"
          // The `after` makes the whole read the tap target, not one small word.
          className="absolute right-0 bottom-0 font-medium text-foreground transition after:absolute after:right-0 after:bottom-0 after:h-[2lh] after:w-[100vw] hover:text-foreground/80"
        >
          See more…
        </button>
      )}
    </div>
  )
}

/** The whole read, with the move it is about. */
export function ReadSheet({
  commentary,
  open,
  onOpenChange,
}: {
  commentary: Commentary
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title={commentary.said} onClose={() => onOpenChange(false)}>
        {(commentary.chip || commentary.better) && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {commentary.chip && <MoveChip verdict={commentary.chip} />}
            {commentary.better && (
              <span className="rounded-full bg-foreground/[0.08] px-2.5 py-1 text-2xs font-semibold">
                Best move: {commentary.better}
              </span>
            )}
          </div>
        )}
        <p className={cn('text-base leading-relaxed', toneInk(commentary.tone))}>
          {commentary.verdict}
        </p>
      </SheetContent>
    </Sheet>
  )
}
