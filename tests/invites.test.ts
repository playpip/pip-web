import test from 'ava'
import { inviteEnd } from '@/lib/multiplayer/invites'

// An invite in the inbox offers Join only while there is a game to join
// (docs/social.md → Inbox).

test('an invite to a game that is gone, finished or closed is over', (t) => {
  t.is(inviteEnd(null), 'over')
  for (const kind of ['private', 'slow'] as const) {
    t.is(inviteEnd({ kind, phase: 'finished' }), 'over')
    t.is(inviteEnd({ kind, phase: 'closed' }), 'over')
  }
})

test('a game still waiting for players can be joined', (t) => {
  t.is(inviteEnd({ kind: 'private', phase: 'lobby' }), null)
  t.is(inviteEnd({ kind: 'slow', phase: 'lobby' }), null)
})

test('a slow game that was dealt without you has started; a live table lets you back in', (t) => {
  t.is(inviteEnd({ kind: 'slow', phase: 'playing' }), 'started')
  t.is(inviteEnd({ kind: 'private', phase: 'playing' }), null)
})
