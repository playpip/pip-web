'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { BookOpen, ChevronRight, Pencil, Play, Smartphone, Store, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PageShell } from '@/components/PageShell'
import { AccountOffer } from '@/components/settings/AccountOffer'
import { GettingStarted } from '@/components/menu/GettingStarted'
import { LobbySaveOnce } from '@/components/onboarding/SavePlayer'
import { MembershipCard } from './MembershipCard'
import { FreeReportCard } from './FreeReportCard'
import { MemberCard } from './MemberCard'
import { ProfileDialog } from '@/components/profile/ProfileDialog'
import { hasPlaceholderName } from '@/lib/newPlayer'
import { useProfile } from '@/store/profile'
import { ShopDialog } from './ShopDialog'
import { ShopWant } from './ShopWant'
import { BotsCard } from './BotsCard'
import { CategoryCard } from './CategoryCard'
import { TrainingCards } from '@/components/training/TrainingCards'
import { LadderStrip } from './LadderStrip'
import { NextUpCard } from './NextUpCard'
import { ResumeTableCard } from './ResumeTableCard'
import { QuickPlayCard } from './QuickPlayCard'
import { YourGames } from './YourGames'
import { HomeNumber } from './HomeNumber'
import { HomePlay } from './HomePlay'
import { SIDE_SHELF, RING_TABLES, THE_DAILY, tablePagePath } from '@/config/venues'
import { openTableVenue } from '@/lib/openTable'
import { loadTableSnapshot } from '@/store/game'
import { dailyDateKey, dailyNumber, dailyShareText, ordinal } from '@/lib/daily'
import { liveStreak } from '@/lib/streak'
import { roomsConfigured } from '@/lib/multiplayer/client'
import { DailyRewardSlot } from './DailyReward'
import { LobbyPush } from './LobbyPush'
import { LobbyEmail } from './LobbyEmail'
import { LastWeekLine } from './LastWeekLine'
import { RegularsCard, useRegularsOpen } from './RegularsCard'
import { nextUp, quickPlay } from '@/lib/nextUp'
import { deviceId } from '@/lib/sync/client'
import { characterById } from '@/config/cast'
import { accentFromSwatch } from '@/lib/avatar'
import { useMoney } from '@/lib/useMoney'
import { greetingFor } from '@/lib/timeOfDay'
import { useHydrated } from '@/lib/useHydrated'
import { useCopied } from '@/lib/useCopied'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

/** One row on a wide screen, however many tiles it has. */
const SHELF_COLUMNS: Record<number, string> = {
  3: '@[43rem]:grid-cols-3',
  4: '@[43rem]:grid-cols-4',
  5: '@[43rem]:grid-cols-5',
}

