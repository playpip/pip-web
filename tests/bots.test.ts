import test from 'ava'
import {
  BOT_BOUNTIES,
  BOT_DEPTHS,
  BOT_LEVELS,
  BOT_SPEEDS,
  BOTS,
  botById,
  botLocked,
  botProfile,
  botRating,
  botsVenue,
  levelOf,
  openBotTable,
  MAX_BOTS,
  refuseBots,
  stakeFor,
  STANDARD_RULES,
  stakesFor,
} from '@/config/bots'
import { HANDS_PER_LEVEL } from '@/config/blinds'
import { CAST, characterById, draftCast, profileFor } from '@/config/cast'
import { MEMBERSHIP_FEATURES } from '@/config/membership'
import { cashOutValue, featureForVenue, houseStack, ratedVenue, VENUES } from '@/config/venues'
import { CHALLENGEABLE_CAST } from '@/lib/challenge'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { migrateProfile } from '@/store/profile'

const friendly = (...botIds: string[]) => ({ botIds, friendly: true, buyIn: 0 })
const chips = (buyIn: number, ...botIds: string[]) => ({ botIds, friendly: false, buyIn })

test('every bot is one character, and everybody who roams the ladder is a bot', (t) => {
  t.is(new Set(BOTS.map((b) => b.id)).size, BOTS.length)
  for (const bot of BOTS) t.truthy(characterById(bot.id), bot.id)
  const ids = BOTS.map((b) => b.id)
  for (const ch of CHALLENGEABLE_CAST) t.true(ids.includes(ch.id), ch.id)
  for (const ch of CAST.filter((c) => c.only?.includes('bots'))) t.true(ids.includes(ch.id), ch.id)
})

test('the page reads softest to hardest, by rating', (t) => {
  const ratings = BOTS.map(botRating)
  t.deepEqual(
    ratings,
    [...ratings].sort((a, b) => a - b),
  )
})

test('every level is worth opening, and has somebody free in it', (t) => {
  for (const level of BOT_LEVELS) {
    const bots = BOTS.filter((b) => levelOf(b) === level.id)
    t.true(bots.length >= 10, `${level.id}: ${bots.length}`)
    t.true(
      bots.some((b) => b.free),
      level.id,
    )
    for (const b of bots) t.true(botRating(b) >= level.from && botRating(b) < level.to, b.id)
  }
})

test('the membership page counts the roster it sells', (t) => {
  const blurb = MEMBERSHIP_FEATURES.find((f) => f.id === 'bots')?.blurb ?? ''
  t.is(BOTS.length, 42)
  t.regex(blurb, /^Forty-two players/)
  t.is(BOTS.filter((b) => b.free).length, 6)
  t.regex(blurb, /Six of them are free/)
  t.is(MAX_BOTS, 7)
  t.regex(blurb, /up to seven/)
})

test('a bot plays the game it was rated on, whoever else sits down', (t) => {
  const venue = botsVenue(friendly('nigel', 'webb'))
  for (const id of ['nigel', 'webb']) {
    const bot = botById(id)
    const ch = characterById(id)
    if (!bot || !ch) return t.fail(id)
    const own = botProfile(bot)
    for (const form of ['quiet', 'usual', 'loud'] as const)
      t.deepEqual(profileFor(venue, ch, form), own)
    // The ranged AI is the seat's to have, not the table's.
    t.deepEqual(tableAi(own, venue), tableAi(own, { ai: own }))
  }
  t.is(tableAi(botProfile(BOTS[0]), venue).experiment, undefined)
})

test('exactly the bots who were picked sit down', (t) => {
  for (const ids of [
    ['ted'],
    ['webb', 'nigel', 'rosa'],
    BOTS.slice(0, MAX_BOTS).map((b) => b.id),
  ]) {
    const venue = botsVenue(friendly(...ids))
    t.is(venue.seats, ids.length + 1)
    t.deepEqual(
      draftCast(venue, venue.seats - 1)
        .map((ch) => ch.id)
        .sort(),
      [...ids].sort(),
    )
  }
})

test('a friendly game takes nothing and pays nothing', (t) => {
  const venue = botsVenue(friendly('doris', 'webb'))
  t.is(venue.buyIn, 0)
  t.is(venue.prize, 0)
  t.true(houseStack(venue))
  t.is(cashOutValue(venue, 3_000), 0)
  t.true(ratedVenue(venue))
})

test('for chips, the winner takes what everybody paid and not a chip more', (t) => {
  for (const { buyIn } of VENUES) {
    const venue = botsVenue(chips(buyIn, 'webb', 'ingrid'))
    t.is(venue.prize, buyIn * 3)
    t.false(houseStack(venue))
    t.is(cashOutValue(venue, buyIn), buyIn)
  }
})

test('the weakest bot at the table sets the most it can be played for', (t) => {
  t.deepEqual(stakesFor(['nigel']), [VENUES[0].buyIn])
  t.deepEqual(stakesFor(['webb', 'nigel']), stakesFor(['nigel']))
  t.is(stakesFor(['webb']).at(-1), VENUES.at(-1)?.buyIn)
  // Never a price whose own table plays better than the bot, bar the first.
  for (const bot of BOTS)
    for (const price of stakesFor([bot.id]).slice(1))
      t.true((VENUES.find((v) => v.buyIn === price)?.ai.skill ?? 1) <= bot.skill)
  t.truthy(refuseBots(chips(VENUES[1].buyIn, 'webb', 'nigel')))
  t.is(refuseBots(chips(VENUES[0].buyIn, 'webb', 'nigel')), null)
})

