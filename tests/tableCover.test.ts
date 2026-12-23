import { existsSync } from 'node:fs'
import { join } from 'node:path'
import test from 'ava'
import { tableImage } from '@/components/menu/TableCover'
import { ALL_VENUES } from '@/config/venues'

// Any table can be the one left open, so any table can be Home's lead card
// (ResumeTableCard). It once looked every table up among the venue paintings,
// and the Rail and the Daily came back as the fallback drawing of a garage.

for (const venue of ALL_VENUES) {
  test(`${venue.id} has a painting for its cover`, (t) => {
    const image = tableImage(venue)
    t.truthy(image)
    t.true(existsSync(join('public', image ?? '')), `${image} is not in public/`)
  })
}
