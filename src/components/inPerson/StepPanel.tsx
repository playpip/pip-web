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
    <Panel>
      <Eyebrow>Hand {game.handNumber}</Eyebrow>
      <Big>{`${nameOf(game, dealer)} deals`}</Big>
      <ul className="flex w-full flex-col gap-2 text-base text-muted-foreground">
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
      <Press onClick={() => move('deal', dealt)}>Cards are out</Press>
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

  return (
    <Panel>
      <div className={cn(sizing && 'short:hidden')}>
        <Pot game={game} />
      </div>
      <div className={cn('w-full', sizing && 'short:hidden')}>
        <Big>{player.name}</Big>
      </div>
      {sizing ? (
        <Sizer game={game} legal={legal} onBack={() => setSizing(false)} />
      ) : (
        <>
          <p className="min-h-6 text-base text-muted-foreground">
            <LastMove game={game} />
          </p>
          <div className="flex w-full flex-col gap-2 short:flex-row">
            {legal.canCheck ? (
              <Press onClick={() => take('check')}>Check</Press>
            ) : (
              <Press onClick={() => take('call')}>
                {callsAllIn ? 'Call all in' : 'Call'} {formatChips(legal.callAmount)}
              </Press>
            )}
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
        </>
      )}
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
  { label: '½ pot', fraction: 0.5 },
  { label: 'Pot', fraction: 1 },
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
    <div className="flex w-full flex-col gap-3 short:gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <Nudge label="Less" onClick={() => settle(to - game.hand.bigBlind)} disabled={to <= min}>
          <Minus className="size-6" />
        </Nudge>
        <span className="order-first min-w-0 basis-full text-3xl font-semibold tabular-nums tracking-tight @[10rem]:order-none @[10rem]:basis-auto md:text-4xl">
          {formatChips(to)}
        </span>
        <Nudge label="More" onClick={() => settle(to + game.hand.bigBlind)} disabled={allIn}>
          <Plus className="size-6" />
        </Nudge>
      </div>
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
          className="h-8 w-full accent-foreground"
        />
      )}
      <div className="flex gap-1.5">
        {PRESETS.map(({ label, fraction }) => (
          <Preset key={label} onClick={() => settle(presetRaiseTo(game.hand, legal, fraction))}>
            {label}
          </Preset>
        ))}
        <Preset onClick={() => setTo(max)}>All in</Preset>
      </div>
      <div className="flex flex-col gap-2 short:flex-row-reverse">
        <Press onClick={() => move(allIn ? 'allin' : type, (g) => act(g, { type, amount: to }))}>
          {allIn ? 'All in' : verb} {formatChips(to)}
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
    </div>
  )
}

const STREETS = { 0: 'flop', 3: 'turn', 4: 'river' } as const

