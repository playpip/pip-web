// Where a new member starts (Will, 2026-12-20).
//
// **Why it exists.** The welcome after paying was one button, and only for a
// buyer who had tapped a locked feature on the way in; everybody else got
// "Continue to the lobby", which looked the way it did the day before. Two of
// the first seven members cancelled inside nine days, and nothing had ever
// shown them what they had bought. So the welcome lists the things that just
// opened, each one tap away, with the two about your own play first.
//
// Each row is tied to the feature it opens, like `memberLines`: it shows only
// in a build that sells that feature, and a renamed feature fails the test
// rather than dropping a row. Pure, so the web's welcome and the app's are the
// same list.

import { sellableFeatures } from '@/config/membership'

export interface StartRow {
  /** The feature it opens (`MEMBERSHIP_FEATURES`). */
  id: string
  /** What to do, as a button would say it. */
  title: string
  /** One line: what is there. */
  line: string
  href: string
}

export const START_LIST: readonly StartRow[] = [
  {
    id: 'coaching',
    title: 'Read your report',
    line: 'What your play is costing you, counted from every hand so far.',
    href: '/game/report',
  },
  {
    id: 'review',
    title: 'Review your last session',
    line: 'The last game you played, back on the felt, with each call and fold graded.',
    href: '/game/review',
  },
  {
    id: 'side-tables',
    title: 'Sit down at a side table',
    line: 'Omaha, Short Deck, bounties and the other formats.',
    href: '/game/side',
  },
  {
    id: 'drills',
    title: 'Try a drill that prices a hand',
    line: 'Short spots with a right answer, and a rating on each.',
    href: '/game/drills',
  },
  {
    id: 'lessons',
    title: 'Carry on with the lessons',
    line: 'Everything past Level 1, at the table with Webb.',
    href: '/learn',
  },
  {
    id: 'multiplayer',
    title: 'Open a room for friends',
    line: 'Up to eight seats, a code to send, cameras if you like.',
    href: '/game/multiplayer',
  },
]

/**
 * The rows this build may show, with the one the buyer tapped on the way in
 * (if any) moved to the top: it is what they joined for.
 */
export function startList(tappedId?: string | null): StartRow[] {
  const sellable = new Set(sellableFeatures().map((f) => f.id))
  const rows = START_LIST.filter((row) => sellable.has(row.id))
  const tapped = rows.find((row) => row.id === tappedId)
  return tapped ? [tapped, ...rows.filter((row) => row !== tapped)] : rows
}
