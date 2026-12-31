'use client'

// The middle of the phone: one instruction, and the buttons that answer it.
// Read from across a table by somebody holding cards, so there is one big line
// and never two things to do at once.

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import {
  act,
  award,
  canDealNext,
  dealt,
  type LiveGame,
  liveLegal,
  livePot,
  nextDealer,
  positions,
  runningOut,
  toAct,
  winner,
} from '@/lib/inPerson/game'
import { CardBack } from '@/components/CardBack'
import { cardBackById } from '@/config/cardBacks'
import { useProfile } from '@/store/profile'
import { type LegalActions, presetRaiseTo } from '@/lib/poker/engine'
import { type Cue, sound } from '@/lib/sound'
import { formatChips } from '@/lib/useMoney'
import { cn } from '@/lib/utils'
import { useInPerson } from '@/store/inPerson'

const nameOf = (game: LiveGame, id: string) => game.players.find((p) => p.id === id)?.name ?? ''

/** "Ana", "Ana and Ben", "Ana, Ben and Cam". */
const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

/** Mounted afresh for each step by the table, which is what clears a half-made raise. */
export function StepPanel({
  game,
  onDeal,
  onPlayers,
}: {
  game: LiveGame
  onDeal: () => void
  onPlayers: () => void
}) {
  switch (game.step.type) {
    case 'deal':
      return <Deal game={game} />
    case 'act':
      return <Turn game={game} />
    case 'board':
      return <Board game={game} count={game.step.count} />
    case 'showdown':
      return <Showdown game={game} />
    case 'result':
      return <Result game={game} onDeal={onDeal} onPlayers={onPlayers} />
  }
}

function useMove() {
  const play = useInPerson((s) => s.play)
  return (cue: Cue, move: (game: LiveGame) => LiveGame) => {
    sound.play(cue)
    play(move)
  }
}

// --- the steps -------------------------------------------------------------

function Deal({ game }: { game: LiveGame }) {
  const move = useMove()
  const { dealer, small, big } = positions(game)
  const posted = (id: string) =>
    formatChips(game.hand.players.find((p) => p.id === id)?.committedThisHand ?? 0)
  // Cards go to the dealer's left first, which heads-up is the big blind.
  const first = dealer === small ? big : small
  return (
    <Panel
      say={
        <>
          <Eyebrow>Hand {game.handNumber}</Eyebrow>
          <Big>{`${nameOf(game, dealer)} deals`}</Big>
        </>
      }
    >
      <ul className="flex w-full flex-col gap-2 text-sm text-muted-foreground @[40rem]/table:text-base @[60rem]/table:text-xl">
        <li>
          Shuffle, then <Strong>two cards each</Strong>, face down. Start with {nameOf(game, first)}
          .
        </li>
        <li>
          Small blind: {nameOf(game, small)}, <Strong>{posted(small)}</Strong>
        </li>
        <li>
          Big blind: {nameOf(game, big)}, <Strong>{posted(big)}</Strong>
        </li>
      </ul>
      <Stuck>
        <Press onClick={() => move('deal', dealt)}>Cards are out</Press>
      </Stuck>
    </Panel>
  )
}

const CUES = { fold: 'fold', check: 'check', call: 'call' } as const

