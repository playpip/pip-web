'use client'

// Setting up a game in person: who is playing, in the order they are sitting,
// and three choices about how it goes. No profile needed: whoever's phone this
// is might only be here for tonight.

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, Plus, X } from 'lucide-react'
import { PageShell } from '@/components/PageShell'
import { Segmented } from '@/components/ui/segmented'
import { trackOnce } from '@/lib/analytics'
import { type LiveSetup, MAX_PLAYERS, MIN_PLAYERS, newGame } from '@/lib/inPerson/game'
import { sound } from '@/lib/sound'
import { useHydrated } from '@/lib/useHydrated'
import { formatChips } from '@/lib/useMoney'
import { useInPerson } from '@/store/inPerson'
import { useProfile } from '@/store/profile'

const TABLE = '/game/in-person/table'

const STACKS = [1000, 2000, 5000, 10_000]
/** How many big blinds everybody starts with, which is how long it lasts. */
const DEPTHS = [
  { depth: 100, sub: 'Long' },
  { depth: 50, sub: 'Medium' },
  { depth: 25, sub: 'Quick' },
]
const RISES = [
  { value: 0, label: 'Never' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
  { value: 20, label: '20 min' },
]

export function InPersonSetup() {
  const router = useRouter()
  const hydrated = useHydrated()
  return (
    <PageShell leading="back" backLabel="Home" tabs={false} onBack={() => router.push('/game')}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight">Play in person</h1>
          <p className="mt-2 text-muted-foreground">
            You bring the people and a deck of cards. Put your phone in the middle. It tells you
            whose turn it is, what the bets are, and what to do next.
          </p>
        </header>
        {/* Mounted once the last set-up can be read, so the form starts from it. */}
        {hydrated && <SetupForm />}
      </div>
    </PageShell>
  )
}

function SetupForm() {
  const router = useRouter()
  const { setup: last, game, start, end } = useInPerson()
  const ownName = useProfile((s) => (s.created ? s.name : ''))
  const [names, setNames] = useState(() =>
    (last?.names ?? [ownName, '']).map((name, key) => ({ key, name })),
  )
  const [nextKey, setNextKey] = useState(names.length)
  const [stack, setStack] = useState(last?.stack ?? 1000)
  const [depth, setDepth] = useState(last ? last.stack / last.bigBlind : 50)
  const [raiseEvery, setRaiseEvery] = useState(last?.raiseEvery ?? 15)
  const [rebuys, setRebuys] = useState(last?.rebuys ?? true)
  // The game exists a moment before its table is on screen. Without this the
  // form gave way to "You have a game going" in between.
  const [starting, setStarting] = useState(false)

  if (game && !starting) {
    return (
      <div className="flex flex-col gap-3 rounded-3xl border border-foreground/10 bg-foreground/[0.03] p-5">
        <div>
          <h2 className="text-lg font-semibold">You have a game going</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Hand {game.handNumber}, with {game.players.map((p) => p.name).join(', ')}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            sound.play('tap')
            router.push(TABLE)
          }}
          className="flex items-center justify-center gap-1.5 rounded-2xl bg-primary py-3.5 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
        >
          Carry on <ChevronRight className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            sound.play('tap')
            end()
          }}
          className="rounded-2xl py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          End it and start another
        </button>
      </div>
    )
  }

  const blinds = (d: number) => ({ smallBlind: stack / d / 2, bigBlind: stack / d })

  // Only who has been typed in. An empty row is a row nobody filled, not a player.
  const playing = names.map((n) => n.name.trim()).filter(Boolean)
  const enough = playing.length >= MIN_PLAYERS

  const begin = () => {
    if (!enough || starting) return
    const setup: LiveSetup = {
      names: playing,
      stack,
      ...blinds(depth),
      raiseEvery,
      rebuys,
    }
    sound.play('deal')
    trackOnce('in-person-started')
    setStarting(true)
    start(newGame(setup, Date.now()))
    router.push(TABLE)
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        begin()
      }}
    >
      <Field label="Who’s playing" hint="Clockwise, in the order you’re sitting. First name deals.">
        <ul className="flex flex-col gap-2">
          {names.map(({ key, name }, i) => (
            <li key={key} className="flex items-center gap-2">
              <input
                value={name}
                onChange={(e) =>
                  setNames(names.map((n) => (n.key === key ? { key, name: e.target.value } : n)))
                }
                placeholder="Name"
                aria-label={`Player ${i + 1}`}
                maxLength={14}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                className="min-w-0 flex-1 rounded-xl border border-foreground/10 bg-foreground/[0.04] px-3.5 py-2.5 text-base outline-none transition placeholder:text-muted-foreground/60 focus:border-foreground/30"
              />
              <button
                type="button"
                disabled={names.length <= MIN_PLAYERS}
                onClick={() => {
                  sound.play('tap')
                  setNames(names.filter((n) => n.key !== key))
                }}
                aria-label={`Remove ${name || `player ${i + 1}`}`}
                className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        {names.length < MAX_PLAYERS && (
          <button
            type="button"
            onClick={() => {
              sound.play('tap')
              setNames([...names, { key: nextKey, name: '' }])
              setNextKey(nextKey + 1)
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-foreground/15 py-2.5 text-sm font-medium text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
          >
            <Plus className="size-4" /> Add a player
          </button>
        )}
      </Field>

      <Field label="Starting chips" hint="Pip counts them, so you don’t need real ones.">
        <Segmented
          wrap
          options={STACKS.map((value) => ({ value, label: formatChips(value) }))}
          value={stack}
          onPick={setStack}
        />
      </Field>

      <Field label="Blinds">
        <Segmented
          wrap
          options={DEPTHS.map(({ depth: d, sub }) => ({
            value: d,
            label: `${blinds(d).smallBlind}/${blinds(d).bigBlind}`,
            sub,
          }))}
          value={depth}
          onPick={setDepth}
        />
      </Field>

      <Field label="Blinds go up" hint="Every so often, so the game ends tonight.">
        <Segmented wrap options={RISES} value={raiseEvery} onPick={setRaiseEvery} />
      </Field>

      <Field label="Can people buy back in?">
        <Segmented
          wrap
          options={[
            { value: 1, label: 'Yes' },
            { value: 0, label: 'No' },
          ]}
          value={rebuys ? 1 : 0}
          onPick={(v) => setRebuys(v === 1)}
        />
      </Field>

      <button
        type="submit"
        disabled={!enough}
        className="rounded-2xl bg-primary py-4 text-lg font-semibold text-primary-foreground shadow-lg shadow-black/20 transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-40"
      >
        {enough ? 'Play' : 'Add two names to play'}
      </button>
      <p className="-mt-3 text-center text-xs text-muted-foreground">
        The names stay on this phone.
      </p>
    </form>
  )
}

function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <section>
      <h2 className="font-semibold">{label}</h2>
      {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      <div className="@container mt-2.5">{children}</div>
    </section>
  )
}
