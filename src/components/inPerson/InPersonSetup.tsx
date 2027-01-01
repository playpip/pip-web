'use client'

// Setting up a game in person: who is playing, in the order they are sitting,
// and three choices about how it goes. No profile needed: whoever's phone this
// is might only be here for tonight.
//
// On a phone it is one column with Play at the end. On a desktop the questions
// stand at the left and the table they make stands beside them, with Play under
// it, and a code to carry on with a phone instead.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useRouter } from 'next/navigation'
import { ChevronRight, Plus, X } from 'lucide-react'
import { PageShell } from '@/components/PageShell'
import { QrCode } from '@/components/QrCode'
import { Segmented } from '@/components/ui/segmented'
import { SITE_URL } from '@/config/site'
import { trackOnce } from '@/lib/analytics'
import { around, type LiveSetup, MAX_PLAYERS, MIN_PLAYERS, newGame } from '@/lib/inPerson/game'
import { sound } from '@/lib/sound'
import { useHydrated } from '@/lib/useHydrated'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { formatChips } from '@/lib/useMoney'
import { cn } from '@/lib/utils'
import { useInPerson } from '@/store/inPerson'
import { useProfile } from '@/store/profile'

const SETUP = '/game/in-person'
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
      <div className="@container flex w-full flex-col gap-6 lg:gap-8">
        <header className="px-1">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Play in person</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            You bring the people and a deck of cards. Put{' '}
            <span className="lg:hidden">your phone in the middle</span>
            <span className="hidden lg:inline">this screen where everyone can see it</span>. It
            tells you whose turn it is, what the bets are, and what to do next.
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
  const wide = useMediaQuery('(min-width: 1024px)')
  const list = useRef<HTMLUListElement>(null)

  if (game && !starting) {
    return (
      <div className="flex w-full max-w-xl flex-col gap-3 rounded-3xl border border-foreground/10 bg-foreground/[0.03] p-5">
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

  const add = () => {
    // Flushed, so the new row is there to be typed in. Not on a phone, where
    // focus throws the keyboard up over the form.
    flushSync(() => {
      setNames([...names, { key: nextKey, name: '' }])
      setNextKey(nextKey + 1)
    })
    if (wide) list.current?.querySelector<HTMLInputElement>('li:last-child input')?.focus()
  }

  /** Enter goes down the list and adds a row at the end, so a table is typed in one go. */
  const nextName = (i: number) => {
    if (i < names.length - 1) list.current?.querySelectorAll('input')[i + 1]?.focus()
    else if (names[i].name.trim() && names.length < MAX_PLAYERS) add()
  }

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
      // Side by side by the room there is in rem, so big text gets one column.
      className="flex flex-col gap-6 lg:gap-8 lg:@[40rem]:flex-row lg:@[40rem]:items-start"
      onSubmit={(e) => {
        e.preventDefault()
        begin()
      }}
    >
      <div className="@container min-w-0 lg:@[40rem]:flex-1">
        <div className="flex flex-col gap-6 lg:gap-8">
          <Field
            label="Who’s playing"
            hint="Clockwise, in the order you’re sitting. First name deals."
          >
            <ul ref={list} className="flex flex-col gap-2">
              {names.map(({ key, name }, i) => (
                <li key={key} className="flex items-center gap-2">
                  <input
                    value={name}
                    onChange={(e) =>
                      setNames(
                        names.map((n) => (n.key === key ? { key, name: e.target.value } : n)),
                      )
                    }
                    onKeyDown={(e) => {
                      if (!wide || e.key !== 'Enter' || e.nativeEvent.isComposing) return
                      e.preventDefault()
                      nextName(i)
                    }}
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
                  add()
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-foreground/15 py-2.5 text-sm font-medium text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
              >
                <Plus className="size-4" /> Add a player
              </button>
            )}
          </Field>

          <div className="grid grid-cols-1 gap-6 lg:gap-8 lg:@[36rem]:grid-cols-2">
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
          </div>
        </div>
      </div>

      <aside className="flex flex-col gap-3 lg:gap-4 lg:@[40rem]:sticky lg:@[40rem]:top-6 lg:@[40rem]:w-80 lg:@[40rem]:shrink-0 lg:@[56rem]:w-96">
        <div className="flex flex-col gap-3 lg:gap-4 lg:rounded-3xl lg:border lg:border-foreground/10 lg:bg-foreground/[0.03] lg:p-5">
          <TablePreview names={names} />
          <button
            type="submit"
            disabled={!enough}
            className="rounded-2xl bg-primary py-4 text-lg font-semibold text-primary-foreground shadow-lg shadow-black/20 transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-40 lg:py-3.5 lg:text-base"
          >
            {enough ? 'Play' : 'Add two names to play'}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            The names stay on this {wide ? 'device' : 'phone'}.
          </p>
        </div>
        {wide && <OnAPhone />}
      </aside>
    </form>
  )
}

type Row = { key: number; name: string }

/**
 * The table being made, on a desktop: everybody where the game will put them,
 * so the order can be checked against the room before anybody is dealt in. A
 * row nobody has filled is an empty chair.
 */
function TablePreview({ names }: { names: Row[] }) {
  const sides = around(names)
  const dealer = names.find((n) => n.name.trim())?.key
  const edge = (seats: Row[], upright = false) => (
    <ul
      className={cn(
        'flex items-center justify-around gap-1.5',
        upright ? 'w-16 shrink-0 flex-col' : 'min-h-8',
      )}
    >
      {seats.map(({ key, name }) => (
        <li
          key={key}
          className={cn(
            'flex h-8 min-w-0 items-center justify-center gap-1 rounded-xl border px-2 text-xs font-medium',
            upright ? 'w-full' : 'max-w-28 flex-1',
            name.trim()
              ? 'border-foreground/10 bg-foreground/[0.06]'
              : 'border-dashed border-foreground/15',
          )}
        >
          <span className="truncate">{name.trim()}</span>
          {key === dealer && (
            <span className="shrink-0 rounded-full bg-pip px-1.5 text-3xs font-bold text-felt">
              D
            </span>
          )}
        </li>
      ))}
    </ul>
  )
  return (
    // The list beside it says the same thing in words.
    <div aria-hidden className="hidden flex-col gap-1.5 lg:flex">
      {edge(sides.top)}
      <div className="flex min-h-32 gap-1.5">
        {sides.left.length > 0 && edge(sides.left, true)}
        <div className="grid flex-1 place-items-center rounded-3xl border border-foreground/10 bg-foreground/[0.03] text-sm text-muted-foreground">
          This screen
        </div>
        {sides.right.length > 0 && edge(sides.right, true)}
      </div>
      {edge(sides.bottom.toReversed())}
    </div>
  )
}

/** The table is made for a phone lying in the middle, so a desktop offers one. */
function OnAPhone() {
  return (
    <div className="flex items-center gap-4 rounded-3xl border border-foreground/10 bg-foreground/[0.03] p-4">
      <div className="shrink-0">
        <QrCode value={`${SITE_URL}${SETUP}`} size={80} alt="Scan to open this on a phone" />
      </div>
      <div className="min-w-0">
        <h2 className="font-semibold">Rather use a phone?</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Scan this to set it up there, then put it in the middle of the table.
        </p>
      </div>
    </div>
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
      <h2 className="px-1 font-semibold">{label}</h2>
      {hint && <p className="mt-0.5 px-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="@container mt-2.5">{children}</div>
    </section>
  )
}