function Turn({ game }: { game: LiveGame }) {
  const move = useMove()
  const [sizing, setSizing] = useState(false)
  const player = toAct(game)
  const legal = liveLegal(game)
  if (!player || !legal) return null

  const take = (type: keyof typeof CUES) => move(CUES[type], (g) => act(g, { type }))
  const callsAllIn = legal.canCall && legal.callAmount >= player.stack
  const aggressive = legal.canBet ? 'Bet' : 'Raise'

  if (sizing) return <Sizer game={game} legal={legal} onBack={() => setSizing(false)} />

  return (
    <Panel
      say={
        <>
          <Pot game={game} />
          <Big>{player.name}</Big>
          <p className="text-sm text-muted-foreground @[40rem]/table:text-base @[60rem]/table:text-xl">
            <LastMove game={game} />
          </p>
        </>
      }
    >
      {legal.canCheck ? (
        <Press onClick={() => take('check')}>Check</Press>
      ) : (
        <Press onClick={() => take('call')}>
          {callsAllIn ? 'Call all in' : 'Call'} {formatChips(legal.callAmount)}
        </Press>
      )}
      <div className="flex w-full flex-col gap-2 @[12rem]/card:flex-row">
        {(legal.canBet || legal.canRaise) && (
          <Press
            quiet
            onClick={() => {
              sound.play('tap')
              setSizing(true)
            }}
          >
            {aggressive}
          </Press>
        )}
        {/* Folding when it is free is never the move, so it is not offered. */}
        {!legal.canCheck && (
          <Press quiet onClick={() => take('fold')}>
            Fold
          </Press>
        )}
      </div>
    </Panel>
  )
}

/** Why it costs what it does: the bet being faced, or that there is none. */
function LastMove({ game }: { game: LiveGame }) {
  const { actions, street, currentBet } = game.hand
  const raise = actions.findLast(
    (a) => a.street === street && (a.type === 'bet' || a.type === 'raise'),
  )
  if (raise) {
    const did = raise.type === 'bet' ? 'bet' : 'raised to'
    return `${nameOf(game, raise.playerId)} ${did} ${formatChips(raise.to)}`
  }
  if (currentBet > 0) return `Big blind is ${formatChips(currentBet)}`
  return 'No bet yet'
}

const PRESETS = [
  { label: '½ pot', short: '½', fraction: 0.5 },
  { label: 'Pot', short: 'Pot', fraction: 1 },
] as const

function Sizer({
  game,
  legal,
  onBack,
}: {
  game: LiveGame
  legal: LegalActions
  onBack: () => void
}) {
  const move = useMove()
  const { minRaiseTo: min, maxRaiseTo: max } = legal
  const [to, setTo] = useState(min)
  // Round numbers: people say "a hundred and twenty", never "a hundred and
  // seventeen". The ends are exact, whatever they are.
  const unit = game.hand.smallBlind
  const settle = (n: number) => {
    const round = Math.round(n / unit) * unit
    setTo(Math.max(min, Math.min(max, round)))
  }
  const allIn = to >= max
  const type = legal.canBet ? 'bet' : 'raise'
  const verb = legal.canBet ? 'Bet' : 'Raise to'

  return (
    <Panel
      say={
        <>
          <Eyebrow>
            {toAct(game)?.name} · {legal.canBet ? 'bet' : 'raise to'}
          </Eyebrow>
          <div className="flex w-full flex-wrap items-center justify-between gap-1">
            <Nudge
              label="Less"
              onClick={() => settle(to - game.hand.bigBlind)}
              disabled={to <= min}
            >
              <Minus className="size-6" />
            </Nudge>
            <span className="order-first min-w-0 basis-full text-3xl @[10rem]/say:order-none @[10rem]/say:basis-auto font-semibold tabular-nums tracking-tight @[60rem]/table:text-6xl">
              {formatChips(to)}
            </span>
            <Nudge label="More" onClick={() => settle(to + game.hand.bigBlind)} disabled={allIn}>
              <Plus className="size-6" />
            </Nudge>
          </div>
        </>
      }
    >
      {max > min && (
        <input
          type="range"
          min={min}
          max={max}
          value={to}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (n >= max) setTo(max)
            else settle(n)
          }}
          aria-label={verb}
          aria-valuetext={allIn ? 'All in' : formatChips(to)}
          // Dragged along a table that may be drawn on its side, so the browser
          // must not read the drag as a scroll.
          className="h-5 w-full touch-none @[40rem]/table:h-8 accent-foreground"
        />
      )}
      <div className="flex w-full gap-1.5">
        {PRESETS.map(({ label, short, fraction }) => (
          <Preset key={label} onClick={() => settle(presetRaiseTo(game.hand, legal, fraction))}>
            <Fit label={label} short={short} />
          </Preset>
        ))}
        <Preset onClick={() => setTo(max)}>
          <Fit label="All in" short="Max" />
        </Preset>
      </div>
      <div className="flex w-full flex-col gap-2 @[12rem]/card:flex-row-reverse">
        <Press onClick={() => move(allIn ? 'allin' : type, (g) => act(g, { type, amount: to }))}>
          {allIn ? 'All in' : legal.canBet ? 'Bet' : 'Raise'}
        </Press>
        <Press
          quiet
          onClick={() => {
            sound.play('tap')
            onBack()
          }}
        >
          Back
        </Press>
      </div>
    </Panel>
  )
}