export function Home() {
  const router = useRouter()
  const { name, roll, avatar, venueRecords, challengeWins, challengesPlayed } = useProfile()
  const money = useMoney()
  const [shopOpen, setShopOpen] = useState(false)
  // The item the shop opens on, when the Home card for it was the way in.
  const [shopItem, setShopItem] = useState<string | undefined>(undefined)
  const [profileOpen, setProfileOpen] = useState(false)
  const gettingStartedDismissed = useProfile((s) => s.gettingStartedDismissed)

  // The two faces on the shelf. Pearl keeps the shop; Webb keeps Learn, being
  // the one in the cast who "wrote the book", so his face is the least
  // arbitrary icon available for it.
  const pearl = characterById('pearl')
  const webb = characterById('webb')
  // Clock-derived copy renders client-side only (SSR has no local hour).
  const hydrated = useHydrated()
  // Everything on this screen that opens a table is decided on the spendable
  // Roll and by the same functions the route uses (lib/sitDown, lib/nextUp): a
  // buy-in sitting on another device's table is not being broke, and it is not
  // a locked band. Client-only because `deviceId()` reads localStorage, which
  // the prerender does not have.
  const escrow = useProfile((s) => s.escrow)
  const regularsOpen = useRegularsOpen()
  const sitDown = hydrated ? { roll, escrow, venueRecords, challengeWins, challengesPlayed } : null
  // The one table this screen leads with. Derived here rather than inside the
  // card because the shelf below has to know what won the hero slot — whatever
  // did is left off it, so the same face never appears twice down the page.
  const pick = sitDown ? nextUp(sitDown, deviceId()) : null
  // A table this device left unfinished leads instead: its buy-in is out of
  // the Roll, and reopening the app lands here rather than on the table
  // (ResumeTableCard).
  const customTable = useProfile((s) => s.customTable)
  const openTable = hydrated ? loadTableSnapshot() : null
  const openVenue = openTable ? openTableVenue(openTable, customTable) : undefined
  // Somewhere to dip into for ten minutes, when the Roll can stand one.
  const quick = sitDown ? quickPlay(sitDown, deviceId()) : null
  const hour = hydrated ? new Date().getHours() : 12
  // The player's own colour — worn by the ambient backdrop and the sparkline.
  const accent = avatar ? accentFromSwatch(avatar.backgroundColor) : 'var(--color-pip)'

  // The Rail, the side tables and the Daily, and the two that are not always here.
  const tiles = 3 + (roomsConfigured() ? 1 : 0) + (regularsOpen ? 1 : 0)

  const go = (href: string) => {
    sound.play('tap')
    router.push(href)
  }

  return (
    <PageShell leading="profile">
      {/* The big number: the Pip Rating or the Roll, swapped with a tap
          (menu/HomeNumber). On a desktop the sidebar already shows who you
          are, so the bar above is nearly empty and the number moves up. */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        // A phone ends on a button now (HomePlay), which wants the cards close
        // under it, not the 40px a line of text had.
        className="flex flex-col items-start pt-4 pb-5 text-left lg:pt-2 lg:pb-8"
      >
        {/* Three levels and no more (Will, 2026-11-05): the greeting, the big
            number with its day, then one quiet row of secondary stats. */}
        <p className="text-sm text-muted-foreground">
          {hydrated ? `${greetingFor(hour)}, ${name}` : '\u00a0'}
        </p>
        <HomeNumber accent={accent} />
        {/* The hero card's answer as one button, above everything that can
            push that card off a phone's first screen (menu/HomePlay). */}
        {hydrated && (
          <HomePlay
            pick={pick}
            open={openTable && openVenue ? { venue: openVenue, snapshot: openTable } : null}
          />
        )}
        {/* Last week's hands and days, for a player who played (lib/lastWeek). */}
        <LastWeekLine />
        <DailyRewardSlot />
        {/* The item you are saving for, or one your chips now cover (lib/shopWant). */}
        <ShopWant
          onOpen={(id) => {
            setShopItem(id)
            setShopOpen(true)
          }}
        />
        {/* The one ask for notifications: the system's in the app, a card in a browser. */}
        <LobbyPush />
        {/* The one ask for email, for an account that has never answered
            it: once per device, and after the notifications card has had its turn. */}
        <LobbyEmail />
        {/* A first visit deals you in as "Player" with a random face
            (onboarding/firstSeat). This is where you change that: furniture
            under the Roll, gone once you have a name. */}
        {hasPlaceholderName(name) && (
          <button
            type="button"
            onClick={() => {
              sound.play('tap')
              setProfileOpen(true)
            }}
            className="mt-4 inline-flex min-h-11 items-center gap-2.5 rounded-full border border-foreground/10 bg-foreground/[0.03] py-1.5 pr-4 pl-1.5 text-sm transition hover:border-foreground/25 hover:bg-foreground/[0.06]"
          >
            {avatar && <PlayerAvatar spec={avatar} size={28} />}
            <span className="text-muted-foreground">Playing as {name}.</span>
            <span className="inline-flex items-center gap-1 font-medium">
              <Pencil className="size-3.5" />
              Choose a name
            </span>
          </button>
        )}
        {/* The freeroll used to be a button here, shown only when broke. It is
            now the first thing `nextUp` offers, so a player out of chips gets
            it as the hero rather than as a second, differently-shaped way in. */}
        {/* Under the Roll, because the Roll is the thing an account keeps.
            Signed out only, and it renders nothing until the stored session has
            been checked. */}
        {/* A newcomer's checklist carries the account offer as one of its
            steps; once it is put away the plain offer takes its place. */}
        {/* Once, for a newcomer who skipped the save step: the step itself
            (onboarding/SavePlayer). */}
        <LobbySaveOnce fallback={gettingStartedDismissed ? <AccountOffer /> : <GettingStarted />} />
      </motion.div>

      {/* the main menu — one recommendation, the spine, the detours, the rooms */}
      <div className="flex flex-1 flex-col gap-4 pb-2">
        {/* Slow games you are in, your move first. Above everything else
            because a friend is waiting on it. Nothing at all until you have one. */}
        {hydrated && <YourGames />}

        {/* The spine. Everything below this pair is optional and reads as
            optional, which is the whole point of the rearrangement (Will,
            2026-09-20): five identically sized tiles made the ladder — the
            game's actual progression — look like one of four alternatives, so
            a player had to evaluate all of them before sitting anywhere, and
            nothing on the screen ever said where they were. Now the app answers
            "what do I play" itself, and the ladder is a position rather than a
            door. */}
        <div className="@container flex min-h-20 flex-col gap-3 md:min-h-[8.75rem] md:gap-4">
          {/* Three questions: what is next, what if you have ten minutes, and who
              do you want to play. Progress, time and company are different axes,
              which is the only reason the first card has any beside it. Three
              abreast would be a tile grid again, the thing this screen was
              rearranged to stop being, so on a desktop the lead stands the height
              of the other two, stacked in the narrower column, and on a laptop it
              lies across the top of them. The quick card is
              absent whenever there is no honest stake for it, and the lead and the
              bots share one row. By the room the row has, not the screen: with the
              sidebar open a laptop left the quick card too narrow for its name. */}
          {/* Stacked on a phone they are one height, the tallest's, however many
              lines each one's terms take. */}
          <div className="grid auto-rows-fr grid-cols-1 gap-3 md:gap-4 @[40rem]:auto-rows-auto @[40rem]:grid-cols-2 @[52rem]:grid-cols-[minmax(0,1fr)_40%]">
            <div
              className={cn(
                'min-w-0',
                hydrated && quick && '@[40rem]:col-span-2 @[52rem]:col-span-1 @[52rem]:row-span-2',
              )}
            >
              {openTable && openVenue ? (
                <ResumeTableCard venue={openVenue} snapshot={openTable} delay={0.05} />
              ) : (
                hydrated && pick && <NextUpCard pick={pick} delay={0.05} />
              )}
            </div>
            {hydrated && quick && <QuickPlayCard room={quick} delay={0.1} />}
            {hydrated && <BotsCard delay={0.12} />}
          </div>
          <LadderStrip delay={0.15} />
        </div>

        {/* What to work on: Webb's week and the month's skill (docs/training.md). */}
        <TrainingCards delay={0.17} />

        {/* The one place the lobby says the membership exists: under the
            Ladder, the way the account offer sits under the Roll. */}
        {/* Hands towards the one free report, above the card that names the
            membership: absent for members and once it is open or used. */}
        <FreeReportCard delay={0.18} />
        <MembershipCard delay={0.2} />
        {/* A member's own card in the same place: their report's top finding
            and the last session kept for review. Absent for everybody else. */}
        <MemberCard delay={0.18} />

        {/* The detours: the same game somewhere else, picked by mood rather
            than by progress. Still 16:10 tiles and still one tap, but under a
            hero and a strip they read as the alternatives they are.

            **Four tiles, and the lobby does not grow one per feature** — with
            one exception. The membership briefly added two, and six 16:10
            tiles across made every table smaller (Will, 2026-09-19), so format
            twists live on the side tables. Multiplayer is not a format twist:
            it is the first thing in the app with other people in it, and it
            gets a tile of its own, first in the row and full width on a phone
            (Will, 2026-10-11). It was tried in the top row beside Next up the
            same day, wide, upright and slim, and this is where it fits.
            Only in a build that points at a room server; without one the row
            is the four it was.

            **The Daily lives here and only here** (Will, 2026-09-20). It is a
            once-a-day novelty rather than a step up, so it never takes the hero
            slot — and this is where its state is worth reading anyway: played,
            placed, or waiting on today. Play Bots was here for a day, in the
            challenger's old place, and moved up beside Next up. */}
        {/* Columns by the room the row has in rem, not by the viewport, so a
            bigger text size takes the tiles to one per row on a phone rather
            than halving titles that no longer fit. 19rem and 43rem land where
            the old breakpoints did at 100%. */}
        <div className="@container">
          <h2 className="mb-2 px-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
            Other ways to play
          </h2>
          <div
            className={cn(
              'grid grid-cols-1 gap-3 @[19rem]:grid-cols-2 md:gap-4',
              SHELF_COLUMNS[tiles],
            )}
          >
            {roomsConfigured() && (
              // Full width on a phone when that is what leaves no hole beside the
              // last tile, and one of a pair when there is an even number.
              <div
                className={cn('flex', tiles % 2 === 1 && '@[19rem]:col-span-2 @[43rem]:col-span-1')}
              >
                <CategoryCard
                  art="multiplayer"
                  accent="#F0B44C"
                  title="Multiplayer"
                  badge="New"
                  subtitle="Friends, or an open table"
                  onClick={() => go('/game/multiplayer')}
                  delay={0.1}
                />
              </div>
            )}
            <CategoryCard
              art="rail"
              accent="#4FB477"
              title="The Rail"
              subtitle={`Cash · from ${money(RING_TABLES[0].buyIn)}`}
              onClick={() => go('/game/rail')}
              delay={0.15}
            />
            <CategoryCard
              art="side"
              accent="#E06D8C"
              title="Side Tables"
              subtitle={`${SIDE_SHELF.length} ways to play`}
              onClick={() => go('/game/side')}
              delay={0.2}
            />
            {hydrated && <DailyTile delay={0.25} />}
            {/* Opened by a 21-day streak (lib/dailyReward); absent until then. */}
            {hydrated && <RegularsCard delay={0.32} />}
          </div>
          {/* A row and not a sixth tile: it is the one thing here that needs
              other people in the room, so most nights it is not the answer,
              and the night it is somebody comes looking for it. */}
          <Link
            href="/game/in-person"
            onClick={() => sound.play('tap')}
            className="group mt-3 flex items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.02] p-3 transition hover:border-foreground/25 hover:bg-foreground/[0.05] active:scale-[0.99] md:mt-4 md:p-4"
          >
            <Smartphone className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Play in person</span>
              <span className="block text-sm text-muted-foreground">
                Real cards, real people. Your phone runs the game.
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* The three side rooms: the shop, Learn and the drills are places you
            step out of a hand into, so they belong under the tables and they
            read as a shelf. Three across at every width — on a phone that is
            one row of faces rather than three bands, which is what keeps them
            from competing with the tables. */}
        {/* Three across while three faces fit (15rem); one a row past that,
            at 150% text and up on a phone, where a third is narrower than a face. */}
        <div className="@container">
          <div className="grid grid-cols-1 gap-3 @[15rem]:grid-cols-3 md:gap-4">
            <RoomCard
              title="Pearl’s counter"
              blurb="Card backs, rings, sounds and souvenirs."
              verb="Browse"
              icon={Store}
              face={pearl && <PlayerAvatar spec={pearl.avatar} size={44} />}
              onClick={() => {
                sound.play('tap')
                setShopItem(undefined)
                setShopOpen(true)
              }}
              delay={0.3}
            />
            <RoomCard
              title="Learn with Webb"
              blurb="Lessons at the table, a tour, and the guides."
              verb="Open"
              icon={BookOpen}
              face={webb && <PlayerAvatar spec={webb.avatar} size={44} />}
              href="/game/learn"
              delay={0.34}
            />
            <RoomCard
              title="Drills"
              blurb="Short spots with a right answer."
              verb="Play"
              icon={Play}
              // No face on this one: the shop is Pearl's and Learn is Webb's, and
              // a drill is nobody's.
              face={<Target className="size-5 text-muted-foreground md:size-6" />}
              href="/game/drills"
              delay={0.38}
            />
          </div>
        </div>
      </div>

      <ShopDialog open={shopOpen} onOpenChange={setShopOpen} item={shopItem} />
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
    </PageShell>
  )
}

