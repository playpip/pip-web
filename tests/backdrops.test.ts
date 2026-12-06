import test from 'ava'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { BACKDROPS, backdropById, backdropOwnedId, backdropUnlocked } from '@/config/backdrops'

test('every background has its own id, in the shape the database accepts', (t) => {
  const ids = BACKDROPS.map((b) => b.id)
  t.is(new Set(ids).size, ids.length)
  // The check in set_profile_backdrop (supabase/migrations/20261206150000_profile_backdrop.sql).
  for (const id of ids) t.regex(id, /^[a-z0-9-]{1,40}$/)
})

test('every background is a painting that is in the build', (t) => {
  for (const b of BACKDROPS) {
    const file = fileURLToPath(new URL(`../public${b.src}`, import.meta.url))
    t.true(existsSync(file), `${b.id} points at ${b.src}, which is not there`)
  }
})

test('an id Pip does not know, or none, is no background', (t) => {
  t.is(backdropById('pub')?.name, 'The Pub')
  t.is(backdropById(null), undefined)
  t.is(backdropById('long-gone'), undefined)
})

test('the game’s own paintings are free; a streak painting opens once earned', (t) => {
  const none = new Set<string>()
  t.true(backdropUnlocked(backdropById('pub')!, none))
  const harbour = backdropById('harbour')!
  t.false(backdropUnlocked(harbour, none))
  t.true(backdropUnlocked(harbour, new Set([backdropOwnedId('harbour')])))
})