const STREETS = { 0: 'flop', 3: 'turn', 4: 'river' } as const

function Board({ game, count }: { game: LiveGame; count: 1 | 3 }) {
  const move = useMove()
  const street = STREETS[game.shown as keyof typeof STREETS]
  return (
    <Panel
      say={
        <>
          <Pot game={game} />
          <Big>{`Deal the ${street}`}</Big>
        </>
      }
    >
      <Slots shown={game.shown} next={count} />
      <p className="text-sm leading-tight text-muted-foreground @[40rem]/table:text-base @[60rem]/table:text-xl">
        {runningOut(game) && game.shown === 0 && 'Betting is over. Turn your hands face up. '}
        Burn one card, then <Strong>{count === 3 ? 'three' : 'one'} face up</Strong>.
      </p>
      <Stuck>
        <Press onClick={() => move('turn', dealt)}>Done</Press>
      </Stuck>
    </Panel>
  )
}

function Showdown({ game }: { game: LiveGame }) {
  const move = useMove()
  const [picked, setPicked] = useState<string[]>([])
  if (game.step.type !== 'showdown') return null
  const { pot, awards } = game.step
  const { amount, eligible } = game.hand.pots[pot]
  // A pot nobody could contest was never a question, so it is not a side pot.
  const contested = game.hand.pots.filter((p) => p.eligible.length > 1).length
  const label = contested === 1 ? 'Pot' : pot === 0 ? 'Main pot' : 'Side pot'
  const firstQuestion = awards.every((a) => a.returned)

  return (
    <Panel
      say={
        <>
          <Eyebrow>
            {label} <span className="text-foreground">{formatChips(amount)}</span>
          </Eyebrow>
          <Big>Who won?</Big>
          <p className="text-sm text-muted-foreground @[40rem]/table:text-base @[60rem]/table:text-xl">
            {firstQuestion ? 'Best five cards of seven. ' : 'Of these players. '}
            Tap two to split it.
          </p>
        </>
      }
    >
      <div className="grid w-full grid-cols-1 gap-2 @[12rem]/card:grid-cols-2">
        {eligible.map((id) => {
          const on = picked.includes(id)
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                sound.play('tap')
                setPicked(on ? picked.filter((p) => p !== id) : [...picked, id])
              }}
              className={cn(
                'w-full truncate rounded-2xl border px-3 py-3 text-lg font-semibold transition active:scale-[0.98]',
                on
                  ? 'border-pip bg-pip/20'
                  : 'border-foreground/10 bg-foreground/[0.05] hover:bg-foreground/[0.09]',
              )}
            >
              {nameOf(game, id)}
            </button>
          )
        })}
      </div>
      <Stuck>
        <Press disabled={picked.length === 0} onClick={() => move('win', (g) => award(g, picked))}>
          {picked.length > 1 ? 'Split it' : 'Won it'}
        </Press>
      </Stuck>
    </Panel>
  )
}