function Board({ game, count }: { game: LiveGame; count: 1 | 3 }) {
  const move = useMove()
  const street = STREETS[game.shown as keyof typeof STREETS]
  return (
    <Panel>
      <Pot game={game} />
      <Big>{`Deal the ${street}`}</Big>
      <Slots shown={game.shown} next={count} />
      <p className="text-base text-muted-foreground">
        {runningOut(game) && game.shown === 0 && 'Betting is over. Turn your hands face up. '}
        Burn one card, then <Strong>{count === 3 ? 'three' : 'one'} face up</Strong>.
      </p>
      <Press onClick={() => move('turn', dealt)}>Done</Press>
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
    <Panel>
      <Eyebrow>
        {label} <span className="text-foreground">{formatChips(amount)}</span>
      </Eyebrow>
      <Big>Who won?</Big>
      <p className="text-base text-muted-foreground short:hidden">
        {firstQuestion ? 'Best five cards of seven. ' : 'Of these players. '}
        Tap two to split it.
      </p>
      <div className="flex w-full flex-col gap-2 short:grid short:grid-cols-3">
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
                'w-full truncate rounded-2xl border px-3 py-3 short:py-2 text-lg font-semibold transition active:scale-[0.98]',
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
      {/* Stays in sight when a full table is in the pot and the list scrolls. */}
      <div className="sticky bottom-0 w-full rounded-2xl bg-background">
        <Press disabled={picked.length === 0} onClick={() => move('win', (g) => award(g, picked))}>
          {picked.length > 1 ? 'Split it' : 'Won it'}
        </Press>
      </div>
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
      <Panel>
        <Eyebrow>
          After {game.handNumber} {game.handNumber === 1 ? 'hand' : 'hands'}
        </Eyebrow>
        <Big>{`${champion.name} wins`}</Big>
        <p className="text-base text-muted-foreground">
          All {formatChips(champion.stack)} chips. Somebody else can shuffle.
        </p>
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
    <Panel>
      <Eyebrow>Hand {game.handNumber}</Eyebrow>
      {won.map((a, i) => (
        <div key={i}>
          <Big>{names(a.winners)}</Big>
          <p className="mt-1 text-xl font-medium tabular-nums text-muted-foreground">
            {a.winners.length > 1 ? 'split' : 'wins'} {formatChips(a.amount)}
          </p>
        </div>
      ))}
      {(back.length > 0 || busted.length > 0) && (
        <p className="text-base text-muted-foreground">
          {back.map((a) => `${formatChips(a.amount)} back to ${names(a.winners)}. `)}
          {busted.length > 0 &&
            `${list(busted.map((p) => p.name))} ${busted.length > 1 ? 'are' : 'is'} out of chips.`}
        </p>
      )}
      {canDealNext(game) ? (
        <Press onClick={onDeal}>Next hand</Press>
      ) : (
        <p className="text-base text-muted-foreground">It takes two to deal the next hand.</p>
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

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div aria-live="polite" className="flex flex-col items-center gap-4 text-center short:gap-2">
      {children}
    </div>
  )
}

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
 * type is capped so the longest word fits the panel, which is narrow with
 * seats down both sides.
 */
function Big({ children }: { children: string }) {
  const longest = Math.max(4, ...children.split(' ').map((word) => word.length))
  return (
    <h1
      style={{ fontSize: `min(var(--big), ${Math.floor(165 / longest)}cqw)` }}
      className="w-full leading-[1.05] font-semibold tracking-tight text-balance [--big:2.25rem] [overflow-wrap:anywhere] md:[--big:3.75rem] short:[--big:1.75rem]"
    >
      {children}
    </h1>
  )
}

/** The pot, and how much of the board is out. */
function Pot({ game }: { game: LiveGame }) {
  return (
    <div className="flex flex-col items-center gap-2 short:flex-row short:gap-4">
      <Eyebrow>
        Pot{' '}
        <span className="text-xl font-semibold text-foreground">{formatChips(livePot(game))}</span>
      </Eyebrow>
      {game.step.type === 'act' && <Slots shown={game.shown} small />}
    </div>
  )
}

/** The five board cards as places: out, being turned over now, still to come. */
function Slots({ shown, next = 0, small }: { shown: number; next?: number; small?: boolean }) {
  return (
    <div
      role="img"
      aria-label={`${shown} of 5 board cards out`}
      className="flex w-full justify-center gap-1.5"
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn(
            'rounded-md border',
            small ? 'h-5 w-3.5 rounded-sm' : 'aspect-[5/7] min-w-0 max-w-10 flex-1 short:max-w-6',
            i < shown
              ? 'border-transparent bg-cardface/80'
              : i < shown + next
                ? 'border-pip bg-pip/25'
                : 'border-foreground/15',
          )}
        />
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
        'w-full rounded-2xl px-3 text-xl font-semibold tabular-nums transition active:scale-[0.97] disabled:opacity-30',
        quiet
          ? 'bg-foreground/[0.07] py-3.5 hover:bg-foreground/[0.12] short:py-2.5'
          : 'bg-primary py-4 text-primary-foreground hover:bg-primary/90 short:py-2.5',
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
      className="grid size-12 shrink-0 place-items-center rounded-full bg-foreground/[0.07] transition hover:bg-foreground/[0.12] active:scale-95 disabled:opacity-30"
    >
      {children}
    </button>
  )
}

function Preset({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        sound.play('tap')
        onClick()
      }}
      className="flex-1 rounded-xl bg-foreground/[0.05] px-1 py-2.5 text-sm font-medium transition hover:bg-foreground/[0.1]"
    >
      {children}
    </button>
  )
}
