'use client'

// Play Bots (Will, 2026-12-23): choose who sits down, by how well they play.
//
// One tap does one thing. **One-on-one**, a tap picks your opponent and the next
// tap swaps them; **Table**, a tap adds a chair and another takes it away.
//
// What you picked stands beside the roster on a desktop. A phone has no room for
// that, so there it is a sheet you can swipe away: One-on-one opens it on the face
// you tapped, and Table collects your picks in a slim bar whose button opens it
// (Will, 2026-12-23: the tray this replaced covered the roster and never closed).

import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown, ChevronRight, Lock, Star, X } from 'lucide-react'
import { SectionScreen } from './SectionScreen'
import { useRequireProfile } from './useRequireProfile'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Splash } from '@/components/Splash'
import { Segmented } from '@/components/ui/segmented'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import {
  BOTS_VENUE_ID,
  BOT_BOUNTIES,
  BOT_DEPTHS,
  BOT_LEVELS,
  BOT_SPEEDS,
  BOTS,
  type Bot,
  type BotTableSpec,
  botById,
  bountyChips,
  botLocked,
  botPrize,
  botRating,
  botsVenue,
  canBounty,
  isStandard,
  type LevelInfo,
  levelOf,
  MAX_BOTS,
  paceOf,
  STANDARD_RULES,
  stakeFor,
  stakesFor,
} from '@/config/bots'
import { type Character, characterById } from '@/config/cast'
import { membershipFor } from '@/config/membership'
import { type TableRules, tablePagePath } from '@/config/venues'
import { avatarCutoutUri } from '@/lib/avatar'
import { isProvisional, ratingOf } from '@/lib/rating'
import { ratingEnabled } from '@/lib/rating/local'
import { challengeOnOffer } from '@/lib/sitDown'
import { sound } from '@/lib/sound'
import { deviceId } from '@/lib/sync/client'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { useMoney } from '@/lib/useMoney'
import { useSpendableRoll } from '@/lib/useSpendableRoll'
import { cn } from '@/lib/utils'
import { useEntitlement } from '@/store/entitlement'
import { OpenTablePrompt } from '@/components/table/OpenTablePrompt'
import { loadTableSnapshot } from '@/store/game'
import { seatOrAsk } from '@/store/openTable'
import { useProfile } from '@/store/profile'

const HEADS_UP = 0
const TABLE = 1
const FRIENDLY = 0
const CHIPS = 1

const number = (n: number) => n.toLocaleString('en-GB')

/** Everything the roster and the panel both need to know about what is picked. */
interface Setup {
  mode: number
  picked: Bot[]
  /** A locked face the player tapped, shown in the panel in place of the picks. */
  peek: Bot | null
  spec: BotTableSpec
  setMode: (mode: number) => void
  setFriendly: (friendly: boolean) => void
  setBuyIn: (buyIn: number) => void
  /** Table settings are the membership's: false shows them with a padlock. */
  member: boolean
  setRules: (rules: Partial<TableRules>) => void
  remove: (bot: Bot) => void
  clear: () => void
  play: () => void
}