function Result({
  game,
  onDeal,
  onPlayers,
}: {
  game: LiveGame
  onDeal: () => void
  onPlayers: () => void
}) {
  const end = useInPerson((s) => s.end)
  if (game.step.type !== 'result') return null
  const champion = winner(game)
  const won = game.step.awards.filter((a) => !a.returned)
  const back = game.step.awards.filter((a) => a.returned)
  const names = (ids: string[]) => list(ids.map((id) => nameOf(game, id)))
  const busted = game.players.filter(
    (p) => p.stack === 0 && game.hand.players.some((h) => h.id === p.id),
  )

  if (champion) {
    return (
      <Panel
        say={
          <>
            <Eyebrow>
              After {game.handNumber} {game.handNumber === 1 ? 'hand' : 'hands'}
            </Eyebrow>
            <Big>{`${champion.name} wins`}</Big>
            <p className="text-sm text-muted-foreground @[40rem]/table:text-base @[60rem]/table:text-xl">
              All {formatChips(champion.stack)} chips. Somebody else can shuffle.
            </p>
          </>
        }
      >
        {game.setup.rebuys && (
          <Press quiet onClick={onPlayers}>
            Buy back in
          </Press>
        )}
        <Press
          onClick={() => {
            sound.play('tap')
            end()
          }}
        >
          New game
        </Press>
      </Panel>
    )
  }

  return (
    <Panel
      say={
        <>
          <Eyebrow>Hand {game.handNumber}</Eyebrow>
          {won.map((a, i) => (
            <div key={i}>
              <Big>{names(a.winners)}</Big>
              <p className="mt-1 text-xl font-medium tabular-nums text-muted-foreground">
                {a.winners.length > 1 ? 'split' : 'wins'} {formatChips(a.amount)}
              </p>
            </div>
          ))}
        </>
      }
    >
      {(back.length > 0 || busted.length > 0) && (
        <p className="text-sm text-muted-foreground @[40rem]/table:text-base @[60rem]/table:text-xl">
          {back.map((a) => `${formatChips(a.amount)} back to ${names(a.winners)}. `)}
          {busted.length > 0 &&
            `${list(busted.map((p) => p.name))} ${busted.length > 1 ? 'are' : 'is'} out of chips.`}
        </p>
      )}
      {canDealNext(game) ? (
        <Press onClick={onDeal}>Next hand</Press>
      ) : (
        <p className="text-sm text-muted-foreground @[40rem]/table:text-base @[60rem]/table:text-xl">
          It takes two to deal the next hand.
        </p>
      )}
      <Press quiet onClick={onPlayers}>
        {busted.length > 0 && game.setup.rebuys ? 'Buy back in' : 'Players'}
      </Press>
      {canDealNext(game) && (
        <p className="text-sm text-muted-foreground">{nextDealer(game).name} deals next</p>
      )}
    </Panel>
  )
}

// --- the parts -------------------------------------------------------------

/**
 * What it says on the left, what you do about it on the right: a screen on its
 * side is short, and this is the shape that leaves both of them big. Turned to
 * face somebody at the end of the phone it is tall and narrow, so one goes above
 * the other.
 */
function Panel({ say, children }: { say: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-3 @[12rem]/card:gap-6 @[20rem]/card:grid-cols-2 @[20rem]/card:gap-3 text-center [--big:2rem] @[40rem]/table:gap-5 @[40rem]/table:[--big:3.5rem] @[60rem]/table:gap-10 @[60rem]/table:[--big:6rem]">
      <div aria-live="polite" className="@container/say flex min-w-0 flex-col items-center gap-2">
        {say}
      </div>
      <div className="flex min-w-0 flex-col items-center gap-2">{children}</div>
    </div>
  )
}

/** Keeps the one button that moves things on in sight when the rest has to scroll. */
const Stuck = ({ children }: { children: React.ReactNode }) => (
  <div className="sticky bottom-0 w-full rounded-2xl bg-background">{children}</div>
)

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm font-medium whitespace-nowrap tabular-nums text-muted-foreground">
    {children}
  </p>
)

const Strong = ({ children }: { children: React.ReactNode }) => (
  <strong className="font-semibold tabular-nums text-foreground">{children}</strong>
)

