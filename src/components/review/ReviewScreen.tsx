'use client'

/**
 * The route around the session review: who it is for, and what it says when
 * there is nothing to show.
 *
 * Three states, and the two that are not the review matter more than they look:
 *
 * - **Not a member.** The page still exists and still explains itself, with a
 *   padlock and one text link — the same shape `CoachReport` uses, and the same
 *   reason: you cannot buy what you cannot see, and an app that silently
 *   rearranges itself the day somebody joins is worse product.
 * - **Nothing to review.** Says so, and says what to do about it. A paid screen
 *   that renders nothing is the worst thing on the list and the easiest one to
 *   ship by accident.
 *
 * The entitlement check lives here rather than at the table, where asking would
 * break the rule that nothing in the game loop knows about money
 * (`tests/membershipSurfaces.test.ts`). The table is told at sit-down whether
 * to offer the button; this page is what answers for the link.
 */

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Lock } from 'lucide-react'
import { SectionScreen } from '@/components/menu/SectionScreen'
import { useRequireProfile } from '@/components/menu/useRequireProfile'
import { Splash } from '@/components/Splash'
import { ReviewSummary } from './ReviewSummary'
import { ReviewTable } from './ReviewTable'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { loadReview, type ReviewSession } from '@/lib/review/session'
import { trackOnce } from '@/lib/analytics'
import { captureRoomView, loadRoomReview } from '@/lib/multiplayer/review'
import { devMember } from '@/lib/multiplayer/client'
import { membershipFor } from '@/config/membership'
import { useRoom } from '@/store/room'
import { useSlowGames, useSlowGamesLive } from '@/store/slowGames'
import { useSync } from '@/store/sync'
import { type OpenedGame, openGame } from '@/lib/games/api'

export function ReviewScreen() {
  const ready = useRequireProfile()
  // `?game=ID` is a game from the account (docs/games.md): yours or a player's.
  // Read through `useSearchParams`, not `window.location`: on a client-side
  // navigation (a row on somebody's profile) the address bar is only updated
  // after the new page first renders, so `window.location` still held the
  // previous page's query and every game opened as your last session.
  const params = useSearchParams()
  const game = ready ? params.get('game') : null
  if (ready && game) return <GameReview id={game} />
  return <SessionReview ready={ready} />
}

function SessionReview({ ready }: { ready: boolean }) {
  // A dev token's member flag counts locally, as it does at the tables.
  const member = useEntitlement() || devMember()
  // Whether a real answer about the membership has come back yet. For anybody
  // signed out that is immediate; for anybody with an account it is a network
  // round-trip, and against the current build a round-trip to a table that has
  // not been created — so it can take seconds.
  const settled = useMembership((state) => state.checked)
  // `?room=CODE` is a multiplayer game's review (lib/multiplayer/review);
  // without it, the last solo session.
  const params = useSearchParams()
  const room = ready ? params.get('room') : null
  // A slow game you are in can still have hands this device never kept (a
  // game opened only now and then). Its room still holds the last few, so
  // the review sits down at it, as opening the table would, to fetch them.
  // Asked for here too: a review opened from a link or the stats page has not
  // been through Home, where the list is usually fetched.
  useSlowGamesLive(Boolean(room) && member)
  const slowGame = useSlowGames((s) => (room ? s.games.some((g) => g.code === room) : false))
  const listFresh = useSlowGames((s) => s.fresh)
  const roomView = useRoom((s) => (room && s.view?.code === room ? s.view : null))
  useEffect(() => {
    if (!room || !slowGame || !member) return
    const already = useRoom.getState().code === room
    if (!already) useRoom.getState().enter(room)
    return () => {
      if (!already) useRoom.getState().exit()
    }
  }, [room, slowGame, member])
  // A solo session is finished by the time anybody is looking at it, so there
  // is nothing to subscribe to — one read, once the browser is there. A room
  // is read again as its views arrive; keeping them first is idempotent.
  const session = useMemo(() => {
    if (!ready) return null
    if (!room) return loadReview()
    if (roomView) captureRoomView(roomView)
    return loadRoomReview(room)
  }, [ready, room, roomView])

  // The only thing worth a blank screen is the profile, which comes out of
  // localStorage and is there in the same frame.
  //
  // **The membership is not.** This used to hold the whole screen on the boot
  // splash until `checked` landed, which meant standing up from a table and
  // watching a spinner for as long as Supabase took to answer (Will,
  // 2026-09-21). The page draws immediately now and only the part that depends
  // on the answer waits for it.
  if (!ready) return <Splash />

  if (!member) {
    return (
      <SectionScreen
        title="Session review"
        subtitle="Every hand of the session you just played, back on the felt, with what the price says about the calls you made."
      >
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-5">
          {settled ? (
            <>
              <p className="flex items-center gap-2 font-medium">
                <Lock className="size-4" /> Session review comes with the membership.
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                The read on each hand as you finish it stays free and always will — this is the same
                arithmetic, kept for the whole session and laid out hand by hand.{' '}
                <Link
                  href={membershipFor('review')}
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  What the membership is
                </Link>
                .
              </p>
            </>
          ) : (
            // Only ever seen by somebody with an account, for as long as their
            // row takes. A member must not be told this is not theirs before
            // anybody has asked, so the sentence claims nothing either way.
            <p className="text-sm text-muted-foreground">Checking your membership…</p>
          )}
        </div>
      </SectionScreen>
    )
  }

  if (!session || session.hands.length === 0) {
    return (
      <SectionScreen
        title="Session review"
        subtitle="Every hand of the session you just played, back on the felt."
      >
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-5">
          <p className="font-medium">
            {room && ((slowGame && !roomView) || (!slowGame && !listFresh))
              ? 'Fetching the hands…'
              : 'Nothing to review yet'}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {room
              ? 'Hands from a multiplayer game are kept on this device as they finish. Once one has been played to the end here, it shows up.'
              : 'Play a few hands on the ladder, at the Rail or in the Daily, and this fills up. One session is kept at a time — the next table you sit down at replaces it.'}
          </p>
          <Link
            href={room ? '/game/multiplayer' : '/game'}
            className="mt-3 inline-block text-sm underline underline-offset-4 hover:text-foreground"
          >
            {room ? 'Back to multiplayer' : 'Find a table'}
          </Link>
        </div>
      </SectionScreen>
    )
  }

  return <Review session={session} />
}

