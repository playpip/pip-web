// The membership, in one file.
//
// **The price is written down once.** technology#52 asked for exactly this and
// the reason is the failure it prevents: a price that lives in the page, the
// settings row, the prompt, the Terms section and the Stripe config is five
// numbers that agree until the day one of them is edited. If £5.99 ever
// changes, it changes here and nowhere else.
//
// What this file is *not* is the entitlement check. Whether a given player is a
// member is `useEntitlement()` in src/store/entitlement.ts, which reads a row
// the client cannot write. This file only describes what a membership is and
// what comes with it. Keeping those apart is the point: a price list that could
// grant entitlement would be entitlement in a file anyone can edit.

/**
 * Carried by anything the membership gates: a drill kind, a venue, a cast
 * member, a cosmetic, a format.
 *
 * **Absent means free, and that is not a default anyone may change later.** A
 * new thing meant to be paid must carry this flag in the same commit that
 * registers it, or it is free by accident and the box the membership is priced
 * from empties itself on the way to being sold (technology#55).
 *
 * Rule 1 is what stops the flag travelling in the other direction, and on
 * 2026-09-20 it was narrowed: it now protects the **core game** — the ladder,
 * the Rail, the Daily, the freeroll — rather than everything that happened to
 * be free on a given day. The side tables moved behind the check in that same
 * change, before Stripe existed and before anybody could have relied on them.
 * `tests/sitDown.test.ts` holds the new line; docs/membership.md carries the
 * full account, including why this is the only time it happens.
 */
export interface MembersOnly {
  membersOnly?: boolean
}

/**
 * Does this player get this thing?
 *
 * One function for every gated surface in the app, so a venue, a drill and a
 * card back cannot come to different answers about the same player. `member`
 * comes from `useEntitlement()` and nothing here knows where that got it.
 *
 * Deliberately trivial. The interesting question — what counts as a member —
 * is decided once in lib/membership/entitlement.ts, and the reason this is one
 * line is that it must never become a second place where that is re-litigated.
 */
export function included(thing: MembersOnly, member: boolean): boolean {
  return member || !thing.membersOnly
}

/**
 * What a membership costs, in pounds — the base every other currency in
 * `MEMBERSHIP_PRICES` is set from.
 *
 * **Both prices are tax-inclusive** (`tax_behavior: 'inclusive'` on the Stripe
 * price), in every currency, so the number shown is the number that leaves the
 * customer's bank and the page never needs a "plus VAT". That is a deliberate
 * trade — our net varies by local rate instead — and at this price it is the
 * right one.
 *
 * **Adaptive Pricing is off** (CMO's call, cmo#71). With it on, Stripe converts
 * at checkout and builds a 2-4% fee into the rate, so the number on the page
 * stops being the number on the statement. Other currencies are fixed prices
 * of their own instead — see `MEMBERSHIP_PRICES`.
 */
export const MEMBERSHIP_PRICE = {
  /** Pence, so arithmetic never touches a float. */
  monthlyPence: 599,
  annualPence: 4900,
  /** One payment, a member for as long as Pip runs (cmo#252, 2026-11-19). */
  lifetimePence: 7900,
  currency: 'GBP',
  /** What the page and the settings row say. Derived nowhere — read them. */
  monthly: '£5.99',
  annual: '£49',
  lifetime: '£79',
} as const

/** The currencies the membership is sold in. GBP is the base every other one is set from. */
export type CurrencyCode = 'GBP' | 'USD' | 'EUR' | 'CNY'

/** What the membership costs in one currency. */
export interface LocalPrice {
  currency: CurrencyCode
  /** The symbol the page writes before a number. */
  symbol: string
  /** Minor units (pence, cents, fen), so arithmetic never touches a float. */
  monthlyMinor: number
  annualMinor: number
  /** The one lifetime payment, priced like the yearly: to the nearest whole unit. */
  lifetimeMinor: number
  /** What the page says. Pinned against the minor units by tests/membership.test.ts. */
  monthly: string
  annual: string
  lifetime: string
  /**
   * Units of this currency per pound when the price was set. **Not used to
   * charge anybody** — the prices above are fixed, and Stripe charges them as
   * written. It is here so the test can check a price was converted and rounded
   * rather than typed, and so the next person to reprice knows where they were.
   */
  ratePerGbp: number
}