/**
 * The one big line. A long name gets smaller rather than breaking in half: the
 * type is capped so the longest word fits its half of the panel.
 */
function Big({ children }: { children: string }) {
  const longest = Math.max(4, ...children.split(' ').map((word) => word.length))
  return (
    <h1
      style={{ fontSize: `min(var(--big), ${Math.floor(165 / longest)}cqw)` }}
      className="w-full leading-[1.05] font-semibold tracking-tight text-balance [overflow-wrap:anywhere]"
    >
      {children}
    </h1>
  )
}

/** The pot, and how much of the board is out. */
function Pot({ game }: { game: LiveGame }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 @[40rem]/table:flex-col">
      <Eyebrow>
        Pot{' '}
        <span className="text-xl font-semibold text-foreground">{formatChips(livePot(game))}</span>
      </Eyebrow>
      {game.step.type === 'act' && <Slots shown={game.shown} small />}
    </div>
  )
}

/**
 * The five board cards: face down in the player's own card back until they are
 * out, then a plain face, because the phone never knows which card it is. The
 * ones to turn over now are ringed.
 */
function Slots({ shown, next = 0, small }: { shown: number; next?: number; small?: boolean }) {
  const back = cardBackById(useProfile((s) => s.cardBack))
  return (
    <div
      role="img"
      aria-label={`${shown} of 5 board cards out`}
      className={cn('flex justify-center gap-1 @[40rem]/table:gap-1.5', !small && 'w-full')}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn(
            'overflow-hidden',
            small
              ? 'h-[1.05rem] w-3 rounded-[0.15rem] @[40rem]/table:h-6 @[40rem]/table:w-4'
              : 'aspect-[5/7] min-w-0 max-w-[min(1.75rem,6cqh)] flex-1 rounded-[0.15rem] @[40rem]/table:rounded-md @[40rem]/table:max-w-12',
            i < shown && 'bg-cardface',
            next > 0 &&
              i >= shown &&
              i < shown + next &&
              'ring-2 ring-pip ring-offset-2 ring-offset-background',
            next > 0 && i >= shown + next && 'opacity-40',
          )}
        >
          {i >= shown && (
            <CardBack design={back} size="xs" className="size-full rounded-[inherit] shadow-none" />
          )}
        </span>
      ))}
    </div>
  )
}

function Press({
  children,
  onClick,
  quiet,
  disabled,
}: {
  children: React.ReactNode
  onClick: () => void
  quiet?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full rounded-2xl px-3 text-xl @[60rem]/table:text-3xl font-semibold tabular-nums transition active:scale-[0.97] disabled:opacity-30',
        quiet
          ? 'bg-foreground/[0.07] py-2.5 hover:bg-foreground/[0.12] @[40rem]/table:py-3.5 @[60rem]/table:py-6'
          : 'bg-primary py-3 text-primary-foreground hover:bg-primary/90 @[40rem]/table:py-4 @[60rem]/table:py-7',
      )}
    >
      {children}
    </button>
  )
}

function Nudge({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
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
      className="grid size-9 shrink-0 @[40rem]/table:size-12 place-items-center rounded-full bg-foreground/[0.07] transition hover:bg-foreground/[0.12] active:scale-95 disabled:opacity-30"
    >
      {children}
    </button>
  )
}

/** The plain words, or the short ones on a narrow card: a small phone or big text, side on. */
const Fit = ({ label, short }: { label: string; short: string }) => (
  <>
    <span className="@[12rem]/card:hidden">{short}</span>
    <span className="hidden @[12rem]/card:inline">{label}</span>
  </>
)

function Preset({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        sound.play('tap')
        onClick()
      }}
      className="flex-1 rounded-xl bg-foreground/[0.05] px-1 py-0.5 text-sm @[40rem]/table:py-2.5 font-medium transition hover:bg-foreground/[0.1]"
    >
      {children}
    </button>
  )
}