/**
 * One game from the account. **The game is free to go through; the review is
 * the membership's** (Will, 2026-11-27): anybody can step through the hands
 * of a game, theirs or a player's, and a member also gets the odds, every
 * move rated and the session's numbers.
 */
function GameReview({ id }: { id: string }) {
  const router = useRouter()
  const member = useEntitlement() || devMember()
  const settled = useMembership((state) => state.checked)
  const signedIn = useSync((s) => s.status === 'signed-in')
  const syncReady = useSync((s) => s.ready)
  // Undefined: loading. Null: not there for you. 'offline': Pip could not be reached.
  const [opened, setOpened] = useState<OpenedGame | null | 'offline' | undefined>(undefined)

  useEffect(() => {
    if (!syncReady || !signedIn) return
    let live = true
    void openGame(id).then((g) => {
      if (live) setOpened(g === undefined ? 'offline' : g)
    })
    return () => {
      live = false
    }
  }, [id, syncReady, signedIn])

  const back = () => router.back()

  // A member is not shown the plain replay while their row is on its way.
  if (!syncReady || (signedIn && (opened === undefined || (!member && !settled)))) {
    return <Splash />
  }
  if (
    !signedIn ||
    opened === undefined ||
    opened === null ||
    opened === 'offline' ||
    opened.session.hands.length === 0
  ) {
    return (
      <SectionScreen title="Game">
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-5">
          <p className="text-sm text-muted-foreground">
            {!signedIn
              ? 'Sign in to see games.'
              : opened === 'offline'
                ? 'Couldn’t reach Pip. Try again later.'
                : opened === null
                  ? 'That game isn’t here.'
                  : 'No hands in this game yet.'}
          </p>
          <Link
            href="/game/games"
            className="mt-3 inline-block text-sm underline underline-offset-4 hover:text-foreground"
          >
            Game history
          </Link>
        </div>
      </SectionScreen>
    )
  }
  return <Review session={opened.session} plain={!member} onBack={back} />
}

/**
 * The summary, then the table (Will, 2026-12-19). A review opens on how the
 * session went (`ReviewSummary`) and goes to the felt from its button, or
 * from one of the hands it picks out. The plain replay has no review to
 * summarise, so it opens on the table as it always did.
 */
function Review({
  session,
  plain = false,
  onBack,
}: {
  session: ReviewSession
  plain?: boolean
  onBack?: () => void
}) {
  // Null: on the summary. A number: on the table, opened at that hand.
  const [hand, setHand] = useState<number | null>(null)
  if (plain) return <ReviewTable session={session} plain onBack={onBack} />
  if (hand === null) {
    return (
      <ReviewSummary
        session={session}
        onBack={onBack}
        onStart={(index) => {
          trackOnce('review-started')
          setHand(index)
        }}
      />
    )
  }
  return (
    <ReviewTable
      session={session}
      onBack={onBack}
      startHand={hand}
      onSummary={() => setHand(null)}
    />
  )
}