/**
 * The membership in every currency we sell it in (Will, 2026-09-23: "convert to
 * nearest rounded currency for each region").
 *
 * **Fixed local prices, not conversion.** Each is its own number on the Stripe
 * price (`currency_options`), so an American pays exactly $7.99 and the page is
 * still telling the truth when it says the number shown is the number charged.
 * That is why Adaptive Pricing stays off (cmo#71): what it objected to was a
 * rate with a fee built into it, and there is no rate here at checkout at all.
 *
 * **The rounding rule is the pound's own shape**: the monthly price to the
 * nearest .99, the yearly to the nearest whole unit. Yuan are priced in whole
 * yuan both ways, which is how prices in China are written. Rates were set on
 * 2026-09-23; repricing is a deliberate act, never a live feed.
 *
 * Every price is tax-inclusive, like the pound's.
 */
export const MEMBERSHIP_PRICES: Record<CurrencyCode, LocalPrice> = {
  GBP: {
    currency: 'GBP',
    symbol: '£',
    monthlyMinor: MEMBERSHIP_PRICE.monthlyPence,
    annualMinor: MEMBERSHIP_PRICE.annualPence,
    lifetimeMinor: MEMBERSHIP_PRICE.lifetimePence,
    monthly: MEMBERSHIP_PRICE.monthly,
    annual: MEMBERSHIP_PRICE.annual,
    lifetime: MEMBERSHIP_PRICE.lifetime,
    ratePerGbp: 1,
  },
  USD: {
    currency: 'USD',
    symbol: '$',
    monthlyMinor: 799,
    annualMinor: 6600,
    lifetimeMinor: 10600,
    monthly: '$7.99',
    annual: '$66',
    lifetime: '$106',
    ratePerGbp: 1.34,
  },
  EUR: {
    currency: 'EUR',
    symbol: '€',
    monthlyMinor: 699,
    annualMinor: 5700,
    lifetimeMinor: 9200,
    monthly: '€6.99',
    annual: '€57',
    lifetime: '€92',
    ratePerGbp: 1.16,
  },
  CNY: {
    currency: 'CNY',
    symbol: '¥',
    monthlyMinor: 5800,
    annualMinor: 47000,
    lifetimeMinor: 75800,
    monthly: '¥58',
    annual: '¥470',
    lifetime: '¥758',
    ratePerGbp: 9.6,
  },
}

/** In the order the picker shows them. */
export const CURRENCIES: readonly CurrencyCode[] = ['GBP', 'USD', 'EUR', 'CNY']

/** Minor units as the page writes them: "£4.08", "$66", "¥39". */
export function formatPrice(minor: number, currency: CurrencyCode): string {
  const { symbol } = MEMBERSHIP_PRICES[currency]
  const whole = minor % 100 === 0
  return `${symbol}${(minor / 100).toFixed(whole ? 0 : 2)}`
}

/**
 * Stripe's price ids, from the environment.
 *
 * Not literals: the test-mode and live-mode ids differ, and a live id committed
 * to a public repo is a thing we would rather not explain. Undefined until the
 * Stripe account exists (technology#52 item C), and every caller has to cope
 * with that rather than assume — see `checkoutReady()`.
 */
export const MEMBERSHIP_PRICE_IDS = {
  monthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY,
  annual: process.env.NEXT_PUBLIC_STRIPE_PRICE_ANNUAL,
  lifetime: process.env.NEXT_PUBLIC_STRIPE_PRICE_LIFETIME,
} as const

/**
 * Is lifetime on sale on the web? (cmo#252, 2026-11-19.)
 *
 * **The switch is the price id.** Built and shipped before it is sold: until
 * `NEXT_PUBLIC_STRIPE_PRICE_LIFETIME` is set in the build, nothing shows it,
 * so the phase 1 read is not muddied by a third plan. Never in the store app,
 * which sells through the store and may not point at another way to pay.
 */
export function lifetimeOnSale(): boolean {
  return checkoutReady() && Boolean(MEMBERSHIP_PRICE_IDS.lifetime)
}

/**
 * What the lifetime plan card says (Will, 2026-11-19: "support an early games
 * startup, self funded, help us grow"; 2026-11-22: one line on the card, not a
 * panel of its own, and "over 250,000"; 2026-12-23: "over 400,000"). Here so the number is changed in one
 * place as it grows.
 *
 * The number is the homepage's own (hands played, `functions/index.ts`), written
 * as "over" a round figure so it stays true as the count climbs. No count of
 * players reaches 2,000 (291 accounts, 1,024 profiles made by 15 Nov), and
 * "just passed" goes stale. "For as long as Pip runs", never "for good": the
 * terms say lifetime is not forever.
 */
