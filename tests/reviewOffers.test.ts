// Every way out of a reviewed game shows how you played it (Will, 2026-12-23):
// the end cards and the leave dialogs, single-player and multiplayer. A room's
// end card shipped with a bare button, and nothing noticed.

import test from 'ava'
import { readFileSync } from 'node:fs'

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf-8')

test('every end card and leave dialog carries the counts and the review', (t) => {
  const table = read('components/table/Table.tsx')
  // Knocked out and Champion through the recap, a cash bust on its own.
  t.is([...table.matchAll(/<RunRecap/g)].length, 2)
  t.regex(read('components/table/RunRecap.tsx'), /<LastSessionOffer/)
  t.regex(table, /<LastSessionOffer/)
  t.regex(read('components/table/LeaveDialog.tsx'), /<LeaveReview/)

  const room = read('components/room/RoomTable.tsx')
  t.regex(room.slice(room.indexOf('function EndCard')), /<ReviewOffer/)
  t.regex(room, /<LeaveReview/)
})

test('no way out of a table asks who is paying before offering the review', (t) => {
  t.regex(read('components/table/Table.tsx'), /const canReview = reviewableVenue\(venue\)/)
  t.notRegex(read('components/room/RoomScreen.tsx'), /onReview=\{[^}]*[mM]ember/)
})