/**
 * One of the three side rooms: the shop, Learn, the drills. A link or a button,
 * depending on whether the room is a screen or a dialog.
 *
 * **Two shapes, one card, and the narrow one is the point.** Below md it is a
 * face over a label, three across in a single row; from md there is width for
 * the sentence and the verb and it is the wide card it always was. These were
 * three full-width bands at every size, which on a phone is most of the screen
 * spent on the places you are not playing (Will, 14 Aug).
 */
function RoomCard({
  title,
  blurb,
  verb,
  icon: Icon,
  face,
  href,
  onClick,
  delay = 0,
}: {
  title: string
  blurb: string
  verb: string
  icon: LucideIcon
  face: React.ReactNode
  href?: string
  onClick?: () => void
  delay?: number
}) {
  const className =
    'group flex h-full w-full flex-col items-center gap-2 rounded-2xl border border-foreground/10 bg-foreground/[0.02] p-3 text-center transition hover:border-foreground/25 hover:bg-foreground/[0.05] active:scale-[0.99] md:flex-row md:gap-4 md:text-left'

  const body = (
    <>
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-foreground/[0.04] md:size-14">
        {face}
      </span>
      <span className="min-w-0 md:flex-1">
        <span className="block text-xs font-medium leading-tight md:text-base md:leading-normal">
          {title}
        </span>
        {/* Desktop only: at a third of a phone this line either truncates
            mid-word or doubles the height of the shelf. */}
        <span className="hidden truncate text-sm text-muted-foreground md:block">{blurb}</span>
      </span>
      <span className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-foreground/[0.06] px-4 py-2.5 text-sm font-medium transition group-hover:bg-foreground/[0.12] md:flex">
        <Icon className="size-4" />
        {verb}
      </span>
    </>
  )

  return (
    // Animate the wrapper, keep the rounded card static: animating a clipped,
    // rounded element makes iOS WebKit re-rasterise its mask each frame.
    <motion.div
      className="h-full"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: 'easeOut' }}
    >
      {href ? (
        <Link href={href} onClick={() => sound.play('tap')} className={className}>
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={className}>
          {body}
        </button>
      )}
    </motion.div>
  )
}