export const LIFETIME_PITCH = {
  badge: 'Back Pip',
  line: 'Pip is early and self-funded, with over 400,000 hands played. One payment helps us grow.',
} as const

/**
 * Can anybody actually buy this yet?
 *
 * False in every build until the Stripe ids are configured, and the join button
 * reads this rather than rendering hopefully. **A button that starts a checkout
 * which cannot complete is worse than no button**, and until item C lands that
 * is the only checkout we have.
 */
export function checkoutReady(): boolean {
  return Boolean(MEMBERSHIP_PRICE_IDS.monthly && MEMBERSHIP_PRICE_IDS.annual)
}

/**
 * One thing the membership includes.
 *
 * `shipped` is the field that keeps this honest, and it is not bookkeeping.
 * The page built from this list is a sales page, and a sales page listing a
 * feature that does not exist is the exact thing the ROADMAP's "How Pip pays
 * for itself" section exists to catch us doing. So the page renders `shipped`
 * entries and nothing else, and `tests/membership.test.ts` fails the build if
 * an unshipped entry is ever marked as sellable.
 *
 * Flip `shipped` in the commit that ships the feature. Never before it, and
 * never "it's nearly done".
 */
export interface MembershipFeature {
  id: string
  /** The name a player would use for it. */
  title: string
  /** One line. What you get, in plain words, no adjectives doing work. */
  blurb: string
  /** A handful of words, under its picture on `/membership`. The blurb is the full account. */
  line: string
  /** Live in the app right now. Nothing else may be advertised. */
  shipped: boolean
  /**
   * Where it lives in the app, for the link a new member gets back from
   * checkout when this is what they tapped. Absent where there is no single
   * place to send them (it happens at a table, or in a dialog).
   */
  place?: { href: string; name: string }
  /**
   * Built, but only usable where something outside the static site is
   * switched on. `rooms`: the multiplayer server, which a build reaches through
   * NEXT_PUBLIC_ROOMS_URL. A build without it has no tables to sit at, so it
   * sells nothing that needs them. `rating`: the Pip Rating's server
   * (docs/rating.md), switched on with NEXT_PUBLIC_RATING once it is live.
   */
  needs?: 'rooms' | 'rating'
}

/**
 * Everything the membership includes, shipped or not.
 *
 * Kept in one list rather than split into shipped/coming so that the two cannot
 * drift apart, and so the honest question — "is this real yet?" — is a field on
 * the thing rather than which array it was filed in.
 */