export function PlayBots() {
  const ready = useRequireProfile()
  const router = useRouter()
  const member = useEntitlement()
  const spendable = useSpendableRoll()
  const saved = useProfile((s) => s.botTable)
  const [ids, setIds] = useState<readonly string[]>(saved?.botIds ?? [])
  const [mode, setModeState] = useState(ids.length > 1 ? TABLE : HEADS_UP)
  const [peekId, setPeekId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  // `lg`, where the panel stands beside the roster and nothing needs a sheet.
  const wide = useMediaQuery('(min-width: 64rem)')
  const [friendly, setFriendly] = useState(saved?.friendly ?? true)
  const [wantedBuyIn, setBuyIn] = useState<number | null>(saved?.buyIn || null)

  const [wantedRules, setWantedRules] = useState(saved?.rules ?? STANDARD_RULES)

  if (!ready) return <Splash />

  // Derived, so a membership that lapses (or arrives) changes what is picked
  // without anything having to notice.
  const picked = ids
    .map((id) => botById(id))
    .filter((bot): bot is Bot => bot !== undefined && !botLocked(bot, member))
  const botIds = picked.map((bot) => bot.id)
  const peek = peekId ? (botById(peekId) ?? null) : null
  const spec: BotTableSpec = {
    botIds,
    friendly,
    buyIn: friendly ? 0 : stakeFor(botIds, wantedBuyIn, spendable),
    // Dropped rather than refused when a membership has lapsed.
    rules: member ? wantedRules : STANDARD_RULES,
  }

  const tap = (bot: Bot) => {
    sound.play('tap')
    if (botLocked(bot, member)) {
      setPeekId(bot.id)
      return setSheetOpen(true)
    }
    setPeekId(null)
    if (mode === HEADS_UP) {
      setIds([bot.id])
      return setSheetOpen(true)
    }
    if (botIds.includes(bot.id)) return setIds(botIds.filter((id) => id !== bot.id))
    if (botIds.length < MAX_BOTS) setIds([...botIds, bot.id])
  }

  const setup: Setup = {
    mode,
    picked,
    peek,
    spec,
    setMode: (next) => {
      setModeState(next)
      setPeekId(null)
      if (next === HEADS_UP) setIds(botIds.slice(-1))
    },
    setFriendly,
    setBuyIn,
    member,
    setRules: (rules) => setWantedRules((now) => ({ ...now, ...rules })),
    remove: (bot) => {
      sound.play('tap')
      setIds(botIds.filter((id) => id !== bot.id))
      // Shut for good, not just hidden, or the next face tapped would reopen it.
      if (botIds.length === 1) setSheetOpen(false)
    },
    clear: () => {
      sound.play('tap')
      setIds([])
    },
    play: () => {
      sound.play('call')
      // A game left open at this table was these seats under the last picks, and
      // the route would sit you back down at it.
      const { id } = botsVenue(spec)
      seatOrAsk(
        id,
        () => {
          useProfile.getState().setBotTable(spec)
          router.push(`/play/${id}`)
        },
        true,
      )
    },
  }

  return (
    <SectionScreen
      title="Play Bots"
      subtitle="Pick who sits down. The number is how well they play."
    >
      <div className="flex flex-1 flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <OpenGame />
          <OpenTablePrompt to={BOTS_VENUE_ID} />
          <div className="lg:hidden">
            <ModePicker setup={setup} />
          </div>
          <Challenger />
          {BOT_LEVELS.map((level) => (
            <Level
              key={level.id}
              level={level}
              setup={setup}
              // One-on-one on a phone, the sheet is the pick: put it away and
              // nobody is picked, so no face stays ticked behind it.
              marked={wide || mode === TABLE || sheetOpen}
              member={member}
              onTap={tap}
            />
          ))}
        </div>
        <Panel setup={setup} />
      </div>
      {!wide && (
        <>
          {mode === TABLE && picked.length > 0 && (
            <>
              {/* The bar floats, so the last row needs room to scroll clear of it. */}
              <div aria-hidden className="h-16 shrink-0" />
              <TableBar
                setup={setup}
                onNext={() => {
                  sound.play('tap')
                  setPeekId(null)
                  setSheetOpen(true)
                }}
              />
            </>
          )}
          <SetupSheet setup={setup} open={sheetOpen} onOpenChange={setSheetOpen} />
        </>
      )}
    </SectionScreen>
  )
}

function ModePicker({ setup }: { setup: Setup }) {
  return (
    <Segmented
      options={[
        { value: HEADS_UP, label: 'One-on-one' },
        { value: TABLE, label: `Table of up to ${MAX_BOTS + 1}` },
      ]}
      value={setup.mode}
      onPick={setup.setMode}
    />
  )
}

// --- the rows above the roster -------------------------------------------------

/** A bot game this device left unfinished, so starting another is a choice. */
function OpenGame() {
  const snapshot = loadTableSnapshot()
  if (snapshot?.venueId !== 'bots') return null
  const others = snapshot.seats.filter((s) => !s.isHuman && s.stack > 0).map((s) => s.name)
  return (
    <RowLink
      href="/play/bots"
      title="Back to your game"
      line={`Against ${new Intl.ListFormat('en-GB').format(others)}`}
    />
  )
}

/** The standing challenge (lib/challenge): free for everybody, and it pays more. */
function Challenger() {
  const money = useMoney()
  const roll = useProfile((s) => s.roll)
  const escrow = useProfile((s) => s.escrow)
  const venueRecords = useProfile((s) => s.venueRecords)
  const challengeWins = useProfile((s) => s.challengeWins)
  const challengesPlayed = useProfile((s) => s.challengesPlayed)
  const challenge = challengeOnOffer(
    { roll, escrow, venueRecords, challengeWins, challengesPlayed },
    deviceId(),
  )
  if (!challenge) return null
  const { character, venue, rematch } = challenge
  return (
    <RowLink
      href={tablePagePath(venue, 'bots')}
      face={character}
      title={`${character.name} wants a ${rematch ? 'rematch' : 'game'}`}
      line={`${money(venue.buyIn)} to sit down, ${money(venue.prize)} to win`}
    />
  )
}

function RowLink({
  href,
  face,
  title,
  line,
}: {
  href: string
  face?: Character
  title: string
  line: string
}) {
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      className="group flex items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3 transition hover:border-foreground/25 hover:bg-foreground/[0.06] active:scale-[0.99]"
    >
      {face && <PlayerAvatar spec={face.avatar} size={44} className="shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm tabular-nums text-muted-foreground">{line}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
    </Link>
  )
}

// --- the roster ------------------------------------------------------------------

function Level({
  level,
  setup,
  marked,
  member,
  onTap,
}: {
  level: LevelInfo
  setup: Setup
  marked: boolean
  member: boolean
  onTap: (bot: Bot) => void
}) {
  const core = useProfile((s) => s.rating.core)
  const own = ratingEnabled() && !isProvisional(core.decisions) ? ratingOf(core) : null
  const yours = own !== null && own >= level.from && own < level.to
  const bots = BOTS.filter((bot) => levelOf(bot) === level.id)
  const full = setup.mode === TABLE && setup.picked.length >= MAX_BOTS
  return (
    <section aria-labelledby={`level-${level.id}`} className="@container">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2 px-1">
        <h2 id={`level-${level.id}`} className="text-lg font-semibold tracking-tight">
          {level.title}
        </h2>
        <p className="text-sm tabular-nums text-muted-foreground">{level.range}</p>
        {yours && (
          <p className="ml-auto text-sm font-medium tabular-nums text-pip">You: {number(own)}</p>
        )}
      </div>
      {/* By the room the roster has in rem, so big text gets fewer, wider tiles
          instead of clipped names. */}
      <ul className="grid grid-cols-2 gap-2 @[17rem]:grid-cols-3 @[30rem]:grid-cols-4 @[38rem]:grid-cols-5 @[46rem]:grid-cols-6 md:gap-3">
        {bots.map((bot) => {
          const picked = marked && setup.picked.some((p) => p.id === bot.id)
          return (
            <li key={bot.id}>
              <BotTile
                bot={bot}
                picked={picked}
                peeked={marked && setup.peek?.id === bot.id}
                locked={botLocked(bot, member)}
                full={full && !picked}
                onTap={() => onTap(bot)}
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function BotTile({
  bot,
  picked,
  peeked,
  locked,
  full,
  onTap,
}: {
  bot: Bot
  picked: boolean
  peeked: boolean
  locked: boolean
  full: boolean
  onTap: () => void
}) {
  const ch = characterById(bot.id)
  const beaten = useProfile((s) => (s.castRecords[bot.id]?.kos ?? 0) > 0)
  if (!ch) return null
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={full}
      aria-pressed={picked}
      aria-label={`${ch.name}, rated ${number(botRating(bot))}${locked ? ', members only' : ''}${beaten ? ', beaten' : ''}`}
      className={cn(
        'group relative flex w-full flex-col overflow-hidden rounded-2xl border bg-foreground/[0.03] text-left transition active:scale-[0.97]',
        picked
          ? 'border-pip ring-2 ring-pip'
          : peeked
            ? 'border-foreground/40'
            : 'border-foreground/10 hover:border-foreground/30 hover:bg-foreground/[0.06]',
        full && 'opacity-40',
      )}
    >
      <Portrait character={ch} className={cn('aspect-square w-full', locked && 'opacity-60')} />
      {(picked || locked) && (
        <span
          className={cn(
            'absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full',
            picked ? 'bg-pip text-background' : 'bg-background/80 text-foreground',
          )}
        >
          {picked ? <Check className="size-3.5" strokeWidth={3} /> : <Lock className="size-3" />}
        </span>
      )}
      <span className="block w-full px-2 py-2">
        <span className="block truncate text-sm font-medium tracking-tight">{ch.name}</span>
        <span className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
          {number(botRating(bot))}
          {beaten && <Star className="size-3 fill-pip text-pip" aria-hidden />}
        </span>
      </span>
    </button>
  )
}

/** The face as a cut-out standing on its own swatch, square instead of a disc. */
function Portrait({ character, className }: { character: Character; className?: string }) {
  const src = useMemo(() => avatarCutoutUri(character.avatar, 160), [character.avatar])
  return (
    <span
      className={cn('relative block overflow-hidden', className)}
      style={{ backgroundColor: `#${character.avatar.backgroundColor}` }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="absolute inset-x-0 bottom-0 mx-auto size-[94%]"
      />
    </span>
  )
}

// --- who you have got ----------------------------------------------------------------

/** On a desktop: the answer, standing beside the roster. */
function Panel({ setup }: { setup: Setup }) {
  const { peek, picked, mode } = setup
  return (
    <aside className="hidden lg:sticky lg:top-6 lg:block lg:w-80 lg:shrink-0">
      <div className="flex max-h-[calc(100dvh-3rem)] flex-col gap-5 overflow-y-auto overscroll-contain rounded-3xl border border-foreground/10 bg-foreground/[0.03] p-5">
        <ModePicker setup={setup} />
        {peek ? (
          <>
            <Profile bot={peek} />
            <Unlock />
          </>
        ) : picked.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {mode === HEADS_UP ? 'Tap somebody to play them.' : 'Tap everybody you want to play.'}
          </p>
        ) : (
          <>
            {mode === HEADS_UP ? <Profile bot={picked[0]} /> : <Seats setup={setup} />}
            <Stakes setup={setup} />
            <TableSettings setup={setup} />
            <PlayButton setup={setup} />
          </>
        )}
      </div>
    </aside>
  )
}

function Profile({ bot }: { bot: Bot }) {
  const kos = useProfile((s) => s.castRecords[bot.id]?.kos ?? 0)
  const ch = characterById(bot.id)
  if (!ch) return null
  return (
    <div>
      <Portrait character={ch} className="aspect-[4/3] w-full rounded-2xl" />
      <div className="mt-4 flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{ch.name}</h2>
        <p className="text-xl font-semibold tabular-nums">{number(botRating(bot))}</p>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{ch.bio}</p>
      {kos > 0 && <Beaten times={kos} />}
    </div>
  )
}

function Beaten({ times }: { times: number }) {
  return (
    <p className="mt-2 flex items-center gap-1.5 text-sm font-medium tabular-nums">
      <Star className="size-3.5 fill-pip text-pip" />
      Knocked out {times === 1 ? 'once' : `${number(times)} times`}
    </p>
  )
}

function Seats({ setup }: { setup: Setup }) {
  return (
    <div>
      {/* The sheet has its own title, with the count in it. */}
      <div className="mb-2 hidden items-baseline justify-between lg:flex">
        <h2 className="font-semibold">At your table</h2>
        <p className="text-sm tabular-nums text-muted-foreground">
          {setup.picked.length} of {MAX_BOTS}
        </p>
      </div>
      <ul className="flex flex-col gap-0.5">
        {setup.picked.map((bot) => {
          const ch = characterById(bot.id)
          return (
            ch && (
              <li key={bot.id}>
                <button
                  type="button"
                  onClick={() => setup.remove(bot)}
                  aria-label={`Remove ${ch.name}`}
                  className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-1.5 text-left transition max-lg:min-h-11 hover:bg-foreground/[0.06]"
                >
                  <PlayerAvatar spec={ch.avatar} size={32} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{ch.name}</span>
                  <span className="text-sm tabular-nums text-muted-foreground lg:group-hover:hidden">
                    {number(botRating(bot))}
                  </span>
                  <span className="hidden text-sm text-muted-foreground lg:group-hover:inline">
                    Remove
                  </span>
                  {/* No hover on a phone, so the way out is always drawn. */}
                  <X className="size-4 shrink-0 text-muted-foreground lg:hidden" aria-hidden />
                </button>
              </li>
            )
          )
        })}
      </ul>
    </div>
  )
}

/** Friendly or for chips, and how many. The softest player picked sets the most. */
function Stakes({ setup }: { setup: Setup }) {
  const money = useMoney()
  const spendable = useSpendableRoll()
  const { spec, picked } = setup
  const heads = bountyChips(spec, spec.rules?.bounty ?? 0)
  const stakes = stakesFor(spec.botIds)
  // Said out loud, because one soft pick lowers the price for the whole table.
  const softest = picked.reduce((a, b) => (b.skill < a.skill ? b : a))
  const limit = `${characterById(softest.id)?.name} plays for ${money(stakes[stakes.length - 1])} at most.`
  return (
    <div className="flex flex-col gap-3">
      <Segmented
        options={[
          { value: FRIENDLY, label: 'Friendly' },
          { value: CHIPS, label: 'For chips' },
        ]}
        value={spec.friendly ? FRIENDLY : CHIPS}
        onPick={(value) => setup.setFriendly(value === FRIENDLY)}
      />
      {!spec.friendly && stakes.length > 1 && (
        <fieldset
          aria-label="Buy-in"
          // The padding is headroom: a sideways scroller clips a chip's ring too.
          className="-m-1 flex min-w-0 gap-2 overflow-x-auto p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {stakes.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={n === spec.buyIn}
              disabled={n > spendable}
              onClick={() => {
                sound.play('tap')
                setup.setBuyIn(n)
              }}
              className={cn(
                'min-h-9 shrink-0 rounded-full px-3.5 text-sm font-medium tabular-nums transition active:scale-[0.97] disabled:opacity-40',
                n === spec.buyIn
                  ? 'bg-foreground/15 ring-1 ring-foreground/25'
                  : 'bg-foreground/[0.05] text-muted-foreground hover:bg-foreground/10',
              )}
            >
              {money(n)}
            </button>
          ))}
        </fieldset>
      )}
      <p className="text-sm tabular-nums text-muted-foreground">
        {spec.friendly
          ? 'Nothing to pay, nothing to win.'
          : `Winner takes ${money(botPrize(spec))}${heads > 0 ? `, and each knockout pays ${money(heads)}` : ''}. ${limit}`}
      </p>
    </div>
  )
}

/**
 * Table settings: stacks, blinds and bounties, folded away behind one row that
 * says what they are set to. Most games are standard ones, so the row is all most
 * people see. What is left of the table builder (config/bots.ts).
 */
function TableSettings({ setup }: { setup: Setup }) {
  const money = useMoney()
  const [open, setOpen] = useState(false)
  const { spec, member } = setup
  const rules = spec.rules ?? STANDARD_RULES
  const row =
    'flex min-h-12 w-full items-center gap-3 rounded-2xl bg-foreground/[0.04] px-4 text-left text-sm transition hover:bg-foreground/[0.07]'

  if (!member) {
    return (
      <Link href={membershipFor('bots')} onClick={() => sound.play('tap')} className={row}>
        <span className="flex-1 font-medium">Table settings</span>
        <span className="text-muted-foreground">Members</span>
        <Lock className="size-3.5 text-muted-foreground" aria-hidden />
      </Link>
    )
  }

  const speed = BOT_SPEEDS.find((s) => s.hands === rules.handsPerLevel)
  const heads = bountyChips(spec, rules.bounty)
  const changes = [
    rules.depth > 1 && `${rules.depth}× stacks`,
    rules.handsPerLevel > 0 && `${speed?.word.toLowerCase()} blinds`,
    heads > 0 && `${money(heads)} bounty`,
  ].filter(Boolean)
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          sound.play('tap')
          setOpen(!open)
        }}
        className={row}
      >
        <span className="shrink-0 font-medium">Table settings</span>
        <span className="min-w-0 flex-1 truncate text-right tabular-nums text-muted-foreground">
          {!open && (changes.length > 0 ? changes.join(', ') : 'Standard')}
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180',
          )}
          aria-hidden
        />
      </button>
      {open && (
        <div className="mt-4 flex flex-col gap-4">
          <Setting label="Stacks">
            <Segmented
              options={BOT_DEPTHS.map((n) => ({ value: n, label: `${n}×` }))}
              value={rules.depth}
              onPick={(depth) => setup.setRules({ depth })}
            />
          </Setting>
          <Setting label="Blinds go up" aside={`Every ${paceOf(spec, rules.handsPerLevel)} hands`}>
            <Segmented
              options={BOT_SPEEDS.map((s) => ({ value: s.hands, label: s.word }))}
              value={rules.handsPerLevel}
              onPick={(handsPerLevel) => setup.setRules({ handsPerLevel })}
            />
          </Setting>
          {canBounty(spec) && (
            <Setting label="Bounty" aside="Paid out of the prize">
              <Segmented
                options={BOT_BOUNTIES.map((share) => ({
                  value: share,
                  label: share === 0 ? 'None' : money(bountyChips(spec, share)),
                }))}
                value={rules.bounty}
                onPick={(bounty) => setup.setRules({ bounty })}
              />
            </Setting>
          )}
          {!isStandard(rules) && (
            <button
              type="button"
              onClick={() => {
                sound.play('tap')
                setup.setRules(STANDARD_RULES)
              }}
              className="min-h-11 self-center px-4 text-sm font-medium text-muted-foreground transition hover:text-foreground"
            >
              Back to standard
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Setting({
  label,
  aside,
  children,
}: {
  label: string
  aside?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 px-1 text-sm">
        <span className="font-medium">{label}</span>
        {aside && <span className="tabular-nums text-muted-foreground">{aside}</span>}
      </div>
      {children}
    </div>
  )
}

function PlayButton({ setup }: { setup: Setup }) {
  const money = useMoney()
  const spendable = useSpendableRoll()
  const { spec } = setup
  const short = spec.buyIn > spendable
  return (
    <button
      type="button"
      onClick={setup.play}
      disabled={short}
      className="w-full rounded-2xl bg-primary px-6 py-3.5 font-semibold tabular-nums text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-40"
    >
      {short
        ? `You need ${money(spec.buyIn)}`
        : spec.friendly
          ? 'Play'
          : `Play for ${money(spec.buyIn)}`}
    </button>
  )
}

function Unlock() {
  return (
    <div>
      <Link
        href={membershipFor('bots')}
        onClick={() => sound.play('tap')}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
      >
        <Lock className="size-4" />
        Unlock every bot
      </Link>
      <p className="mt-2 text-center text-sm text-muted-foreground">Comes with the membership.</p>
    </div>
  )
}

/** On a phone: who you picked, what for, and Play. Swipe, tap outside or X to close. */
function SetupSheet({
  setup,
  open,
  onOpenChange,
}: {
  setup: Setup
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { peek, picked, mode } = setup
  const one = peek ?? (mode === HEADS_UP ? picked[0] : undefined)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title={
          one ? (
            <NameAndRating bot={one} />
          ) : (
            <>
              Your table
              <span className="font-normal tabular-nums text-muted-foreground">
                {picked.length} of {MAX_BOTS}
              </span>
            </>
          )
        }
        onClose={() => onOpenChange(false)}
      >
        <div className="flex flex-col gap-5">
          {one ? <About bot={one} /> : <Seats setup={setup} />}
          {peek ? (
            <Unlock />
          ) : (
            picked.length > 0 && (
              <>
                <Stakes setup={setup} />
                <TableSettings setup={setup} />
                <PlayButton setup={setup} />
              </>
            )
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function NameAndRating({ bot }: { bot: Bot }) {
  return (
    <>
      {characterById(bot.id)?.name}
      <span className="font-normal tabular-nums text-muted-foreground">
        {number(botRating(bot))}
      </span>
    </>
  )
}

function About({ bot }: { bot: Bot }) {
  const kos = useProfile((s) => s.castRecords[bot.id]?.kos ?? 0)
  const ch = characterById(bot.id)
  if (!ch) return null
  return (
    <div className="flex items-center gap-4">
      <Portrait character={ch} className="size-24 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <p className="leading-relaxed text-muted-foreground">{ch.bio}</p>
        {kos > 0 && <Beaten times={kos} />}
      </div>
    </div>
  )
}

/**
 * On a phone, filling a table: one slim row over the tab bar, so the roster stays
 * in reach while you pick. Fixed to the screen from <body>, exactly as the tab bar
 * under it is: in the store app <main> is the scroller, and a sticky row stops
 * above its bottom padding, a tab bar's height too high.
 */
function TableBar({ setup, onNext }: { setup: Setup; onNext: () => void }) {
  return createPortal(
    <div className="fixed inset-x-6 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md items-center gap-2 rounded-full border border-foreground/15 bg-popover p-1.5 shadow-2xl shadow-black/60 lg:hidden">
      <button
        type="button"
        onClick={setup.clear}
        aria-label="Clear the table"
        className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-foreground/[0.08] active:scale-95"
      >
        <X className="size-4" />
      </button>
      <ul aria-hidden className="flex min-w-0 flex-1 -space-x-3 overflow-hidden">
        {setup.picked.map((bot) => {
          const ch = characterById(bot.id)
          return (
            ch && (
              <li key={bot.id} className="shrink-0">
                <PlayerAvatar spec={ch.avatar} size={36} className="ring-2 ring-popover" />
              </li>
            )
          )
        })}
      </ul>
      <button
        type="button"
        onClick={onNext}
        aria-haspopup="dialog"
        aria-label={`Next, ${setup.picked.length} picked`}
        className="flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-primary pr-3.5 pl-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.97]"
      >
        Next
        <ChevronRight className="size-4" />
      </button>
    </div>,
    document.body,
  )
}
