import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'ava'
import {
  BET_PACK_ID,
  DRILL_KINDS,
  OPEN_PACK_ID,
  SAMPLED_DRILLS,
  SHOVE_PACK_ID,
  drillKind,
  membershipForDrill,
  tappedDrill,
} from '@/config/drills'
import {
  featureForDrill,
  featureForFamily,
  MEMBERSHIP_FEATURES,
  membershipFor,
  sellableFeatures,
  tappedFeature,
} from '@/config/membership'
import {
  ALL_VENUES,
  DEEP_STACK_TABLES,
  deepStackTwin,
  SIDE_SHELF,
  VENUES,
  familyTableNames,
  featureForVenue,
  membershipForFamily,
  membershipForVenue,
  tappedFamily,
  venueById,
  DRAW_TABLES,
} from '@/config/venues'
import { LESSONS, lessonQuestions, membershipForLesson, tappedLesson } from '@/config/lessons'
import { SHOP_ITEMS, membershipForShopItem, tappedShopItem, tappedShopLine } from '@/config/shop'
import { formatChips } from '@/lib/useMoney'
import { kindFloor } from '@/lib/drills/standing'
import { SHOVE_WHERE } from '@/lib/drills/shoveOrFold'
import { nextDrill } from '@/lib/drills'
import { drillSample } from '@/lib/drills/sample'

// A locked tap opens `/membership` on the thing that was tapped.
//
// The failure this guards is quiet: a `?for=` naming an id that is not a
// shipped feature renders the plain page, which looks fine and answers the tap
// with nothing in particular. So every id a call site can send is checked
// against `sellableFeatures()`, and the component tree is walked for a bare
// `/membership` link, because a guard that lists the surfaces it knows about
// protects those surfaces and nothing added after them.

// Built features, whatever this build has switched on: multiplayer's call
// sites name it whether or not the build points at a room server, and the page
// falls back to its plain self when it does not.
const SHIPPED = new Set(MEMBERSHIP_FEATURES.filter((f) => f.shipped).map((f) => f.id))

/** Every `.ts`/`.tsx` under a directory, comments stripped: a note is not a link. */
function sources(dir: string): { path: string; code: string }[] {
  const out: { path: string; code: string }[] = []
  for (const entry of readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) out.push(...sources(path))
    else if (/\.tsx?$/.test(entry.name)) {
      out.push({
        path,
        code: readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8')
          .replace(/\/\*[\s\S]*?\*\//g, ' ')
          .replace(/^\s*\/\/.*$/gm, ' '),
      })
    }
  }
  return out
}

// Links to the page that are not answering a locked tap: the settings row, the
// lobby's membership card, the sidebar's Membership row, the landing page, and
// the page itself.
const NOT_A_TAP = new Set([
  'src/components/settings/MembershipSection.tsx',
  'src/components/nav/Sidebar.tsx',
  'src/components/menu/MembershipCard.tsx',
  'src/components/marketing/Landing.tsx',
  'src/components/marketing/LegalPage.tsx',
  'src/components/membership/MembershipScreen.tsx',
])

// Single links that are not a tap, in a file that may still grow one: the
// welcome flow's plans sheet, opened after the player picked the membership as
// a plan, links to the whole page.
const NOT_A_TAP_LINK = new Map([
  ['src/components/membership/MembershipSheet.tsx', '"/membership?from=welcome"'],
])