export const MEMBERSHIP_FEATURES: readonly MembershipFeature[] = [
  {
    // Multiplayer (2026-10-11), first because it is the headline. The tables
    // run on a separate Worker (rooms/, docs/multiplayer.md), so it is only for
    // sale in a build that points at one: see `needs`.
    id: 'multiplayer',
    title: 'Multiplayer',
    line: 'Open a room whenever you like, send the code, and deal.',
    blurb:
      'Open a room whenever you like, up to eight seats, send your friends the code, and deal. Turn your camera on and your face takes your seat at the table; turn your mic on and talk while you play. Or make it a slow game, with an hour to a day for each move and the clock stopped in your quiet hours. Friends join free with a Pip account. Or open your table to anyone, and players sit down from the open tables list. Nobody at the table ever sees your Roll or your rank.',
    shipped: true,
    needs: 'rooms',
    place: { href: '/game/multiplayer', name: 'multiplayer' },
  },
  {
    // Lessons with Webb (2026-09-23). The whole course is built as of
    // 2026-12-24: nine lessons across Levels 2–5, each ending in its practice
    // pack, and Level 1 (the tour and a first lesson) free. The blurb counts what exists, so a
    // lesson added later changes the number here in the same commit.
    id: 'lessons',
    title: 'Lessons with Webb',
    line: 'Webb deals a hand, asks what you would do, then tells you why.',
    blurb:
      'Webb sits you down at the felt, deals a real hand, and stops to ask you what you would do before he tells you why. Ten lessons across four levels — starting hands and position, outs, pot odds, bet sizing and when to check, stack sizes, then ranges, bluffing and the regulars — each ending in ten hands of practice. Level 1, the first hands, is free for everyone.',
    shipped: true,
    place: { href: '/learn', name: 'the lessons' },
  },
  {
    id: 'drills',
    title: 'Every drill',
    line: 'Real spots, marked by the engine: outs, odds, calls and shoves.',
    blurb:
      'Your mistakes from your own games, open or fold, facing a raise, which five play, count your outs, pot odds, who gets there, calling the river, bet or check, when to check, shove or fold, and the play-it-out mode — graded by the engine, never metered, and pitched at the level you are actually reading at. "What have you got?" and "Which hand wins?" stay free for everyone, forever.',
    shipped: true,
    place: { href: '/game/drills', name: 'the drills' },
  },
  {
    // The first practice pack (2026-09-23). A drill kind in the registry, but
    // listed on its own because it is the first one that teaches before it
    // asks, and the one the report's leak cards send you to.
    id: 'river',
    title: 'Calling the river',
    line: 'A big bet on the last card. Call or fold, then see what they had.',
    blurb:
      'A bet in front of you on the last card, and nothing left to come. A short lesson, then ten spots on the felt: fold or call, and see exactly what they were betting with — the value hands you beat, the misses, the hands that beat you. Only ever asked where the answer holds whether they bluff a little or a lot.',
    shipped: true,
    place: { href: '/game/drills/calling-the-river', name: 'Calling the river' },
  },
  {
    id: 'rooms',
    // Was "Four member rooms", naming The Lock-In, The Back Room, The Rematch
    // and Last Orders — none of which have existed since they collapsed into
    // Deep Stack (2026-09-19). A sales page naming four rooms a buyer cannot
    // find is the exact failure this list's `shipped` flag exists to prevent,
    // arriving by a different door: the feature was real, the names went stale.
    title: 'Deep Stack, at five prices',
    line: 'Three times the chips and a slow clock.',
    blurb:
      'Three times the usual chips and a slow clock, from 750 up to 40,000. Post-flop poker where the stacks are deep enough to actually play it. Ordinary tables in every other way: a win pays onto your Roll like any other.',
    shipped: true,
    place: { href: '/game/side', name: 'the side tables' },
  },
  {
    // Play Bots (Will, 2026-12-23). Some of every level are free (`free` in
    // config/bots.ts), and so is the standing challenger. tests/bots.test.ts
    // holds the counts in the blurb to the roster.
    id: 'bots',
    title: 'Every bot, at a table you set up',
    line: 'Beginner to advanced, each with a rating.',
    blurb:
      'Forty players from beginner to advanced, each showing the Pip Rating they play at. Pick one and play them one-on-one, or fill a table with up to seven, for chips or for nothing. Six of them are free for everyone, with some at every level; the membership opens the rest, and the table settings with them: deeper stacks, faster or slower blinds, and a bounty on every head.',
    shipped: true,
    place: { href: '/game/bots', name: 'the bots' },
  },
  {
    id: 'omaha',
    title: 'Pot-Limit Omaha',
    line: 'Four cards each. Use exactly two.',
    blurb:
      'Four cards each, and you must use exactly two of them with exactly three from the board. Pot-limit betting, deep stacks, and the same cast you already know. A genuinely different game, at The Big Pot.',
    shipped: true,
    place: { href: '/game/side', name: 'the side tables' },
  },
  {
    id: 'shortdeck',
    title: 'Short Deck',
    line: '36 cards, and a flush beats a full house.',
    blurb:
      'Thirty-six cards — the deuces through fives are thrown away — and two rules come with them: a flush beats a full house, and the ace plays low under the six, so A-6-7-8-9 is a straight. Far more of it connects. Three stakes.',
    shipped: true,
    place: { href: '/game/side', name: 'the side tables' },
  },
  {
    id: 'hilo',
    title: 'Omaha Hi-Lo',
    line: 'The best hand and the best low split the pot.',
    blurb:
      'Every pot cut in half: one half to the best hand, the other to the best low — five different ranks, all eight or lower, ace counting as one. You still use exactly two from your hand for each half, and they are rarely the same two.',
    shipped: true,
    place: { href: '/game/side', name: 'the side tables' },
  },
  {
    id: 'side-tables',
    title: 'Every side table',
    line: 'Fast, heads-up, bounty and deep.',
    blurb:
      'Fast, Heads-Up, Bounty and Deep — the game you know with one screw turned, at twelve stakes between them. None of them gate your climb up the free ladder.',
    shipped: true,
    place: { href: '/game/side', name: 'the side tables' },
  },
  {
    // Quick games (2026-11-04): short single-player rounds with a score, in
    // their own row at the top of the side tables (config/quickGames). One
    // free round of each a day for everybody else (lib/quick/rounds). The
    // blurb names every game in QUICK_GAMES; add one, name it here.
    id: 'quick-games',
    title: 'Quick games',
    line: 'Short rounds with a score at the end.',
    blurb:
      'Short games for a spare minute, each a round with a score at the end. Poker Solitaire: 25 cards dealt one at a time onto a five by five grid, and every row and column scores as a poker hand; or a Puzzle, all 25 face up to swap until you make a target that can always be made, with a Daily puzzle that is the same for everyone. Ten Hands: ten fast hands of Hold’em against the regulars from 1,000 chips, and what you finish with is the score. Mystery Card: Hold’em where one of your two cards stays face down, to you too, until the river. Play as many rounds as you like; without the membership it is one free round of each a day. Your best is yours alone: no leaderboard, and nothing touches your Roll.',
    shipped: true,
    place: { href: '/game/side', name: 'the side tables' },
  },
  {
    id: 'blackjack',
    title: 'Blackjack',
    line: 'Three houses, each honest about its edge.',
    blurb:
      'It is not poker and we are not going to pretend otherwise: there are no opponents, no position and nothing to out-play, because the dealer draws to seventeen whatever you do. Three houses, and each one tells you its edge before you sit down. A curiosity, priced honestly.',
    shipped: true,
    place: { href: '/game/side', name: 'the side tables' },
  },
  {
    id: 'coaching',
    title: 'Your report',
    line: 'What you do well, what is costing you, and one thing to work on.',
    blurb:
      'A report on how you play, counted from every hand: what you do well, what to work on, and one thing to try for each, with the hands it happened in. It keeps to one thing at a time and shows whether that is improving since you started on it. Your first report is free; the read on each hand stays free for everyone.',
    shipped: true,
    place: { href: '/game/report', name: 'your report' },
  },
  {
    // The Pip Rating (Will, 2026-11-04): the number is free for everyone and
    // public on the leaderboard; members get the breakdown. Only for sale in
    // a build that has the rating switched on: see `needs`.
    id: 'rating',
    title: 'Your Pip Rating, in full',
    line: 'See it day by day, and what is moving it.',
    blurb:
      'Everyone gets a Pip Rating, from how close each call, fold and opening move is to the best play, and a place on the leaderboard. Members also see it drawn day by day, and which kinds of decision are moving it, so you know what to work on.',
    shipped: true,
    needs: 'rating',
  },
  {
    // Webb's week (Will, 2027-01-02, docs/training.md): the report's finding
    // turned into something to do about it.
    id: 'plan',
    title: 'A plan from Webb, every week',
    line: 'One thing to work on from your own games, and what to do about it.',
    blurb:
      'On Monday Webb picks the thing costing you most in your own games and sets three jobs: a lesson, twenty spots of practice and three tournaments to use it in. By Sunday he has counted how often it happened this week against before. Too few hands and he says so. Next Monday, something else.',
    shipped: true,
    place: { href: '/game/week', name: 'Webb’s week' },
  },
  {
    // After hours (Will, 2027-01-02): LATE_TABLES in config/venues.
    id: 'after-hours',
    title: 'After hours',
    line: 'The ladder’s ten rooms again, late, for players who have won it.',
    blurb:
      'Win The Main Event and pass Webb’s Tournaments exam, and the ladder’s ten rooms open again once the crowd has gone home. The regulars come from three rooms further up, the blinds climb faster, and the last four rooms seat eight. A road of its own, with its own steps and marks.',
    shipped: true,
    place: { href: '/game/late', name: 'After hours' },
  },
  {
    id: 'progress',
    title: 'A rating on every drill that prices a hand',
    line: 'Every paid drill keeps a rating that moves as you do.',
    blurb:
      'The eight membership drills each keep a rating that moves both ways, and your stats draw it spot by spot, next to how often you are right and your best run, the same way they already do for the two free drills. No streaks and no clock: it is exactly where you left it whenever you come back.',
    shipped: true,
    place: { href: '/stats', name: 'your stats' },
  },
  {
    id: 'review',
    title: 'Game review',
    line: 'Every move you made, rated, with the best move for each mistake.',
    blurb:
      'Go back through any game you have played, move by move. Each move of yours is rated on the cards you could see, never on how the hand turned out, and every mistake shows the best move. Without the membership it is one full review a day and the summary of every game; members review every game, as often as they like. Every Hold’em table bar the bounties, and your multiplayer games, with only the cards you saw at the table.',
    shipped: true,
    place: { href: '/game/games', name: 'your games' },
  },
  {
    id: 'god-view',
    title: 'Watch it out after you bust',
    line: 'Bust, and watch it to the end with every card face up.',
    blurb:
      'Stay at the table when you are knocked out and see it played down to one, every hand face up. Tap anyone still in for their cards and their chance of taking it. Only ever once you are out, so there is nothing to act on.',
    shipped: true,
  },
  {
    // Avatars built part by part (pip-web#259, 2026-10-23). Its own entry, not
    // a clause in the shelf's blurb, so the page can show it and a locked
    // Customise tap lands on it. No `place`: it lives in Edit player, a dialog.
    id: 'avatar',
    title: 'Build your own face',
    line: 'Hair, hats, glasses: one feature at a time.',
    blurb:
      'Shuffle gives everybody a face. Members choose theirs one feature at a time — hair or a hat, eyes, brows, mouth, nose, glasses, beard, top and what your hands are doing — with the face drawn big while you pick. It sits with you at every table, in rooms with friends and on every hand you share.',
    shipped: true,
  },
  {
    // Was "Member card backs", described as "one per member room, in that
    // room's colour" — which named rooms that stopped existing when they
    // collapsed into Deep Stack, the same way the `rooms` entry above did. The
    // backs outlived the rooms, and there are five categories now.
    id: 'cosmetics',
    title: 'The members’ shelf',
    line: 'Foil card backs, gilt rings and table finishes.',
    blurb:
      'Card backs that wear a real foil, a gilt ring round your avatar, a brass dealer button, a deep sound for the table and two more table finishes. Some come with the membership; the rest the membership lets you buy with chips you won — and anything you spend chips on stays yours for good, membership or not. Nothing in the Chip Shop is ever payable in money.',
    shipped: true,
  },
  {
    // The daily reward (Will, 2026-10-25): members get double the chips on
    // every claim. The streak items are the same for everybody.
    id: 'daily-reward',
    title: 'Double daily rewards',
    line: 'Twice the chips, every day you come back.',
    blurb:
      'Come back each day and claim chips counted in buy-ins at the last table you beat on the ladder: one on day 1, three by day 7, and three every day after that while the streak lasts. Members get double, so six buy-ins a day once the week is done. The streak items and the Regulars’ Table are the same for everybody.',
    shipped: true,
  },
]