/**
 * The Daily as a menu tile — reflects today's state. Not yet played: tap to
 * open its page, where playing is a second tap. It is free, so it never
 * locks. Played: tap copies the share line.
 */
function DailyTile({ delay }: { delay: number }) {
  const router = useRouter()
  const daily = useProfile((s) => s.daily)
  const streak = useProfile((s) => s.streak)
  // Worst of the three #20 sites: 'Copied' sat in place of the finishing
  // position for the rest of the session, so a tile that had real information
  // on it lost it to a confirmation.
  const [copied, copy] = useCopied()

  const today = dailyDateKey()
  const dayNo = dailyNumber(today)
  const playedToday = daily?.date === today
  const run = streak ? liveStreak(streak, today) : 0

  const subtitle = copied
    ? 'Copied'
    : playedToday
      ? daily?.place
        ? daily.place === 1
          ? 'Won it today'
          : `Finished ${ordinal(daily.place)} of ${THE_DAILY.seats}`
        : 'Played today'
      : 'Free · same cards for everyone'

  // Played: tap copies the share line. Otherwise: open the Daily's own page
  // (the same kind every table has), where playing is a deliberate second tap.
  const onClick = () => {
    if (playedToday) {
      if (!daily?.place) return
      sound.play('tap')
      void navigator.clipboard
        ?.writeText(
          dailyShareText(daily.dayNo, daily.place, THE_DAILY.seats, daily.hands, run, daily.tier),
        )
        .then(() => copy())
      return
    }
    sound.play('tap')
    router.push(tablePagePath(THE_DAILY, 'home'))
  }

  return (
    <CategoryCard
      art="daily"
      accent={THE_DAILY.accent}
      title="The Daily"
      badge={`#${dayNo}`}
      subtitle={subtitle}
      onClick={onClick}
      delay={delay}
    />
  )
}
