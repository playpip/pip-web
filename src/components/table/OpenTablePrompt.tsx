'use client'

import { useRouter } from 'next/navigation'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Venue } from '@/config/venues'
import { openTablePath } from '@/lib/openTable'
import { sound } from '@/lib/sound'
import { useMoney } from '@/lib/useMoney'
import { dismissSeatAsk, leaveAndSeat, useSeatAsk } from '@/store/openTable'

/** What leaving the open game means, by the same rules as LeaveDialog. */
export function leavingLine(open: Venue, cashOut: number, money: (n: number) => string): string {
  if (open.scoreHands !== undefined)
    return `If you sit down here, your round of ${open.name} ends without a score.`
  if (open.daily) return 'If you sit down here, your Daily ends. The next one is tomorrow.'
  if (open.freeroll || open.friendly || open.buyIn === 0)
    return `If you sit down here, your game at ${open.name} ends.`
  const back = `If you sit down here, you leave ${open.name} and ${money(cashOut)} chips go back to your Roll.`
  return open.cash ? back : `${back} You give up the ${money(open.prize)} prize.`
}

/**
 * Asked before a new game replaces one in progress (store/openTable). Rendered
 * by each screen that can sit you down; `to` is the table that screen opens.
 */
export function OpenTablePrompt({ to, onDismiss }: { to: string; onDismiss?: () => void }) {
  const router = useRouter()
  const money = useMoney()
  const ask = useSeatAsk((s) => s.ask)
  if (ask?.to !== to) return null
  const { open, cashOut } = ask

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (next) return
        dismissSeatAsk()
        onDismiss?.()
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="pr-8">You have a game in progress</DialogTitle>
          <DialogDescription>{leavingLine(open, cashOut, money)}</DialogDescription>
        </DialogHeader>
        <div className="mt-2 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              sound.play('tap')
              dismissSeatAsk()
              router.push(openTablePath(open.id))
            }}
            className="w-full rounded-2xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
          >
            Back to {open.name}
          </button>
          <button
            type="button"
            onClick={() => {
              sound.play('call')
              leaveAndSeat()
            }}
            className="w-full rounded-2xl bg-foreground/[0.06] px-4 py-3 font-medium transition hover:bg-foreground/[0.12]"
          >
            Leave and sit down here
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