test('the stake offered is asked for, or modest', (t) => {
  const stakes = stakesFor(['webb'])
  t.is(stakeFor(['webb'], stakes[3], 0), stakes[3])
  t.is(stakeFor(['nigel'], stakes[3], 1e9), stakes[0])
  t.is(stakeFor(['webb'], null, stakes[2] * 10), stakes[2])
  t.is(stakeFor(['webb'], null, 0), stakes[0])
})

test('a hand-edited table is refused', (t) => {
  t.is(refuseBots(friendly('ted')), null)
  t.truthy(refuseBots(friendly()))
  t.truthy(refuseBots(friendly('ted', 'ted')))
  t.truthy(refuseBots(friendly('pearl')))
  t.truthy(refuseBots(friendly(...BOTS.slice(0, MAX_BOTS + 1).map((b) => b.id))))
  t.truthy(refuseBots(chips(123, 'ted')))
})

test('one locked bot makes the table a member’s, and free ones never do', (t) => {
  const free = BOTS.filter((b) => b.free).map((b) => b.id)
  t.falsy(botsVenue(friendly(...free)).membersOnly)
  const locked = BOTS.find((b) => !b.free)
  if (!locked) return t.fail()
  const venue = botsVenue(friendly(free[0], locked.id))
  t.true(venue.membersOnly)
  t.is(featureForVenue(venue), 'bots')
  t.true(botLocked(locked, false))
  t.false(botLocked(locked, true))
})

test('an unfinished game is finished for what was paid into it', (t) => {
  const seats = [
    { isHuman: true },
    { isHuman: false, characterId: 'webb' },
    { isHuman: false, characterId: 'ingrid' },
  ]
  t.deepEqual(openBotTable({ seats, cashInvested: 0 }), botsVenue(friendly('webb', 'ingrid')))
  t.deepEqual(openBotTable({ seats, cashInvested: 100 }), botsVenue(chips(100, 'webb', 'ingrid')))
  t.is(openBotTable({ seats: [{ isHuman: true }], cashInvested: 0 }), undefined)
})

// --- table settings: what is left of the table builder --------------------------

const everyRules = BOT_DEPTHS.flatMap((depth) =>
  BOT_SPEEDS.flatMap(({ hands }) =>
    BOT_BOUNTIES.map((bounty) => ({ depth, handsPerLevel: hands, bounty })),
  ),
)

test('no setting changes how a bot plays, or pays out more than was paid in', (t) => {
  for (const { buyIn } of VENUES) {
    const plain = botsVenue(chips(buyIn, 'webb', 'ingrid', 'kenji'))
    for (const rules of everyRules) {
      const venue = botsVenue({ ...chips(buyIn, 'webb', 'ingrid', 'kenji'), rules })
      t.deepEqual(venue.seatAi, plain.seatAi)
      t.is(venue.prize + (venue.bounty ?? 0) * 3, buyIn * 4)
      t.true(venue.prize > buyIn, `${buyIn}: winning is not worth it`)
      // Three times the stack is still one buy-in when you stand up.
      t.is(cashOutValue(venue, venue.startingStack ?? 0), buyIn)
    }
  }
})

test('a standard table is its price’s own, and settings are the membership’s', (t) => {
  for (const rung of VENUES) {
    const venue = botsVenue(chips(rung.buyIn, 'webb'))
    t.deepEqual(venue, botsVenue({ ...chips(rung.buyIn, 'webb'), rules: STANDARD_RULES }))
    t.is(venue.startingStack, rung.buyIn)
    t.is(venue.handsPerLevel, rung.handsPerLevel ?? HANDS_PER_LEVEL)
  }
  t.falsy(botsVenue({ ...friendly('ted'), rules: STANDARD_RULES }).membersOnly)
  t.true(botsVenue({ ...friendly('ted'), rules: { ...STANDARD_RULES, depth: 2 } }).membersOnly)
})

test('a bounty needs a prize and somebody else left to play', (t) => {
  const rules = { ...STANDARD_RULES, bounty: 1 / 4 }
  t.is(botsVenue({ ...friendly('ted', 'gus'), rules }).bounty, undefined)
  t.is(botsVenue({ ...chips(100, 'ted'), rules }).bounty, undefined)
  t.is(botsVenue({ ...chips(100, 'ted', 'gus'), rules }).bounty, 25)
})

test('settings are re-checked, and an open game keeps the ones it was dealt', (t) => {
  const rules = { depth: 3, handsPerLevel: 14, bounty: 1 / 8 }
  t.is(refuseBots({ ...friendly('ted'), rules }), null)
  t.truthy(refuseBots({ ...friendly('ted'), rules: { ...rules, depth: 50 } }))
  t.truthy(refuseBots({ ...friendly('ted'), rules: { ...rules, handsPerLevel: 1 } }))
  t.truthy(refuseBots({ ...chips(100, 'ted'), rules: { ...rules, bounty: 9 } }))
  const seats = ['ted', 'gus'].map((characterId) => ({ isHuman: false, characterId }))
  const spec = { ...chips(100, 'ted', 'gus'), rules }
  t.deepEqual(openBotTable({ seats, cashInvested: 100, rules }), botsVenue(spec))
})

test('a table built before v42 comes over as the last picks', (t) => {
  const customTable = {
    seats: 6,
    buyIn: 2_000,
    depth: 2,
    handsPerLevel: 9,
    bounty: 250,
    castIds: ['webb', 'gus'],
  }
  const p = migrateProfile({ customTable, botTable: null }, 41)
  t.deepEqual(p.botTable, {
    botIds: ['webb', 'gus'],
    friendly: false,
    buyIn: 2_000,
    rules: { depth: 2, handsPerLevel: 0, bounty: 1 / 8 },
  })
  t.is(migrateProfile({ customTable: { ...customTable, castIds: [] } }, 41).botTable ?? null, null)
})