/** The ones a page may advertise. */
export function sellableFeatures(): readonly MembershipFeature[] {
  return MEMBERSHIP_FEATURES.filter(
    (feature) =>
      feature.shipped &&
      (feature.needs !== 'rooms' || Boolean(process.env.NEXT_PUBLIC_ROOMS_URL)) &&
      (feature.needs !== 'rating' || process.env.NEXT_PUBLIC_RATING === '1'),
  )
}

/**
 * What `/membership` leads with: the two things most people join for, each a
 * group of features from the list above (Will, 2026-11-02). Everything else on
 * the list is shown below them, smaller. A pillar shows the features in it that
 * are for sale, and none at all if none are.
 */
export const MEMBERSHIP_PILLARS = [
  {
    id: 'better',
    title: 'Get better',
    lede: 'A review of every game with the best move for each mistake, a report on what to work on, and the drills and lessons to fix it.',
    ids: ['coaching', 'review', 'drills', 'lessons'],
  },
  {
    id: 'multiplayer',
    title: 'Play with friends, no limits',
    lede: 'Host a room or a slow game whenever you like, for friends or open to anyone. Your friends join free.',
    ids: ['multiplayer'],
  },
] as const

/**
 * The things `/membership` draws in its row of pictures, in order. One that is
 * not for sale in a build is left out; anything not here or in a pillar is still
 * named in the full list below them.
 */
