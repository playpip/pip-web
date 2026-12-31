'use client'

// The phone in the middle of the table (docs/in-person.md).
//
// Everybody's name sits along the edge of the screen on the side they are
// sitting, and the middle says one thing at a time, as big as it will go: deal,
// whose turn, turn the flop over, who won. The middle turns round to face the
// person it is talking to when they are across the table, because half of the
// people looking at a phone on a table are looking at it upside down.

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, MotionConfig } from 'framer-motion'
import { Menu, Undo2 } from 'lucide-react'
import { AppBar } from '@/components/AppBar'
import { Splash } from '@/components/Splash'
import { trackOnce } from '@/lib/analytics'
import {
  around,
  blindsDueAt,
  type LiveGame,
  type LivePlayer,
  livePot,
  nextHand,
  positions,
  toAct,
} from '@/lib/inPerson/game'
import { sound } from '@/lib/sound'
import { useHydrated } from '@/lib/useHydrated'
import { shortChips } from '@/lib/useMoney'
import { useWakeLock } from '@/lib/useWakeLock'
import { cn } from '@/lib/utils'
import { useInPerson } from '@/store/inPerson'
import { StepPanel } from './StepPanel'
import { TableMenu } from './TableMenu'

const SETUP = '/game/in-person'

export function InPersonTable() {
  const router = useRouter()
  const hydrated = useHydrated()
  const game = useInPerson((s) => s.game)
  const missing = hydrated && !game
  useEffect(() => {
    if (missing) router.replace(SETUP)
  }, [missing, router])
  if (!hydrated || !game) return <Splash />
  return <LiveTable game={game} />
}

function LiveTable({ game }: { game: LiveGame }) {
  const router = useRouter()
  const { past, undo, play, facing } = useInPerson()
  const [menuOpen, setMenuOpen] = useState(false)
  useWakeLock()

  const sides = around(game.players)
  // The dealer has the job whenever nobody is betting: dealing, turning cards,
  // pushing the pot.
  const talkingTo = toAct(game)?.id ?? game.dealerId
  const across = facing && sides.top.some((p) => p.id === talkingTo)

  const deal = () => {
    sound.play('deal')
    if (game.handNumber === 9) trackOnce('in-person-ten-hands')
    play((g) => nextHand(g, Date.now()))
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col overflow-hidden pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
        <AppBar
          className="shrink-0 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-4 short:pt-2"
          leading="back"
          backLabel="Leave"
          onBack={() => router.push(SETUP)}
          showWordmark={false}
          chrome={false}
          title={<Blinds game={game} />}
          actions={
            <div className="flex items-center gap-1">
              <BarButton
                label="Undo"
                disabled={past.length === 0}
                onClick={() => {
                  sound.play('tap')
                  undo()
                }}
              >
                <Undo2 className="size-5" />
              </BarButton>
              <BarButton
                label="Menu"
                onClick={() => {
                  sound.play('tap')
                  setMenuOpen(true)
                }}
              >
                <Menu className="size-5" />
              </BarButton>
            </div>
          }
        />

        <div className="@container mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-2 px-2 pt-2">
          <Edge game={game} players={sides.top} />
          <div className="flex min-h-0 flex-1 gap-2">
            {/* Clockwise is up the left side, so the first of them is lowest. */}
            <Edge game={game} players={[...sides.left].reverse()} upright />
            <motion.main
              initial={false}
              animate={{ rotate: across ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 170, damping: 24 }}
              className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[2rem] border border-foreground/10 bg-foreground/[0.03]"
            >
              {/* Only scrolls when it has to (big text, a phone on its side), and
                  keyed by the moment so the next step starts from its top. */}
              <div
                key={moment(game)}
                className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 [scrollbar-width:none] md:p-6 short:p-3"
              >
                <div className="@container mx-auto my-auto w-full max-w-md">
                  <StepPanel game={game} onDeal={deal} onPlayers={() => setMenuOpen(true)} />
                </div>
              </div>
            </motion.main>
            <Edge game={game} players={sides.right} upright />
          </div>
          <Edge game={game} players={[...sides.bottom].reverse()} />
        </div>
      </div>
      <TableMenu game={game} open={menuOpen} onOpenChange={setMenuOpen} />
    </MotionConfig>
  )
}

/** One value per thing the phone says, so half-made answers never carry over. */
function moment({ handNumber, shown, hand, step }: LiveGame): string {
  const pot = step.type === 'showdown' ? step.pot : ''
  return [handNumber, step.type, shown, hand.actions.length, pot].join('-')
}

function BarButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-full text-muted-foreground transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  )
}

