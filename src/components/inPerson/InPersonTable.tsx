'use client'

// The phone in the middle of the table (docs/in-person.md).
//
// Everybody's name sits along the edge of the screen on the side they are
// sitting, and the middle says one thing at a time, as big as it will go: deal,
// whose turn, turn the flop over, who won. The middle turns to face the person it
// is talking to, because most of the people looking at a phone on a table are
// looking at it from the wrong side. A computer stands up and everybody looks at
// it the same way round, so there it never turns.
//
// **It is always landscape.** The installed app and the store app are pinned
// upright, and an iPhone gives a web page no way to ask, so on an upright
// screen the whole table is drawn a quarter turn round (`STAGE`). Turn the
// phone and it is simply the right way up. Because of that, nothing in here may
// use `sm:`/`md:`: those measure the screen, not the table. Container queries.

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Menu, Undo2 } from 'lucide-react'
import { Splash } from '@/components/Splash'
import { DialogStage } from '@/components/ui/dialog'
import { trackOnce } from '@/lib/analytics'
import {
  around,
  blindsDueAt,
  EDGE_ANGLE,
  type LiveGame,
  type LivePlayer,
  nextHand,
  positions,
  toAct,
} from '@/lib/inPerson/game'
import { sound } from '@/lib/sound'
import { useHydrated } from '@/lib/useHydrated'
import { shortChips } from '@/lib/useMoney'
import { useIsComputer } from '@/lib/useMediaQuery'
import { useWakeLock } from '@/lib/useWakeLock'
import { cn } from '@/lib/utils'
import { useInPerson } from '@/store/inPerson'
import { StepPanel } from './StepPanel'
import { TableMenu } from './TableMenu'

const SETUP = '/game/in-person'

/** The table's own screen: the viewport, or the viewport on its side. */
const STAGE =
  'fixed overflow-hidden landscape:inset-0 portrait:top-0 portrait:left-full portrait:h-[100dvw] portrait:w-[100dvh] portrait:origin-top-left portrait:rotate-90'
/** The notch and the home bar, on whichever of the table's edges they land. */
const SAFE =
  'landscape:pt-[env(safe-area-inset-top)] landscape:pr-[env(safe-area-inset-right)] landscape:pb-[env(safe-area-inset-bottom)] landscape:pl-[env(safe-area-inset-left)] portrait:pt-[env(safe-area-inset-right)] portrait:pr-[env(safe-area-inset-bottom)] portrait:pb-[env(safe-area-inset-left)] portrait:pl-[env(safe-area-inset-top)]'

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
  const stage = useRef<HTMLDivElement>(null)
  const computer = useIsComputer()
  useWakeLock()

  const sides = around(game.players)
  // The dealer has the job whenever nobody is betting: dealing, turning cards,
  // pushing the pot.
  const talkingTo = toAct(game)?.id ?? game.dealerId
  const edges = ['bottom', 'left', 'top', 'right'] as const
  const turns = facing && !computer
  const edge = (turns && edges.find((e) => sides[e].some((p) => p.id === talkingTo))) || 'bottom'
  const sideways = edge === 'left' || edge === 'right'

  const deal = () => {
    sound.play('deal')
    if (game.handNumber === 9) trackOnce('in-person-ten-hands')
    play((g) => nextHand(g, Date.now()))
  }

  return (
    <DialogStage value={stage}>
      <div ref={stage} data-stage className={STAGE}>
        <div className={cn('size-full', SAFE)}>
          <div className="@container/table mx-auto flex size-full max-w-6xl flex-col gap-2 p-2">
            <div className="flex shrink-0 items-center gap-2">
              <Corner>
                <BarButton label="Leave" onClick={() => router.push(SETUP)}>
                  <ChevronLeft className="size-5" />
                </BarButton>
              </Corner>
              <Edge game={game} players={sides.top} />
              <Corner end>
                <BarButton label="Undo" disabled={past.length === 0} onClick={undo}>
                  <Undo2 className="size-5" />
                </BarButton>
                <BarButton label="Menu" onClick={() => setMenuOpen(true)}>
                  <Menu className="size-5" />
                </BarButton>
              </Corner>
            </div>
            <div className="flex min-h-0 flex-1 gap-2">
              <Edge game={game} players={sides.left} upright />
              {/* The card holds still and what is on it turns to face whoever
                    it is talking to. A quarter turn swaps its width and height,
                    so side on it still fills the card, laid out tall instead of
                    wide. Keyed by the edge, so each turn plays the twist once;
                    only transform and opacity move, which is what keeps it
                    quick on a phone. */}
              <div className="relative min-w-0 flex-1 overflow-hidden rounded-[2rem] border border-foreground/10 bg-foreground/[0.03] [container-type:size]">
                <main
                  key={edge}
                  style={{
                    rotate: `${EDGE_ANGLE[edge]}deg`,
                    width: sideways ? '100cqh' : '100cqw',
                    height: sideways ? '100cqw' : '100cqh',
                  }}
                  className={cn(
                    '@container/card absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col',
                    turns &&
                      'animate-in duration-200 ease-out fade-in-0 -spin-in-30 motion-reduce:animate-none',
                  )}
                >
                  {/* Only scrolls when it has to (big text), and keyed by the
                      moment so the next step starts from its top. */}
                  <div
                    key={moment(game)}
                    className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-1 @[40rem]/table:px-4 @[40rem]/table:py-2 [scrollbar-width:none]"
                  >
                    <div className="mx-auto my-auto w-full max-w-4xl">
                      <StepPanel game={game} onDeal={deal} onPlayers={() => setMenuOpen(true)} />
                    </div>
                  </div>
                </main>
              </div>
              <Edge game={game} players={sides.right} upright />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Corner>
                <Blinds game={game} />
              </Corner>
              <Edge game={game} players={[...sides.bottom].reverse()} />
              <Corner />
            </div>
          </div>
        </div>
        <TableMenu game={game} open={menuOpen} onOpenChange={setMenuOpen} />
      </div>
    </DialogStage>
  )
}

/** One value per thing the phone says, so half-made answers never carry over. */
function moment({ handNumber, shown, hand, step }: LiveGame): string {
  const pot = step.type === 'showdown' ? step.pot : ''
  return [handNumber, step.type, shown, hand.actions.length, pot].join('-')
}

/** The four corners, all one width so the seats between them stay centred. */
function Corner({ end, children }: { end?: boolean; children?: React.ReactNode }) {
  return (
    <div className={cn('flex w-20 shrink-0 items-center @[40rem]:w-24', end && 'justify-end')}>
      {children}
    </div>
  )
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
      onClick={() => {
        sound.play('tap')
        onClick()
      }}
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
    <span className="flex flex-col pl-2 leading-tight">
      <span className="text-sm font-semibold tabular-nums">
        <span className="sr-only">Blinds </span>
        {shortChips(game.hand.smallBlind)}/{shortChips(game.hand.bigBlind)}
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
        'flex justify-around gap-2',
        upright ? 'w-20 shrink-0 flex-col @[40rem]:w-24' : 'min-w-0 flex-1',
      )}
    >
      {players.map((p) => (
        <li key={p.id} className={cn('min-w-0', !upright && 'max-w-44 flex-1')}>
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
        flat ? 'py-1.5' : 'py-2',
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
