'use client'

// Everything about the game that is not the hand being played: who is in it,
// what beats what, which way the screen faces, and stopping.

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { HandsHelpDialog } from '@/components/table/HandsHelpDialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { addPlayer, type LiveGame, MAX_PLAYERS, rebuy, setSittingOut } from '@/lib/inPerson/game'
import { sound } from '@/lib/sound'
import { formatChips } from '@/lib/useMoney'
import { useIsComputer } from '@/lib/useMediaQuery'
import { cn } from '@/lib/utils'
import { useInPerson } from '@/store/inPerson'

const ROW =
  'flex w-full items-center justify-between gap-3 rounded-xl bg-foreground/[0.04] px-3.5 py-3 text-left font-medium transition hover:bg-foreground/[0.08]'

export function TableMenu({
  game,
  open,
  onOpenChange,
}: {
  game: LiveGame
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const { play, end, facing, setFacing } = useInPerson()
  const computer = useIsComputer()
  const [handsOpen, setHandsOpen] = useState(false)
  const [late, setLate] = useState('')
  const between = game.step.type === 'result'
  const change = (move: (g: LiveGame) => LiveGame) => {
    sound.play('tap')
    play(move)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Players</DialogTitle>
            <DialogDescription>
              {between
                ? 'Changes count from the next hand.'
                : 'Come back between hands to change who’s playing.'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 items-start gap-4">
            <div className="flex min-w-0 flex-col gap-3">
              <ul className="flex flex-col gap-1.5">
                {game.players.map((p) => {
                  const live = between ? undefined : game.hand.players.find((h) => h.id === p.id)
                  const stack = live?.stack ?? p.stack
                  return (
                    <li
                      key={p.id}
                      className="flex min-h-11 items-center gap-3 rounded-xl bg-foreground/[0.04] py-1 pr-1.5 pl-3.5"
                    >
                      <span className={cn('min-w-0 flex-1 truncate', p.sittingOut && 'opacity-50')}>
                        {p.name}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatChips(stack)}
                      </span>
                      {between && p.stack === 0 && game.setup.rebuys && (
                        <Small onClick={() => change((g) => rebuy(g, p.id))}>Buy back in</Small>
                      )}
                      {between && p.stack > 0 && (
                        <Small onClick={() => change((g) => setSittingOut(g, p.id, !p.sittingOut))}>
                          {p.sittingOut ? 'Deal in' : 'Sit out'}
                        </Small>
                      )}
                    </li>
                  )
                })}
              </ul>

              {between && game.players.length < MAX_PLAYERS && (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!late.trim()) return
                    change((g) => addPlayer(g, late))
                    setLate('')
                  }}
                >
                  <input
                    value={late}
                    onChange={(e) => setLate(e.target.value)}
                    placeholder="Somebody turned up"
                    aria-label="Add a player"
                    maxLength={14}
                    autoComplete="off"
                    autoCapitalize="words"
                    className="min-w-0 flex-1 rounded-xl border border-foreground/10 bg-foreground/[0.04] px-3.5 py-2 text-base outline-none placeholder:text-muted-foreground/60 focus:border-foreground/30"
                  />
                  <Small submit>Add</Small>
                </form>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <button
                type="button"
                className={ROW}
                onClick={() => {
                  sound.play('tap')
                  setHandsOpen(true)
                }}
              >
                What beats what
              </button>
              {/* A computer never turns (InPersonTable). */}
              {!computer && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={facing}
                  className={ROW}
                  onClick={() => {
                    sound.play('tap')
                    setFacing(!facing)
                  }}
                >
                  Turn to face each player
                  <span className="text-muted-foreground">{facing ? 'On' : 'Off'}</span>
                </button>
              )}
              <button
                type="button"
                className={ROW}
                onClick={() => {
                  sound.play('tap')
                  router.push('/game/in-person')
                }}
              >
                Leave it for later
              </button>
              <EndGame onEnd={end} />
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <HandsHelpDialog open={handsOpen} onOpenChange={setHandsOpen} />
    </>
  )
}

/** Two taps, because there is no undo for this one. */
function EndGame({ onEnd }: { onEnd: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <button
      type="button"
      className={cn(ROW, 'text-destructive')}
      onClick={() => {
        sound.play('tap')
        if (sure) onEnd()
        else setSure(true)
      }}
    >
      {sure ? 'Tap again to end it for everyone' : 'End the game'}
    </button>
  )
}

function Small({
  children,
  onClick,
  submit,
}: {
  children: React.ReactNode
  onClick?: () => void
  submit?: boolean
}) {
  return (
    <button
      type={submit ? 'submit' : 'button'}
      onClick={onClick}
      className="shrink-0 rounded-lg bg-foreground/[0.08] px-3 py-2 text-sm font-medium transition hover:bg-foreground/[0.14]"
    >
      {children}
    </button>
  )
}