/** The blinds, and how long until they go up. */
function Blinds({ game }: { game: LiveGame }) {
  const due = blindsDueAt(game)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(timer)
  }, [])
  const minutes = due === null ? null : Math.ceil((due - now) / 60_000)
  return (
    <span className="flex flex-col items-center leading-tight">
      <span className="text-sm font-semibold tabular-nums">
        Blinds {shortChips(game.hand.smallBlind)}/{shortChips(game.hand.bigBlind)}
      </span>
      <span className="text-2xs tabular-nums text-muted-foreground">
        {minutes === null
          ? `Hand ${game.handNumber}`
          : minutes <= 0
            ? 'Up next hand'
            : `Up in ${minutes} min`}
      </span>
    </span>
  )
}

/** The seats along one edge of the phone. */
function Edge({
  game,
  players,
  upright = false,
}: {
  game: LiveGame
  players: LivePlayer[]
  /** A side of the screen rather than the top or the bottom. */
  upright?: boolean
}) {
  if (players.length === 0) return null
  return (
    <ul
      className={cn(
        'flex shrink-0 justify-around gap-2',
        // Narrower once the text size leaves the middle no room (a phone at 150%).
        upright ? 'w-12 flex-col @[20rem]:w-[4.75rem] @[48rem]:w-32' : 'px-2',
      )}
    >
      {players.map((p) => (
        <li key={p.id} className={cn('min-w-0', !upright && 'w-40 max-w-[48%]')}>
          <Seat game={game} player={p} flat={!upright} />
        </li>
      ))}
    </ul>
  )
}

function Seat({
  game,
  player,
  flat,
}: {
  game: LiveGame
  player: LivePlayer
  /** Along the top or the bottom of the screen. */
  flat: boolean
}) {
  const over = game.step.type === 'result'
  const inHand = over ? undefined : game.hand.players.find((p) => p.id === player.id)
  const spots = positions(game)
  const up = toAct(game)?.id === player.id
  const won =
    game.step.type === 'result' &&
    game.step.awards.some((a) => !a.returned && a.winners.includes(player.id))
  const stack = inHand?.stack ?? player.stack
  const folded = inHand?.status === 'folded'
  const away = player.sittingOut || (over ? player.stack === 0 : !inHand)

  const note = away
    ? player.sittingOut
      ? 'Sitting out'
      : 'Out'
    : folded
      ? 'Folded'
      : inHand?.status === 'allin'
        ? 'All in'
        : inHand && inHand.committedThisStreet > 0
          ? `In ${shortChips(inHand.committedThisStreet)}`
          : null

  const name = <span className="min-w-0 truncate text-sm font-semibold">{player.name}</span>
  const chips = (
    <span className="text-sm tabular-nums">
      {shortChips(stack)}
      <span className="sr-only"> chips</span>
    </span>
  )
  const status = (
    <span
      className={cn(
        'min-w-0 truncate text-2xs tabular-nums',
        up ? 'text-primary-foreground/70' : 'text-muted-foreground',
      )}
    >
      {note}
    </span>
  )
  const badges = !over && (
    <>
      {spots.dealer === player.id && <Spot label="Dealer" short="D" solid />}
      {spots.small === player.id && <Spot label="Small blind" short="SB" />}
      {spots.big === player.id && <Spot label="Big blind" short="BB" />}
    </>
  )

  return (
    <div
      aria-current={up || undefined}
      className={cn(
        'flex flex-col items-center rounded-2xl border px-1.5 text-center transition-colors duration-300',
        flat ? 'py-1.5' : 'py-2 short:py-1',
        up
          ? 'border-primary bg-primary text-primary-foreground'
          : won
            ? 'border-pip/60 bg-pip/15'
            : 'border-foreground/10 bg-foreground/[0.03]',
        (folded || away) && 'opacity-40',
      )}
    >
      {/* Two lines along the top and bottom, where height is the middle's; four
          down the sides, where width is. The lines hold their height when empty,
          so the seats keep still as chips go in. */}
      {flat ? (
        <>
          <span className="flex max-w-full items-center gap-1.5">
            {name}
            {badges}
          </span>
          <span className="flex max-w-full items-baseline gap-1.5">
            {chips}
            {status}
          </span>
        </>
      ) : (
        <>
          <span className="flex max-w-full">{name}</span>
          {chips}
          <span className="flex min-h-4 max-w-full">{status}</span>
          <span className="flex min-h-4 items-center gap-1">{badges}</span>
        </>
      )}
    </div>
  )
}

function Spot({ label, short, solid }: { label: string; short: string; solid?: boolean }) {
  return (
    <abbr
      title={label}
      className={cn(
        'rounded-full px-1.5 text-3xs font-bold no-underline',
        solid ? 'bg-pip text-felt' : 'bg-current/15',
      )}
    >
      {short}
    </abbr>
  )
}