export const MEMBERSHIP_SHOWCASE = [
  'bots',
  'omaha',
  'shortdeck',
  'hilo',
  'blackjack',
  'side-tables',
  'rooms',
  'quick-games',
  'avatar',
  'cosmetics',
] as const

/**
 * The two promises that bound what the membership may ever contain.
 *
 * Here as strings because they are said out loud on `/membership` rather than
 * only kept in docs. A rule the customer can read is a rule we can be held to,
 * which is the whole mechanism this product's positioning runs on.
 */
export const MEMBERSHIP_PROMISES = [
  'The core game is free forever: the ten-venue ladder, the Rail, the Daily and the freeroll. The membership adds to it and never takes from it.',
  'Nothing you can buy changes a hand — not the cards, the odds, what you are shown, or a rebuy.',
] as const

/**
 * The daily free member game, said once (lib/membership/taste).
 *
 * The page, the README and the roadmap all say this, and they say it from here
 * or are pinned to it by `tests/membership.test.ts` and `tests/roadmapDrills.test.ts`.
 * Blackjack and Play Bots are left out on purpose: neither is one game
 * you sit down to and finish.
 */
export const DAILY_FREE_GAME =
  'One member game a day is free without joining: any one poker table on the side tables shelf, Omaha and Short Deck included. It comes back at midnight UTC.'

