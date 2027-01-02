'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { HelpCircle, History } from 'lucide-react'
import { AppBar, AppBarAction } from '@/components/AppBar'
import { AwardChip } from '@/components/AwardChip'
import { ActionBar } from './ActionBar'
import { TableKeysDialog, useTableKeyboard, useTableKeys } from './keys'
import { BOTS_VENUE_ID } from '@/config/bots'
import { KeyBadge } from '@/components/KeyBadge'
import { handoverKeyFor, type KeyTarget } from '@/lib/tableKeys'
import { ActionRow } from './ActionRow'
import { nextUp } from '@/lib/nextUp'
import { deviceId } from '@/lib/sync/client'
import { HeroCards, HeroPanel, TableStyleContext } from './parts'
import { FeltSeat } from './seat'
import { TableFelt, TableRoom } from './surface'
import { FeltStage } from './stage'
import { usePeek } from './usePeek'
import { useSeatActions } from './useSeatActions'
import { HandHistoryDialog } from './HandHistoryDialog'
import { HandsHelpDialog } from './HandsHelpDialog'
import { LeaveDialog } from './LeaveDialog'
import { PlayerDialog } from './PlayerDialog'
import { RunRecap } from './RunRecap'
import { LastSessionOffer } from '@/components/review/ReviewOffer'
import { useGame } from '@/store/game'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useMoney } from '@/lib/useMoney'
import { useIsMobile, useMediaQuery } from '@/lib/useMediaQuery'
import { useFreerollOnOffer } from '@/lib/useSpendableRoll'
import { ordinal } from '@/lib/recap'
import { showsHoleCards, type Player } from '@/lib/poker/engine'
import {
  KITCHEN_TABLE,
  cashOutValue,
  houseStack,
  playPath,
  prizeFor,
  reviewableVenue,
  WELCOME_TABLE,
  withSeats,
} from '@/config/venues'
import { avatarRingById, dealerButtonById } from '@/config/cosmetics'
import { cardBackById } from '@/config/cardBacks'
import { tableFinishById } from '@/config/shop'
import { aroundFrom, feltFor, feltSeatPositions, TALL_PHONE, towards } from '@/lib/tableSeats'

type Point = { left: string; top: string }

