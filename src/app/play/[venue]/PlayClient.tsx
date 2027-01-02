'use client'

import { useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Table } from '@/components/table/Table'
import { OpenTablePrompt } from '@/components/table/OpenTablePrompt'
import { Splash } from '@/components/Splash'
import { useProfile } from '@/store/profile'
import { useGame, loadTableSnapshot } from '@/store/game'
import { seatOrAsk } from '@/store/openTable'
import { THE_DAILY, dailyOn, membershipForVenue, venueById, withSeats } from '@/config/venues'
import { membershipFor } from '@/config/membership'
import { CUSTOM_VENUE_ID, customVenue, refuseCustomTable } from '@/config/customTable'
import { BOTS_VENUE_ID, botsVenue, openBotTable, refuseBots } from '@/config/bots'
import { refuseSitDown } from '@/lib/sitDown'
import { deviceId } from '@/lib/sync/client'
import { dailyDateKey } from '@/lib/daily'
import { useMembership } from '@/store/entitlement'
import { tasteLeft } from '@/lib/membership/taste'
import { playedWelcome } from '@/components/onboarding/firstSeat'

export function PlayClient() {
  const { venue: venueId } = useParams<{ venue: string }>()
  const router = useRouter()
  // Keyed by venue id: navigating table → table (e.g. busted → freeroll) reuses
  // this component, so a plain boolean would block the second sit-down.
  const started = useRef<string | null>(null)
  // Readiness is derived from the game store (external), so no in-effect setState.
  const activeVenue = useGame((s) => s.venue)
  // Both, not just `member`: `checked` is what says a real answer arrived, from
  // the server or from this device's cache. Reading `member` alone would have
  // this component decide "no" during the frame before the row lands, which is
  // a member being turned away from the table they pay for every time their
  // connection is slow.
  const member = useMembership((s) => s.member)
  const memberChecked = useMembership((s) => s.checked)

  useEffect(() => {
    // Nothing about a member room can be decided yet, so decide nothing — and
    // in particular do not mark this venue started, or the re-run that arrives
    // with the answer will return before it can seat anybody. Every other table
    // is unaffected and still resolves on the first pass.
    // Play Bots waits too: who was picked may include somebody a member's.
    if (
      (venueById(venueId)?.membersOnly ||
        venueId === CUSTOM_VENUE_ID ||
        venueId === BOTS_VENUE_ID) &&
      !memberChecked
    )
      return

    if (started.current === venueId) return
    started.current = venueId

    // No player yet: the welcome flow makes one first (onboarding/firstSeat).
    const profile = useProfile.getState()
    if (!profile.created || !profile.avatar) {
      router.replace('/welcome')
      return
    }
    const saved = loadTableSnapshot()
    const snapshot = saved?.venueId === venueId ? saved : null
    // Play Bots is one generated route standing in for every table a player can
    // set up, so the real venue is resolved here from who is on their profile.
    // That is client-written and re-checked on the way in: a hand-edited blob is
    // a trip back to the roster, not a 40-seat table.
    const venue =
      venueId === CUSTOM_VENUE_ID
        ? // The old table builder. Nothing new is dealt at it, but a table left
          // open there is finished, because its buy-in was paid.
          snapshot && profile.customTable && !refuseCustomTable(profile.customTable)
          ? customVenue(profile.customTable)
          : undefined
        : venueId === BOTS_VENUE_ID
          ? // Play Bots, the same way: whoever is on the profile, re-checked.
            // A game left open is its own table, not the last picks.
            snapshot
            ? openBotTable(snapshot)
            : profile.botTable && !refuseBots(profile.botTable)
              ? botsVenue(profile.botTable)
              : undefined
          : venueId === THE_DAILY.id
            ? // The Daily at this player's tier, or the tier it was started at
              // (config/venues `dailyOn`). A run resumed after midnight is
              // still its own day's.
              dailyOn(snapshot?.dailyDate ?? dailyDateKey(), profile.rating.core, profile.daily)
            : venueById(venueId)

    if (!venue || !profile.avatar) {
      router.replace(venueId === CUSTOM_VENUE_ID || venueId === BOTS_VENUE_ID ? '/game/bots' : '/')
      return
    }

    // An interrupted table (hard refresh) resumes — the buy-in was already paid.
    if (snapshot) {
      // A Rail table or a top rung resumes at the size it was sat down at,
      // which the snapshot's seats already are (a busted seat keeps its chair);
      // the venue is told so it agrees, prize included.
      useGame.getState().resumeTable(withSeats(venue, snapshot.seats.length), snapshot, member)
      return
    }

    // The Daily is once a day — played (or abandoned) means done till tomorrow.
    if (venue.daily && profile.daily?.date === dailyDateKey()) {
      router.replace('/game')
      return
    }

    // The Welcome Table is played once, as the first game.
    if (venue.welcome && playedWelcome(profile.venueRecords)) {
      router.replace('/game')
      return
    }

    // The same question the card on the lobby answered, asked of the same
    // function, so a table the app offered is a table the route seats you at
    // (lib/sitDown). A challenge goes back to the Rail it was offered on; a
    // member table goes to `/membership` opened on that game, the same answer
    // its tile on the shelf gives (the side tables if it maps to nothing);
    // everything else to the home screen, which is where the Roll is.
    //
    // **Today's free member game** (lib/membership/taste) opens one member
    // table for a non-member. It is asked here, not inside `refuseSitDown`,
    // because it is spent here: a table that seated them on it has used it.
    // The built table and the locked bots are not a game anybody can try once,
    // so they are left out: some bots are free every day already.
    // A refresh mid-tournament never reaches this line — the snapshot above
    // resumes first — so it neither spends a second one nor turns them away.
    const today = dailyDateKey()
    const tasting =
      !member &&
      Boolean(venue.membersOnly) &&
      venueId !== CUSTOM_VENUE_ID &&
      venueId !== BOTS_VENUE_ID &&
      tasteLeft(profile.taste, today)
    const refusal = refuseSitDown(venue, profile, deviceId(), member || tasting)
    if (refusal) {
      const back =
        refusal === 'not-your-challenge' ||
        refusal === 'streak-locked' ||
        refusal === 'not-invited' ||
        refusal === 'rung-locked' ||
        refusal === 'exam-first'
          ? '/game'
          : refusal === 'members-only'
            ? (membershipForVenue(venue) ?? '/game/side')
            : venueId === BOTS_VENUE_ID
              ? '/game/bots'
              : '/'
      router.replace(back)
      return
    }

    // A game open at another table is asked about before this one replaces it,
    // and before today's free member game is spent on the seat.
    const { avatar } = profile
    const seat = () => {
      if (tasting && !profile.spendTaste(today, { kind: 'table', id: venue.id })) {
        router.replace(membershipForVenue(venue) ?? membershipFor('side-tables'))
        return
      }

      // Membership is handed to the table here rather than read inside it: the
      // game loop deliberately knows nothing about entitlement (see store/game).
      // A free game is handed `member: false`: it is the table, not the rest of
      // the membership (no review, no watching it out after you bust).
      // A Rail room or a top rung at the size picked in its dialog (`?seats=`,
      // config/venues `playPath`). `withSeats` ignores it anywhere else, and
      // anything not on offer, so a hand-typed `?seats=40` or `?seats=3` at the
      // Main Event sits down at the room's own size.
      const seats = Number(new URLSearchParams(window.location.search).get('seats')) || null
      useGame.getState().sitDown(withSeats(venue, seats), {
        name: profile.name,
        avatar,
        member,
      })
    }
    seatOrAsk(venueId, seat)
  }, [venueId, router, member, memberChecked])

  if (activeVenue?.id !== venueId)
    return (
      <>
        <Splash />
        <OpenTablePrompt to={venueId} onDismiss={() => router.replace('/game')} />
      </>
    )
  return <Table />
}