/**
 * Where the cancel button is, said plainly.
 *
 * On the page on purpose (technology#52 item 6). "cancel pip membership" is a
 * query typed by somebody who wants to cancel, and landing them on a sales page
 * serves the wrong intent. It is also the single best proof of the
 * "cancel any time" claim, sitting on the page that makes it.
 */
export const HOW_TO_CANCEL =
  'Settings → Membership → Manage. One click to the portal, one to cancel. It runs to the end of the period you have paid for. Stripe asks why once, and you can skip it.'

/**
 * The version of `/terms` a player agrees to when they join.
 *
 * Sent to checkout with their consent to start straight away and recorded on
 * the Stripe session and subscription, so a dispute or a cancellation request
 * months later can be answered with which terms were on the page. Bump it when
 * the membership section of `/terms` changes in substance, not for typos.
 */
export const TERMS_VERSION = lifetimeOnSale() ? '2026-11-19' : '2026-11-02'

/**
 * Who actually sells the membership.
 *
 * Pip is sold through Ava Technologies' Stripe account, shared with its other
 * projects, so this name — not Pip's — is on the Checkout page, the receipt
 * and the card statement. A charge from a company the buyer has never heard of
 * is the commonest cause of a chargeback on a small subscription, so `/terms`
 * and the join box both say it before anybody pays. Same details as Probus's
 * `COMPANY` (probus/apps/web/src/content/legal.ts); keep them in step.
 */
export const SELLER = {
  name: 'Ava Technologies Global Ltd',
  number: '13299701',
  registeredIn: 'England and Wales',
  address: '8 Bridgeland Street, Bideford, EX39 2PZ, United Kingdom',
  /** The account's shortened descriptor plus the suffix set on the Pip product. */
  statement: 'AVA TECH* PIP',
} as const

/**
 * Where a locked tap goes: `/membership`, opened on the thing that was tapped.
 *
 * Somebody who taps a padlocked Omaha table has asked one question, and the
 * page used to answer it fourth, below a hero, four counts and a list of
 * tools. With `?for=<feature id>` the page puts that feature's own entry first
 * (`TappedFor` in components/membership). It is still the same page, still
 * only reached by a deliberate tap, so nothing here appears to anybody who
 * did not ask (docs/membership.md: invited, never uninvited).
 *
 * An id that is not a shipped feature falls back to the plain page rather than
 * an error, and `tests/membershipFor.test.ts` fails the build on any call site
 * naming one.
 */
export function membershipFor(featureId: string): string {
  return `/membership?for=${encodeURIComponent(featureId)}`
}

/** The shipped feature a `?for=` names, or null for anything else. */
export function tappedFeature(search: string): MembershipFeature | null {
  const asked = new URLSearchParams(search).get('for')
  // Links to the old table builder: it is part of Play Bots now.
  const id = asked === 'custom-tables' ? 'bots' : asked
  return sellableFeatures().find((feature) => feature.id === id) ?? null
}

/**
 * The feature a drill kind is sold as. Calling the river has an entry of its
 * own because it teaches before it asks; every other paid kind is "Every drill".
 */
export function featureForDrill(kindId: string): string {
  return kindId === 'calling-the-river' ? 'river' : 'drills'
}

/**
 * The feature a side-table family is sold as. The four games that are not
 * Hold'em each have an entry named by the family's id; the twists (Fast,
 * Heads-Up, Bounty, Deep) share "Every side table", whose blurb names all four.
 */
export function featureForFamily(family: { id: string; section: 'games' | 'twists' }): string {
  return family.section === 'games' ? family.id : 'side-tables'
}