test('every locked surface says what was tapped', (t) => {
  const files = sources('src/components')
  t.true(files.length > 50, `scanned ${files.length} files, which is too few to mean anything`)
  for (const { path, code } of files) {
    if (NOT_A_TAP.has(path)) continue
    const link = NOT_A_TAP_LINK.get(path)
    if (link)
      t.true(code.includes(link), `${path} no longer has ${link}; drop it from NOT_A_TAP_LINK`)
    t.notRegex(
      link ? code.replaceAll(link, ' ') : code,
      /['"`]\/membership['"`?]/,
      `${path} sends a tap to the plain /membership; use membershipFor() so the page opens on it`,
    )
  }
})

test('every literal id a call site sends is a shipped feature', (t) => {
  let seen = 0
  // `src/app` too: a post's link to the game it is about is a call site.
  for (const { path, code } of [...sources('src/components'), ...sources('src/app')]) {
    for (const [, id] of code.matchAll(/membershipFor\(\s*'([^']+)'\s*\)/g)) {
      seen++
      t.true(SHIPPED.has(id), `${path} sends ?for=${id}, which is not a shipped feature`)
    }
  }
  t.true(seen >= 5, `found ${seen} literal ids, fewer than the call sites that exist`)
})

test('every paid drill kind maps to a shipped feature', (t) => {
  const paid = DRILL_KINDS.filter((kind) => kind.membersOnly)
  t.true(paid.length > 0)
  for (const kind of paid) {
    t.true(SHIPPED.has(featureForDrill(kind.id)), `${kind.id} maps to nothing on the page`)
  }
  t.is(featureForDrill('calling-the-river'), 'river')
})

// "Every drill" lists nine kinds, so a tap on one of them names which. A drill
// call site that builds its own link would drop the name without failing
// anything, so the shortcut is banned outright.
test('a tap on a paid drill names its kind, and the page reads it back', (t) => {
  const search = (href: string) => new URL(href, 'https://playpip.io').search
  const paid = DRILL_KINDS.filter((kind) => kind.membersOnly && kind.id !== 'calling-the-river')
  t.true(paid.length >= 7, `only ${paid.length} paid drills under "Every drill"`)
  for (const kind of paid) {
    const href = membershipForDrill(kind.id)
    t.is(tappedFeature(search(href))?.id, 'drills', kind.id)
    t.is(tappedDrill(search(href))?.id, kind.id, kind.id)
  }
  t.is(membershipForDrill('calling-the-river'), membershipFor('river'))
  t.is(tappedDrill('?for=drills&drill=which-hand-wins'), null, 'a free kind is not sold')
  t.is(tappedDrill('?for=drills&drill=calling-the-river'), null, 'the river has its own entry')
  t.is(tappedDrill('?for=omaha&drill=pot-odds'), null)
  t.is(tappedDrill('?for=drills&drill=nonsense'), null)
  t.is(tappedDrill('?for=drills'), null)
  for (const { path, code } of sources('src/components')) {
    t.notRegex(
      code,
      /featureForDrill/,
      `${path} builds a drill's link itself; use membershipForDrill()`,
    )
  }
})

// "Lessons with Webb" covers eight lessons, so a tap on one names which, the
// same as a drill. The two places a lesson is locked must send the name; the
// welcome flow's link is not a tap on a lesson and keeps the plain feature.
test('a tap on a paid lesson names it, and the page reads it back', (t) => {
  const search = (href: string) => new URL(href, 'https://playpip.io').search
  const paid = LESSONS.filter((lesson) => lesson.membersOnly)
  t.true(paid.length >= 8, `only ${paid.length} paid lessons`)
  for (const lesson of paid) {
    const href = membershipForLesson(lesson.id)
    t.is(tappedFeature(search(href))?.id, 'lessons', lesson.id)
    t.is(tappedLesson(search(href))?.id, lesson.id, lesson.id)
    t.true(lessonQuestions(lesson) > 0, `${lesson.id} asks nothing, so the page would say 0 times`)
    if (lesson.practice) t.notThrows(() => drillKind(lesson.practice as string), lesson.id)
  }
  t.is(tappedLesson('?for=drills&lesson=position'), null)
  t.is(tappedLesson('?for=lessons&lesson=nonsense'), null)
  t.is(tappedLesson('?for=lessons'), null)
  for (const path of [
    'src/components/learn/CourseShelf.tsx',
    'src/components/lessons/LessonScreen.tsx',
  ]) {
    const code = sources(path.slice(0, path.lastIndexOf('/'))).find((f) => f.path === path)?.code
    t.truthy(code, path)
    t.regex(code ?? '', /membershipForLesson\(/, `${path} sends a lesson tap without its name`)
  }
})

// "The members' shelf" covers sixteen things, so a tap on one names which, and
// says which deal it is. An item that comes with the membership must not say
// so twice (some shop blurbs end with it), and a priced one must say its price.
test('a tap on a members-only shop item names it, and the page reads it back', (t) => {
  const search = (href: string) => new URL(href, 'https://playpip.io').search
  const shelf = SHOP_ITEMS.filter((item) => item.membersOnly)
  t.true(shelf.length >= 10, `only ${shelf.length} members-only items`)
  for (const item of shelf) {
    const href = membershipForShopItem(item.id)
    t.is(tappedFeature(search(href))?.id, 'cosmetics', item.id)
    t.is(tappedShopItem(search(href))?.id, item.id, item.id)
    const line = tappedShopLine(item, formatChips)
    t.is(line.match(/membership/gi)?.length, item.price > 0 ? 2 : 1, `${item.id}: ${line}`)
    if (item.price > 0) t.true(line.includes(`${formatChips(item.price)} chips`), line)
    t.notRegex(line, /\$|\.\.|\s{2}/, `${item.id}: ${line}`)
  }
  const open = SHOP_ITEMS.find((item) => !item.membersOnly)
  t.truthy(open)
  t.is(tappedShopItem(`?for=cosmetics&item=${open?.id}`), null)
  t.is(tappedShopItem(`?for=drills&item=${shelf[0].id}`), null)
  t.is(tappedShopItem('?for=cosmetics&item=nonsense'), null)
  t.is(tappedShopItem('?for=cosmetics'), null)
  const path = 'src/components/menu/ShopDialog.tsx'
  const code = sources('src/components/menu').find((f) => f.path === path)?.code
  t.regex(code ?? '', /membershipForShopItem\(/, `${path} sends a shop tap without the item`)
})

// The spot dealt under a tapped drill is the drill's own, the same on every
// visit, and has what the felt draws: a board of the kind's size and a holding.
test('a sampled drill deals one fixed spot from its own generator', (t) => {
  t.true(SAMPLED_DRILLS.length >= 4)
  for (const id of SAMPLED_DRILLS) {
    const kind = drillKind(id)
    t.true(kind.membersOnly === true, `${id} is not a paid kind`)
    const spot = drillSample(id)
    t.deepEqual(drillSample(id), spot, `${id}: a fixed seed dealt two different spots`)
    t.is(spot.kind, id)
    t.deepEqual(spot, nextDrill(id, spot.seed, kindFloor(id)), `${id}: not what the drill deals`)
    t.is(spot.board.length, kind.boardCards, `${id}: board`)
    const holdings =
      (spot.hands?.length ?? 0) + spot.choices.filter((c) => c.cards.length > 1).length
    t.true(holdings > 0, `${id}: nothing for the felt to draw`)
  }
})

// The three packs play on a table, so their spot is drawn with the pack's own
// seat, stack or betting line. A spot missing what its table needs would draw
// a seat with no words, or a bet of nothing.
test('a sampled pack has what its table draws', (t) => {
  const open = drillSample(OPEN_PACK_ID)
  // OpenPack's `OPEN_WHERE` has a line for these four seats and no other.
  t.true(['utg', 'mp', 'co', 'btn'].includes(open.seat ?? ''), `open-or-fold seat ${open.seat}`)
  t.is(open.hands?.[0].cards.length, 2)

  const shove = drillSample(SHOVE_PACK_ID)
  t.truthy(shove.seat && shove.seat in SHOVE_WHERE, `shove-or-fold seat ${shove.seat}`)
  t.true((shove.shove?.stack ?? 0) > 0)
  t.is(shove.hands?.[0].cards.length, 2)

  const bet = drillSample(BET_PACK_ID)
  t.true((bet.calling?.bet ?? 0) > 0 && (bet.calling?.pot ?? 0) > 0)
  t.is(bet.line?.at(-1)?.street, 'river')
  t.is(bet.hands?.[0].cards.length, 2)
})

// Every paid kind a tap lands on "Every drill" for gets a spot, so no tap is
// answered with a name alone.
test('every paid drill under "Every drill" is sampled', (t) => {
  for (const kind of DRILL_KINDS) {
    if (kind.membersOnly && featureForDrill(kind.id) === 'drills') {
      t.true(SAMPLED_DRILLS.includes(kind.id), `${kind.id} is named but not dealt`)
    }
  }
})

test('every gated side-table family maps to a shipped feature', (t) => {
  // Five-Card Draw went free on 2026-12-20, so it has no feature to map to.
  for (const family of SIDE_SHELF.filter((f) => f.membersOnly)) {
    t.true(SHIPPED.has(featureForFamily(family)), `${family.id} maps to nothing on the page`)
  }
})

// A member table reached by its URL rather than its tile. It used to bounce to
// the side tables and say nothing, so the question the link asked went
// unanswered by the one page that answers it.
test('every gated table maps to a shipped feature, and a free one to nothing', (t) => {
  const gated = ALL_VENUES.filter((venue) => venue.membersOnly)
  t.true(gated.length >= 15, `only ${gated.length} gated tables`)
  for (const venue of gated) {
    const feature = featureForVenue(venue)
    t.true(feature !== null && SHIPPED.has(feature), `${venue.id} maps to ${feature}`)
  }
  for (const venue of VENUES) t.is(featureForVenue(venue), null, venue.id)
})

test('a table maps to the entry that names it, not just its shelf', (t) => {
  for (const room of DEEP_STACK_TABLES) t.is(featureForVenue(room), 'rooms', room.id)
  const study = venueById('study')
  t.truthy(study)
  if (study) t.is(featureForVenue(study), 'side-tables')
  const custom = venueById('custom')
  t.truthy(custom)
  if (custom) t.is(featureForVenue(custom), 'bots')
  for (const family of SIDE_SHELF.filter((f) => f.section === 'games' && f.membersOnly)) {
    for (const room of family.rooms) t.is(featureForVenue(room), family.id, room.id)
  }
  // A free game's rooms map to nothing: there is no padlock to answer for.
  for (const room of DRAW_TABLES) t.is(featureForVenue(room), null, room.id)
})

// The Deep Stack tap names each price's ladder twin as the same table with
// three times the chips, so that has to stay true of the config.
test('every Deep Stack price is its ladder twin with three times the chips', (t) => {
  for (const room of DEEP_STACK_TABLES) {
    const twin = deepStackTwin(room)
    t.truthy(twin, `${room.id} has no ladder table at ${room.buyIn}`)
    if (!twin) continue
    t.is(twin.startingStack, undefined, twin.id)
    t.is(room.startingStack, room.buyIn * 3, room.id)
    t.is(room.smallBlind, twin.smallBlind, room.id)
    t.is(room.bigBlind, twin.bigBlind, room.id)
    t.deepEqual(room.ai, twin.ai, room.id)
    t.is(room.handsPerLevel, DEEP_STACK_TABLES[0]?.handsPerLevel, room.id)
  }
})

// "Every side table" names four twists, so a tap on one names its family, from
// the tile and from a table's own URL. A games family has its own entry and
// sends no name.
test('a tap on a twist names its family, and the page reads it back', (t) => {
  const search = (href: string) => new URL(href, 'https://playpip.io').search
  const twists = SIDE_SHELF.filter((f) => f.section === 'twists' && f.membersOnly)
  t.true(twists.length >= 4, `only ${twists.length} paid twists`)
  for (const family of twists) {
    const href = membershipForFamily(family)
    t.is(tappedFeature(search(href))?.id, 'side-tables', family.id)
    t.is(tappedFamily(search(href))?.id, family.id, family.id)
    t.true(familyTableNames(family).length > 0, family.id)
    for (const room of family.rooms) {
      const url = membershipForVenue(room)
      t.truthy(url, room.id)
      if (featureForVenue(room) === 'side-tables') t.is(url, href, room.id)
    }
  }
  t.deepEqual(familyTableNames(SIDE_SHELF.find((f) => f.id === 'deep') ?? twists[0]), [
    'Deep Stack',
    'The Study',
  ])
  for (const family of SIDE_SHELF.filter((f) => f.section === 'games')) {
    t.is(membershipForFamily(family), membershipFor(family.id), family.id)
  }
  t.is(tappedFamily('?for=side-tables&table=omaha'), null, 'a game has its own entry')
  t.is(tappedFamily('?for=omaha&table=bounty'), null)
  t.is(tappedFamily('?for=side-tables&table=nonsense'), null)
  t.is(tappedFamily('?for=side-tables'), null)
  for (const venue of VENUES) t.is(membershipForVenue(venue), null, venue.id)
  for (const { path, code } of [...sources('src/components'), ...sources('src/app')]) {
    t.notRegex(code, /featureForFamily\(/, `${path} builds a family's link itself`)
  }
})

test('the page reads back what the tap sent, and nothing else', (t) => {
  const search = (href: string) => new URL(href, 'https://playpip.io').search
  t.is(tappedFeature(search(membershipFor('omaha')))?.id, 'omaha')
  t.is(tappedFeature(search(membershipFor('lessons')))?.title, 'Lessons with Webb')
  t.is(tappedFeature(''), null)
  t.is(tappedFeature('?for=nonsense'), null)
  // Shipped only in a build with a room server, so never advertised without
  // one, even by somebody typing the URL.
  t.is(
    tappedFeature('?for=multiplayer')?.id ?? null,
    process.env.NEXT_PUBLIC_ROOMS_URL ? 'multiplayer' : null,
  )
})

// Back from checkout, a new member gets a link to the place they tapped. A
// place that is not a page is a 404 in the first minute of a membership.
test('every place a feature links to is a page', (t) => {
  const drills = new Set<string>(DRILL_KINDS.map((kind) => kind.id))
  let seen = 0
  for (const feature of sellableFeatures()) {
    if (!feature.place) continue
    seen++
    const drill = feature.place.href.match(/^\/game\/drills\/([^/]+)$/)
    if (drill) {
      t.true(drills.has(drill[1]), `${feature.id} links to a drill that does not exist`)
      continue
    }
    const page = new URL(`../src/app${feature.place.href}/page.tsx`, import.meta.url)
    t.true(existsSync(page), `${feature.id} links to ${feature.place.href}, which has no page`)
  }
  t.true(seen >= 10, `only ${seen} features have a place`)
})

test('checkout hands the tap back, and only a feature id’s shape', (t) => {
  const checkout = readFileSync(
    new URL('../supabase/functions/checkout/index.ts', import.meta.url),
    'utf-8',
  )
  t.regex(checkout, /\/\^\[a-z-\]\{1,40\}\$\/\.test\(body\.for\)/)
  t.regex(
    checkout,
    /success_url: `\$\{SITE_URL\}\/membership\?joined=1\$\{tapped \? `&for=\$\{tapped\}` : ''\}#plans`/,
  )
})

test('a link to the old table builder lands on Play Bots, where it went', (t) => {
  t.is(tappedFeature('?for=custom-tables')?.id, 'bots')
})