export function Table() {
  const router = useRouter()
  const {
    hand,
    seats,
    venue,
    status,
    message,
    place,
    heroEquity,
    smallBlind,
    bigBlind,
    blindLevel,
    newAwards,
    lastBounty,
    lastRead,
    seatStats,
    recap,
    talk,
    cashInvested,
    member,
    nextHand,
    rebuy,
    watchItOut,
    leave,
  } = useGame()
  const cardBack = cardBackById(useProfile((s) => s.cardBack))
  const roll = useProfile((s) => s.roll)
  const venueRecords = useProfile((s) => s.venueRecords)
  const showOdds = useProfile((s) => s.showOdds)
  // The freeroll offer opens a table, so it is decided on the spendable Roll by
  // the same function the route uses (lib/sitDown). The rebuy below is not: it
  // spends `roll` at a table already open here and reclaims nothing.
  const brokeOffer = useFreerollOnOffer()
  // The player's own furniture, handed to the felt in one value (see
  // `TableStyleContext` in ./parts). Selected field by field rather than as an
  // object so that a re-render of the profile for any other reason — the Roll
  // moving, a hand being recorded — does not rebuild this on every action.
  const ring = avatarRingById(useProfile((s) => s.avatarRing))
  const dealerButton = dealerButtonById(useProfile((s) => s.dealerButton))
  const finish = tableFinishById(useProfile((s) => s.tableFinish))
  const brightRail = finish?.rail !== undefined
  const tableStyle = useMemo(
    () => ({ ring, button: dealerButton, brightRail }),
    [ring, dealerButton, brightRail],
  )
  const adjustRoll = useProfile((s) => s.adjustRoll)
  const money = useMoney()
  const isMobile = useIsMobile()
  const tallPhone = useMediaQuery(TALL_PHONE)
  const [helpOpen, setHelpOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [viewId, setViewId] = useState<string | null>(null)
  // The end card set aside to look at the hand that ended the run
  // (pip-web#198). Held as the hand it was set aside on, not a flag, so a rebuy
  // that busts again brings the card back without an effect to reset it.
  const [peekedAt, setPeekedAt] = useState<number | null>(null)
  const hasHistory = useGame((s) => s.lastHand !== null)
  const spectatorEquity = useGame((s) => s.spectatorEquity)
  const handIndex = useGame((s) => s.handIndex)
  // The table finish in play is the cloth. Absent, the plain table: graphite
  // lit in the venue's colour (see `TableFelt`).
  const seatActions = useSeatActions(hand, handIndex)

  // The spectator's peek at an open seat, memoised on the hand rather than
  // recomputed per render: the equity is several Monte Carlo estimates and the
  // table re-renders on every animation frame. Both are null unless the player
  // is genuinely watching a tournament they are out of — the store decides
  // that, not this component.
  const spectatorHole = useMemo(() => {
    if (status !== 'watching' || !viewId || !hand) return null
    const p = hand.players.find((pl) => pl.id === viewId)
    if (!p || p.status === 'folded' || p.status === 'out' || p.hole.length < 2) return null
    return p.hole
  }, [status, viewId, hand])

  // Keyed on the three things the estimate actually reads — the board, their
  // cards, and how many players are still live — rather than on the hand. Keyed
  // on the hand it re-ran 800 simulations on every check and fold; keyed on
  // this it re-runs when the answer can have changed. The selectivity nudge
  // does drift with betting inside a street, which is a rounding point on a
  // spectator's readout and not worth a sim per action.
  const spectatorKey =
    hand && viewId
      ? [
          hand.community.map((c) => `${c.rank}${c.suit}`).join(''),
          hand.players
            .find((p) => p.id === viewId)
            ?.hole.map((c) => `${c.rank}${c.suit}`)
            .join('') ?? '',
          hand.players.filter((p) => p.status !== 'folded' && p.status !== 'out').length,
        ].join('|')
      : ''

  const spectatorWin = useMemo(
    () => (status === 'watching' && viewId && spectatorKey ? spectatorEquity(viewId) : null),
    [status, viewId, spectatorEquity, spectatorKey],
  )

  const metaById = useMemo(() => new Map(seats.map((s) => [s.id, s])), [seats])

  // Five-Card Draw: which of your own cards you have marked to throw away.
  //
  // Up here with the other hooks because everything below the early return is
  // conditional, and a `useState` after it is the rules-of-hooks violation
  // biome catches. Cleared by `ActionBar` on the way out rather than by an
  // effect watching the street: `set-state-in-effect` is ruled out
  // (docs/development.md), and a fresh deal re-mounts the cards regardless.
  const [marked, setMarked] = useState<number[]>([])
  const toggleMark = (i: number) =>
    setMarked((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))

  // The Welcome Table's end button says what is next for a signed-out player
  // (2026-11-04): 107 reached the first game in the week to 1 November and 71
  // the save step, and "Continue" did not say that saving came next.
  const signedOut = useSync((s) => s.ready && s.status === 'signed-out')

  // Space deals the next hand while its button is up, and `?` lists the keys,
  // since the action bar that answers `?` mid-hand is gone (lib/tableKeys).
  const keyboard = useTableKeyboard()
  const [keysOpen, setKeysOpen] = useState(false)
  useTableKeys(keyboard && status === 'handover', (e) => {
    const intent = handoverKeyFor(e, e.target as KeyTarget | null, document)
    if (!intent) return
    e.preventDefault()
    if (intent === 'deal') return nextHand()
    sound.play('tap')
    setKeysOpen(true)
  })

  const own = hand?.players.find((p) => p.id === 'hero')
  // Five-Card Draw's discards are picked by tapping the cards, so they turn up for it.
  const discarding = hand?.street === 'draw' && hand.players[hand.toActIndex]?.id === 'hero'
  const look = usePeek(hand, own, discarding)

  if (!hand || !venue) return <div className="min-h-dvh" />

  const buttonPlayerId = hand.players[hand.buttonIndex]?.id
  const activeId = hand.players[hand.toActIndex]?.id
  const hero = own
  // Up or down on the session, the same sum the stand-up dialog shows. A
  // freeroll or the Daily has none: the stack is the house's.
  const sessionResult =
    hero && !houseStack(venue)
      ? cashOutValue(venue, hero.stack) - (venue.cash ? cashInvested : venue.buyIn)
      : null
  const opponents = aroundFrom(hand.players, 'hero')
  const heroMeta = hero ? metaById.get(hero.id) : undefined
  // Offered only when there is something left to watch: at a heads-up table
  // busting and the table being down to one are the same moment, and a button
  // that ends the tournament it offered to show you is worse than no button.
  const canWatch = member && !venue.cash && seats.filter((s) => s.stack > 0).length > 1
  // Spectating after busting: the cards are face up because there is nothing
  // left to protect. The player is out, the run is recorded, and nothing they
  // learn here can be played — which is the whole reason this is allowed to
  // exist next to "nothing you can buy changes a hand" (pip-web#120).
  const spectating = status === 'watching'
  // The one reveal rule for every seat: the engine's showdown reveal (shared
  // with the hand record), widened only for a spectator.
  const revealAll = (p: Player) =>
    showsHoleCards(hand, p) || (spectating && p.status !== 'folded' && p.status !== 'out')
  const peeking = (status === 'busted' || status === 'won') && peekedAt === handIndex
  const peek = () => {
    sound.play('tap')
    setPeekedAt(handIndex)
  }

  // Winners of the just-finished hand — for the pot → winner chip animation.
  const potWinners =
    status !== 'playing' && hand.result
      ? Array.from(new Set(hand.result.potsAwarded.flatMap((p) => p.winners)))
      : []

  const goHome = () => {
    leave()
    router.push('/game')
  }
  // Play Bots: back to the roster, and a rematch with the same company.
  const bots = venue.id === BOTS_VENUE_ID
  const goBots = () => {
    sound.play('tap')
    leave()
    router.push('/game/bots')
  }
  // Out of chips, the freeroll is the way back. A friendly game costs nothing, so
  // nobody has to stop playing one to go and earn some.
  const freerollOffered = brokeOffer && !venue.friendly
  // The end-of-run card's main button. The Welcome Table carries on into the
  // welcome flow; any other tournament sits you down at the table the lobby's
  // Next up card would pick (lib/nextUp), read after the prize has landed.
  const finished = status === 'won' || (status === 'busted' && !venue.cash)
  const next =
    finished && !venue.welcome
      ? nextUp({ ...useProfile.getState(), roll, venueRecords }, deviceId())
      : null
  const endPrimary: { label: string; go: () => void } | null = venue.welcome
    ? {
        label: signedOut ? 'Save your player' : 'Continue',
        go: () => {
          sound.play('call')
          leave()
          router.push('/welcome?step=save')
        },
      }
    : bots
      ? roll >= venue.buyIn
        ? {
            label: venue.friendly ? 'Play again' : `Play again for ${money(venue.buyIn)}`,
            go: () => {
              sound.play('call')
              leave()
              // The same route, which would not re-run on a push to itself.
              window.location.assign(`/play/${venue.id}`)
            },
          }
        : { label: 'Pick another game', go: goBots }
      : next
        ? {
            label: `Play ${next.venue.name}`,
            go: () => {
              sound.play('call')
              leave()
              // Same table again: the route would not re-run on a push to itself.
              // It is sat down at the size this run was (`withSeats`, a no-op
              // anywhere the size is not a choice).
              if (next.venue.id === venue.id)
                window.location.assign(playPath(withSeats(next.venue, venue.seats)))
              else router.push(`/play/${next.venue.id}`)
            },
          }
        : null
  const cashOutAndLeave = () => {
    // `cashOutValue` handles the freeroll (the stack is the house's, so it pays
    // nothing) and the two venues whose table stack isn't the buy-in.
    if (hero) adjustRoll(cashOutValue(venue, hero.stack))
    useProfile.getState().recordRollPoint()
    if (bots) goBots()
    else goHome()
  }
  // Offered wherever there is a session to read, to everybody (Will,
  // 2026-12-21): the review's summary is free and one full review a day is
  // (lib/membership/freeReview). `/game/review` decides what a player without
  // the membership gets; nothing here looks up entitlement and nothing about
  // buying reaches the game loop (tests/membershipSurfaces.test.ts).
  const canReview = reviewableVenue(venue)
  const goReview = () => {
    sound.play('tap')
    leave()
    router.push('/game/review')
  }
  const cashOutAndReview = () => {
    if (hero) adjustRoll(cashOutValue(venue, hero.stack))
    useProfile.getState().recordRollPoint()
    goReview()
  }
  const selectSeat = (id: string) => {
    sound.play('tap')
    setViewId(id)
  }

  // Where everything sits on the cloth (lib/tableSeats → the live table's
  // geometry). Every point is a percentage of the stage, so the bets, the pot
  // and the chips in flight can slide between them with nothing measured.
  const g = feltFor(isMobile, opponents.length, tallPhone)
  const crowded = isMobile && opponents.length >= 6
  const positions = feltSeatPositions(opponents.length, g)
  const seatAt = new Map<string, Point>(opponents.map((p, i) => [p.id, positions[i]]))
  const seatPoint = (id: string): Point => (id === 'hero' ? g.hero : (seatAt.get(id) ?? g.pot))
  const betPoint = (id: string): Point => {
    if (id === 'hero') return g.heroBet
    const seat = seatPoint(id)
    const plate = { left: seat.left, top: `${Number.parseFloat(seat.top) + g.plateDrop}%` }
    return towards(plate, g.focus, g.betReach)
  }
  const settled = hand.result !== null

  const seatsOnRail = opponents.map((p, i) => {
    const meta = metaById.get(p.id)
    if (!meta) return null
    const x = Number.parseFloat(positions[i].left)
    return (
      <div
        key={p.id}
        className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
        style={positions[i]}
      >
        <FeltSeat
          player={p}
          name={meta.name}
          avatarSpec={meta.avatar}
          isDealer={p.id === buttonPlayerId}
          isActive={activeId === p.id && !settled}
          reveal={revealAll(p)}
          action={seatActions[p.id]}
          back={cardBack}
          compact={isMobile}
          crowded={crowded}
          actionBeside={crowded && (i === 0 || i === opponents.length - 1)}
          side={x < 42 ? 'left' : x > 58 ? 'right' : 'top'}
          onSelect={() => selectSeat(p.id)}
        />
      </div>
    )
  })

  const actionArea = peeking ? (
    // The final hand, face up where it was dealt, with the line that says who
    // took it. The way back is to the end card, which holds every way out.
    <div className="flex w-full items-center justify-between gap-3 self-stretch rounded-2xl bg-foreground/[0.03] px-4 py-2 ring-1 ring-foreground/10 ring-inset">
      <span className="text-sm text-muted-foreground">{message ?? 'The last hand.'}</span>
      <button
        onClick={() => setPeekedAt(null)}
        className="shrink-0 text-sm font-medium underline underline-offset-4 transition hover:text-foreground"
      >
        Back
      </button>
    </div>
  ) : spectating ? (
    // No buttons: there is nobody to press them. What sits here instead is the
    // one line that says why the table is still dealing, and the way out.
    <div className="flex w-full items-center justify-between gap-3 self-stretch rounded-2xl bg-foreground/[0.03] px-4 py-2 ring-1 ring-foreground/10 ring-inset">
      <span className="text-sm text-muted-foreground">
        {message ?? `Watching it out. You finished ${place ? ordinal(place) : 'out'}.`}
      </span>
      <button
        onClick={goHome}
        className="shrink-0 text-sm font-medium underline underline-offset-4 transition hover:text-foreground"
      >
        Leave
      </button>
    </div>
  ) : status === 'scored' ? (
    // A score table is over: the page that seated the player shows the score
    // over the table in a moment. Until then, the last hand's line.
    <div className="flex w-full items-center justify-center self-stretch rounded-2xl bg-foreground/[0.03] px-4 py-3 ring-1 ring-foreground/10 ring-inset">
      <span className="text-sm text-muted-foreground">{message ?? 'That was the last hand.'}</span>
    </div>
  ) : status === 'handover' ? (
    // Entrance transform lives on the wrapper; the button keeps its own CSS
    // `transition` for hover/press. Animating `y` on the same element that
    // has `transition-property: transform` makes the two fight → jitter (iOS).
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <button
        onClick={nextHand}
        aria-keyshortcuts={keyboard ? 'Space' : undefined}
        className="relative w-full whitespace-nowrap rounded-2xl bg-primary py-4 text-base font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
      >
        Next hand
        {keyboard && (
          <KeyBadge className="bg-primary-foreground/10 text-primary-foreground/60">Space</KeyBadge>
        )}
      </button>
      <TableKeysDialog open={keysOpen} onOpenChange={setKeysOpen} />
    </motion.div>
  ) : (
    <ActionBar hand={hand} marked={marked} onDrawn={() => setMarked([])} />
  )

  // Table talk lives with the pot, just under it, in the middle of the cloth
  // where table chatter belongs.
  const talkLine = (
    <AnimatePresence>
      {talk && (
        <motion.span
          key={talk}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 0.6, duration: 0.4 }}
          className="text-2xs italic leading-snug text-muted-foreground/80"
        >
          {talk}
        </motion.span>
      )}
    </AnimatePresence>
  )

  // Help + last-hand controls. On desktop they sit in the AppBar; on mobile
  // they move down to just above the community cards (see below).
  const historyButton = hasHistory && (
    <AppBarAction
      label="Last hand"
      onClick={() => {
        sound.play('tap')
        setHistoryOpen(true)
      }}
    >
      <History className="size-4" />
    </AppBarAction>
  )
  const helpButton = (
    <AppBarAction
      label="Hand rankings"
      onClick={() => {
        sound.play('tap')
        setHelpOpen(true)
      }}
    >
      <HelpCircle className="size-4" />
    </AppBarAction>
  )
  // On a phone the bar has no room for these, so they sit in the corners of
  // your own panel: help on the left, where it never moves, last hand on the
  // right once there is one.
  const phoneCorners = { left: helpButton, right: historyButton || undefined }
  const tableControls = (
    <>
      {historyButton}
      {helpButton}
    </>
  )

  return (
    <TableStyleContext.Provider value={tableStyle}>
      <MotionConfig reducedMotion="user">
        <div data-felt className="relative isolate flex h-dvh w-full flex-col overflow-hidden">
          <TableRoom venueId={venue.id} accent={venue.accent} />

          {/* top bar — the shared AppBar; back confirms via the leave dialog */}
          <AppBar
            className="z-20"
            leading="back"
            backLabel={bots ? 'Bots' : 'Venues'}
            showWordmark={false}
            // The first game: onboarding offers the account right after it,
            // so the bar doesn't as well.
            account={venue.id !== WELCOME_TABLE.id}
            onBack={() => setLeaveOpen(true)}
            title={
              <>
                <span className="text-sm font-medium text-muted-foreground">{venue.name}</span>
                <span className="text-2xs tabular-nums text-muted-foreground/60">
                  {venue.scoreHands !== undefined
                    ? `Hand ${Math.min(handIndex, venue.scoreHands)} of ${venue.scoreHands}`
                    : `Blinds ${smallBlind.toLocaleString()}/${bigBlind.toLocaleString()}`}
                  {blindLevel > 0 && ` · L${blindLevel + 1}`}
                </span>
              </>
            }
            actions={isMobile ? undefined : tableControls}
          />

          {/* the stage: the table, the seats on its rail, and what is on the cloth */}
          <div
            className={cn(
              'relative min-h-0 flex-1',
              isMobile ? 'mx-0.5 mt-1' : 'mx-auto mt-2 w-full max-w-6xl',
            )}
          >
            <TableFelt
              geometry={g}
              swatch={finish?.swatch}
              rail={finish?.rail}
              accent={venue.accent}
              compact={isMobile}
            />

            <FeltStage
              hand={hand}
              handIndex={handIndex}
              geometry={g}
              seatPoint={seatPoint}
              betPoint={betPoint}
              back={cardBack}
              compact={isMobile}
              potWinners={potWinners}
            />
            {seatsOnRail}

            {/* Table talk, quietly, under the pot. */}
            <div
              className="absolute z-10 w-[min(26rem,80%)] -translate-x-1/2 text-center"
              style={{ left: g.pot.left, top: `calc(${g.pot.top} + 1.5rem)` }}
            >
              {talkLine}
            </div>
          </div>

          {/* the hero, at the near rail */}
          {hero &&
            heroMeta &&
            (isMobile ? (
              hand.variant === 'draw' ? (
                /* **Five cards do not fit beside the panel on a phone.** The row
               below splits the width in two, which works at two hole cards
               and just about at four; at five they run off the screen and
               under the panel. So a draw table stacks instead: the cards get
               the whole width on their own line — which they need anyway,
               because during the draw round they are buttons you have to be
               able to hit — and the panel sits under them. */
                <div className="relative z-20 flex flex-col gap-2 px-3 pt-1">
                  <div className="flex justify-center">
                    <HeroCards
                      peek={look}
                      back={cardBack}
                      hero={hero}
                      hand={hand}
                      size="drill"
                      discarding={discarding}
                      marked={marked}
                      onToggle={toggleMark}
                    />
                  </div>
                  <div className="flex items-stretch">
                    <HeroPanel
                      rating
                      hero={hero}
                      avatar={heroMeta.avatar}
                      hand={hand}
                      equity={heroEquity}
                      hideOdds={!showOdds}
                      covered={look?.down && !look.looking}
                      isButton={hero.id === buttonPlayerId}
                      isActive={activeId === hero.id}
                      result={sessionResult}
                      corners={phoneCorners}
                    />
                  </div>
                </div>
              ) : (
                <div className="relative z-20 flex items-stretch gap-3 px-3">
                  {/* cards and panel each get exactly half the row (pl offsets
                  the first card's tilt so its corner doesn't poke past) */}
                  <div className="flex flex-1 basis-0 items-end justify-center pl-2">
                    <HeroCards
                      peek={look}
                      back={cardBack}
                      hero={hero}
                      hand={hand}
                      size="hero"
                      fanned
                      tactile
                      discarding={discarding}
                      marked={marked}
                      onToggle={toggleMark}
                    />
                  </div>
                  <HeroPanel
                    rating
                    hero={hero}
                    avatar={heroMeta.avatar}
                    hand={hand}
                    equity={heroEquity}
                    hideOdds={!showOdds}
                    covered={look?.down && !look.looking}
                    isButton={hero.id === buttonPlayerId}
                    isActive={activeId === hero.id}
                    result={sessionResult}
                    corners={phoneCorners}
                  />
                </div>
              )
            ) : (
              <div className="relative z-20 flex items-stretch justify-center gap-6 px-6">
                <HeroCards
                  peek={look}
                  back={cardBack}
                  hero={hero}
                  hand={hand}
                  size="board"
                  tactile
                  discarding={discarding}
                  marked={marked}
                  onToggle={toggleMark}
                />
                <div className="flex w-44">
                  <HeroPanel
                    rating
                    hero={hero}
                    avatar={heroMeta.avatar}
                    hand={hand}
                    equity={heroEquity}
                    hideOdds={!showOdds}
                    covered={look?.down && !look.looking}
                    isButton={hero.id === buttonPlayerId}
                    isActive={activeId === hero.id}
                    result={sessionResult}
                  />
                </div>
              </div>
            ))}

          {/* actions, under the thumb */}
          <ActionRow compact={isMobile}>{actionArea}</ActionRow>
          <HandsHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
          <HandHistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} />
          <LeaveDialog
            open={leaveOpen}
            onOpenChange={setLeaveOpen}
            buyIn={venue.cash ? cashInvested : venue.buyIn}
            stack={hero?.stack ?? 0}
            cashOut={cashOutValue(venue, hero?.stack ?? 0)}
            freeroll={venue.freeroll === true}
            daily={venue.daily === true}
            cash={venue.cash === true}
            friendly={venue.friendly === true}
            score={venue.scoreHands !== undefined}
            onConfirm={cashOutAndLeave}
            onReview={canReview ? cashOutAndReview : undefined}
          />
          <PlayerDialog
            hole={spectatorHole}
            equity={spectatorWin}
            open={viewId !== null}
            onOpenChange={(o) => !o && setViewId(null)}
            seat={viewId ? (metaById.get(viewId) ?? null) : null}
            stack={hand.players.find((p) => p.id === viewId)?.stack ?? 0}
            stats={viewId ? seatStats[viewId] : undefined}
          />

          {/* overlays */}
          <AnimatePresence>
            {status === 'handover' && message && (
              <Banner key="ho">
                {/* Three separate things, so three blocks: the result (the bounty
                belongs to it), the read, and any chips won. Tight inside a
                block, loose between them. One flat gap ran all three together
                into a single paragraph. */}
                <span className="flex flex-col items-center gap-0.5">
                  <span>{message}</span>
                  {lastBounty > 0 && (
                    <span className="text-xs font-medium opacity-95">
                      Bounty +{money(lastBounty)}
                    </span>
                  )}
                </span>
                {/* The post-hand read (lib/coach). Most hands have none, so this is
                usually absent. Width-capped because it is the only line here
                that runs to a sentence, and the banner sits over the felt. */}
                {lastRead && (
                  <span className="max-w-[min(26rem,78vw)] text-balance text-center text-xs font-medium leading-snug opacity-95">
                    {lastRead.text}
                  </span>
                )}
                {newAwards.length > 0 && (
                  <span className="flex flex-col items-center gap-1.5">
                    {newAwards.map((a) => (
                      <span
                        key={a.id}
                        className="flex items-center gap-1.5 text-xs font-medium opacity-95"
                      >
                        <AwardChip award={a} earned size={18} />
                        New chip — {a.name}
                      </span>
                    ))}
                  </span>
                )}
              </Banner>
            )}
            {status === 'busted' &&
              !peeking &&
              (venue.cash ? (
                // Cash tables: busting isn't the end. Rebuy from your Roll and sit
                // straight back down, drop to the freeroll if you can't afford it,
                // or just stand up. No "you finished Nth" — there's no tournament.
                <EndOverlay
                  key="bust-cash"
                  title="Out of chips"
                  subtitle="The table’s still running — buy back in, or call it a session."
                  detail={
                    canReview && (
                      <div className="mt-6 rounded-3xl bg-white/5 p-5">
                        <LastSessionOffer onReview={goReview} />
                      </div>
                    )
                  }
                  onPeek={peek}
                  onHome={goHome}
                  primaryLabel={
                    freerollOffered
                      ? 'Play the freeroll'
                      : roll >= venue.buyIn
                        ? `Rebuy — ${money(venue.buyIn)}`
                        : undefined
                  }
                  onPrimary={
                    freerollOffered
                      ? () => {
                          sound.play('call')
                          leave()
                          router.push(`/play/${KITCHEN_TABLE.id}`)
                        }
                      : roll >= venue.buyIn
                        ? () => {
                            sound.play('call')
                            rebuy()
                          }
                        : undefined
                  }
                />
              ) : (
                <EndOverlay
                  key="bust"
                  title="Knocked out"
                  subtitle={
                    place
                      ? prizeFor(venue, place) > 0
                        ? `You finished ${ordinal(place)} — +${money(prizeFor(venue, place))} to your Roll`
                        : `You finished ${ordinal(place)}`
                      : 'Out of the tournament'
                  }
                  detail={
                    recap && (
                      <RunRecap
                        recap={recap}
                        member={member}
                        accountOffer={!venue.welcome}
                        onReview={canReview ? goReview : undefined}
                      />
                    )
                  }
                  onPeek={peek}
                  onHome={venue.welcome ? undefined : goHome}
                  secondaryLabel={canWatch ? 'Watch it out' : bots ? 'Change bots' : undefined}
                  onSecondary={
                    canWatch
                      ? () => {
                          sound.play('tap')
                          watchItOut()
                        }
                      : bots
                        ? goBots
                        : undefined
                  }
                  primaryLabel={
                    freerollOffered && !venue.welcome ? 'Play the freeroll' : endPrimary?.label
                  }
                  onPrimary={
                    freerollOffered && !venue.welcome
                      ? () => {
                          sound.play('call')
                          if (venue.freeroll && heroMeta) {
                            // Already on the freeroll route — navigation would no-op
                            // and blank the table. Re-seat in place instead.
                            useGame.getState().sitDown(KITCHEN_TABLE, {
                              name: heroMeta.name,
                              avatar: heroMeta.avatar,
                              member,
                            })
                          } else {
                            leave()
                            router.push(`/play/${KITCHEN_TABLE.id}`)
                          }
                        }
                      : endPrimary?.go
                  }
                />
              ))}
            {status === 'won' && !peeking && (
              <EndOverlay
                key="won"
                title="Champion"
                subtitle={
                  venue.friendly
                    ? 'You took it down'
                    : `You took it down — +${money(venue.prize + lastBounty)} to your Roll`
                }
                detail={
                  <>
                    {newAwards.length > 0 && (
                      <div className="mt-4 flex flex-col items-center gap-2">
                        {newAwards.map((a) => (
                          <span
                            key={a.id}
                            className="flex items-center gap-2 text-sm text-white/80"
                          >
                            <AwardChip award={a} earned size={22} />
                            New chip — {a.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {recap && (
                      <RunRecap
                        recap={recap}
                        member={member}
                        accountOffer={!venue.welcome}
                        onReview={canReview ? goReview : undefined}
                      />
                    )}
                  </>
                }
                onPeek={peek}
                onHome={venue.welcome ? undefined : goHome}
                secondaryLabel={bots ? 'Change bots' : undefined}
                onSecondary={bots ? goBots : undefined}
                primaryLabel={endPrimary?.label}
                onPrimary={endPrimary?.go}
                celebrate
              />
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </TableStyleContext.Provider>
  )
}

// --- seat -------------------------------------------------------------------

// --- chrome -----------------------------------------------------------------

function Banner({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      // Under the board, not over it: the board is the thing a showdown is
      // about, and the banner used to sit on it. Here it covers the pot (which
      // it states) and the top of your own cards, which you already know.
      className="pointer-events-none absolute inset-x-0 top-[54%] z-30 flex justify-center px-3"
    >
      {/* The gap is between *blocks*, not lines: with a read and a chip win on
          screen the banner is three separate statements and it has to look like
          it. Callers keep related lines in a nested span with their own tight
          gap. A one-line banner (most hands) is unaffected. */}
      <span className="flex flex-col items-center gap-3 rounded-3xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-2xl">
        {children}
      </span>
    </motion.div>
  )
}

function EndOverlay({
  title,
  subtitle,
  detail,
  onPeek,
  onHome,
  celebrate = false,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: {
  title: string
  subtitle: string
  detail?: React.ReactNode
  /**
   * Set the card aside to see the hand that ended the run: who showed what,
   * and the board (pip-web#198). Under the subtitle, because it answers the
   * question the subtitle raises.
   */
  onPeek?: () => void
  /** "Back to venues". Absent on the Welcome Table, which only carries on. */
  onHome?: () => void
  celebrate?: boolean
  primaryLabel?: string
  onPrimary?: () => void
  /**
   * A third way out, under the primary and above "Home".
   *
   * Exists for "Watch it out", which must not compete with the freeroll offer:
   * a busted player who cannot afford the ladder needs the freeroll more than
   * they need to spectate, so the ranking is deliberate rather than visual.
   */
  secondaryLabel?: string
  onSecondary?: () => void
}) {
  // **One primary, one row of equals, one way out** (Will, 2026-12-20). This
  // card had grown six actions in four styles: an underlined link under the
  // subtitle, an outlined pill under the recap, a solid button, another
  // underlined link and a plain one. Now the thing to do next is the one solid
  // button; looking back (the last hand, watching it out) is a row of identical
  // quiet buttons; the game review sits in the recap card with the count of
  // good moves and mistakes it opens on (2026-12-21); and leaving is one line of text at the foot.
  // Everything is the recap card's width.
  const looks: { label: string; go: () => void; icon?: React.ReactNode }[] = [
    ...(onPeek ? [{ label: 'Last hand', go: onPeek }] : []),
    ...(secondaryLabel && onSecondary ? [{ label: secondaryLabel, go: onSecondary }] : []),
  ]
  const solid =
    'flex min-h-12 w-full items-center justify-center rounded-2xl bg-white px-6 py-3.5 font-semibold text-black transition hover:bg-white/90 active:scale-[0.98]'
  // With nothing to do next, the way out is the main button, as it always was.
  const homeIsMain = !(primaryLabel && onPrimary)
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-40 overflow-y-auto bg-black/85 backdrop-blur-sm"
    >
      {/* Centred while it fits, scrollable when it doesn't. The recap card put
          real content in here, and a centred box with no way to scroll runs
          off the top *and* the bottom at 200% text (docs/design.md). */}
      {/* The overlay covers the felt's own safe-area padding, so it pads itself
          clear of the notch and the home bar. */}
      <div className="flex min-h-full flex-col items-center justify-center px-6 pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          className="w-full max-w-sm text-center"
        >
          {/* The overlay is always dark, so text is white regardless of theme. */}
          <h2
            className={cn(
              'text-4xl font-semibold tracking-tight sm:text-5xl',
              celebrate ? 'text-pip' : 'text-white',
            )}
          >
            {title}
          </h2>
          <p className="mt-2 text-white/60">{subtitle}</p>
          {detail}

          <div className="mt-6 flex flex-col gap-2.5">
            {primaryLabel && onPrimary && (
              <button type="button" onClick={onPrimary} className={solid}>
                {primaryLabel}
              </button>
            )}
            {looks.length > 0 && (
              <div className="flex gap-2">
                {looks.map((look) => (
                  <button
                    key={look.label}
                    type="button"
                    onClick={look.go}
                    className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2 text-sm font-medium text-white/85 transition hover:bg-white/15 active:scale-[0.98]"
                  >
                    {look.icon}
                    <span className="truncate">{look.label}</span>
                  </button>
                ))}
              </div>
            )}
            {onHome &&
              (homeIsMain ? (
                <button type="button" onClick={onHome} className={solid}>
                  Back to Home
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onHome}
                  className="mx-auto flex min-h-11 items-center px-3 text-sm text-white/60 transition hover:text-white"
                >
                  Back to Home
                </button>
              ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
