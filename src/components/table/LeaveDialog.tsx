'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { useMoney } from '@/lib/useMoney'
import { cn } from '@/lib/utils'

/**
 * "Are you sure?" on leaving a table. A tournament shows session P/L and warns
 * you're forfeiting the prize; a freeroll cashes out nothing (the stack is the
 * house's). A cash table has no prize and no forfeit — standing up is the whole
 * point — so it just confirms you're walking with your chips.
 *
 * `cashOut` is what the stack is worth in Roll chips (`cashOutValue`), which is
 * the stack itself everywhere except the two venues that deal a stack bigger or
 * smaller than their buy-in. The P/L is computed from it, not from the stack:
 * subtracting the buy-in from a table stack in different chips is how this
 * dialog reported -100 to a player who was down 600 (technology#89).
 */
export function LeaveDialog({
  open,
  onOpenChange,
  buyIn,
  stack,
  cashOut,
  freeroll = false,
  daily = false,
  cash = false,
  score = false,
  onConfirm,
  onReview,
  session,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  buyIn: number
  stack: number
  cashOut: number
  freeroll?: boolean
  /** The Daily: free to enter, so like a freeroll there is nothing to cash out. */
  daily?: boolean
  cash?: boolean
  /** A quick game played for a score (Ten Hands, Mystery Card): the house's
   *  chips, so nothing cashes out, and leaving early ends it without a score. */
  score?: boolean
  onConfirm: () => void
  /** Leave, and open the session review. Absent where there is no review. */
  onReview?: () => void
  /** The session so far, for the review's card: its own numbers, counted. */
  session?: { hands: number; right: number; settled: number; bbGivenUp: number } | null
}) {
  const money = useMoney()
  // Both deal the house's chips: no P/L to show, nothing to cash out.
  const free = freeroll || daily || score
  const converted = cashOut !== stack
  const pnl = cashOut - buyIn
  const up = pnl >= 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>
            {score ? 'Leave the round?' : cash ? 'Stand up?' : 'Leave the table?'}
          </DialogTitle>
          <DialogDescription>
            {score
              ? 'These chips are the house’s, so none of them come back with you. Your score is the stack after the last hand. Leave now and the round ends without one.'
              : daily
                ? 'The Daily is free to enter, so the chips stay at the table. Leaving now still uses up today’s Daily.'
                : freeroll
                  ? 'It’s a freeroll — the chips stay at the table. Leave now and you walk away with nothing; only winning pays.'
                  : cash
                    ? 'Cash out and stand up — every chip in front of you is yours to keep.'
                    : converted
                      ? 'You’ll cash out your chips at the rate you bought in, and forfeit a shot at the prize.'
                      : 'You’ll cash out your chips and forfeit a shot at the prize.'}
          </DialogDescription>
        </DialogHeader>

        {!free && (
          <div className="pt-1">
            <Row label={cash ? 'Bought in' : 'Bought in for'} value={money(buyIn)} />
            <Row label={cash ? 'Standing up with' : 'Your stack'} value={money(stack)} />
            {converted && <Row label="Cashing out" value={money(cashOut)} />}
            <div className="my-3 h-px bg-foreground/10" />
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Profit / loss</span>
              <span
                className={cn(
                  'text-lg font-semibold tabular-nums',
                  up ? 'text-emerald-500' : 'text-suit-red',
                )}
              >
                {up ? '+' : ''}
                {money(pnl)}
              </span>
            </div>
          </div>
        )}

        <div className="mt-2 flex gap-2">
          <button
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-2xl bg-foreground/[0.06] py-3 font-medium transition hover:bg-foreground/[0.12]"
          >
            Keep playing
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 rounded-2xl bg-primary py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
          >
            {free ? 'Leave' : cash ? 'Stand up' : 'Cash out'}
          </button>
        </div>

        {/* Standing up is the moment the session becomes a thing you can look
            back at, so the offer belongs here rather than on a screen the
            player has to find afterwards. It was one underlined line under the
            buttons, which nobody read as the review (Will, 2026-12-20): now it
            is a card with the session's own numbers and a button of its own,
            the way a chess site offers the review when a game ends. Still
            below the two answers to the question the dialog asks, and absent
            for anyone it is not for — the table is told at sit-down and never
            asks. */}
        {onReview && (
          <div className="mt-2 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3">
            {session && session.hands > 0 && (
              <p className="px-1 pb-2.5 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">
                  {session.hands} {session.hands === 1 ? 'hand' : 'hands'}
                </span>
                {session.settled > 0 && (
                  <>
                    {' · '}
                    {session.right} of {session.settled} calls and folds right
                  </>
                )}
                {session.bbGivenUp > 0 && (
                  <>
                    {' · '}
                    {session.bbGivenUp.toFixed(1)} big blinds given up
                  </>
                )}
              </p>
            )}
            <button
              onClick={onReview}
              className="flex min-h-11 w-full items-center justify-center rounded-xl bg-foreground/[0.08] py-2.5 text-sm font-semibold transition hover:bg-foreground/[0.14] active:scale-[0.98]"
            >
              {cash
                ? 'Stand up and review the session'
                : free
                  ? 'Leave and review the session'
                  : 'Cash out and review the session'}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value}</span>
    </div>
  )
}
