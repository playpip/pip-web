import { readdirSync, readFileSync } from 'node:fs'
import test from 'ava'

// /privacy used to say we count "a couple of milestones (someone made a profile,
// someone played their first hand)". By the time it said that, sync had been
// recording `sync-signed-up` and `sync-conflict` for weeks. The sentence was not
// a lie anyone told; it was true when written and nobody went back to it.
//
// The page now enumerates every event by name, which is better copy and a
// bigger liability: it is false the moment somebody adds a sixth `track()` call.
// A privacy page is exactly the document where "we forgot to update it" is not
// an available excuse, and no gate anywhere could see the drift.
//
// So this is the gate. Add an event and the build fails until you say, here,
// what it is called on /privacy. Then it checks that description is really on
// the page. The registry is the point of friction: it makes describing the event
// to players part of shipping it, rather than a thing to remember afterwards.

/**
 * Every analytics event the app can send, and the words on /privacy that tell a
 * player it exists. Page views are not here: they come from Umami's own tag in
 * layout.tsx rather than a `track()` call, and the page names them separately.
 */
const DESCRIBED_ON_PRIVACY: Record<string, string> = {
  'profile-created': 'someone made a profile',
  'first-hand': 'someone played their first hand',
  'played-this-week': 'a device played a hand in a new week',
  'played-again-next-week': 'whether it had also played the week before',
  'sync-signed-up': 'someone created an account',
  'sync-conflict': 'two devices disagreed about a Roll',
  'daily-reward-claimed': 'someone claimed a daily reward',
  'sync-auth-attempt': 'someone tried to sign in',
  'sync-auth-unreachable': 'whether a sign-in reached our servers at all',
  'membership-viewed': 'someone opened the membership page',
  'membership-viewed-signed-out': 'whether they were signed out when they opened it',
  'membership-signup-tapped': 'whether they tapped to create an account from it',
  'membership-join-seen': 'whether they scrolled down as far as the join button',
  'membership-hero-join-tapped': 'whether they tapped the join link at the top of it',
  'membership-bar-join-tapped': 'the one that stays at the foot of a phone’s screen',
  'membership-join-tapped': 'whether they pressed join',
  'welcome-plans-opened': 'whether the plans were opened from the welcome steps',
  'checkout-opened': 'someone went to pay',
  'checkout-completed': 'someone came back from paying',
  'membership-active': 'a membership started',
  'limit-card-seen-table': 'the free table card was shown',
  'limit-card-tapped-table': 'the free table card was tapped',
  'limit-card-seen-room': 'the free room card was shown',
  'limit-card-tapped-room': 'the free room card was tapped',
  'limit-card-seen-quick': 'the free quick match card was shown',
  'limit-card-tapped-quick': 'the free quick match card was tapped',
  'quick-solitaire-started': 'someone started a round of Poker Solitaire',
  'quick-solitaire-finished': 'someone finished a round of Poker Solitaire',
  'quick-ten-hands-started': 'someone started a round of Ten Hands',
  'quick-ten-hands-finished': 'someone finished a round of Ten Hands',
  'limit-card-seen-round': 'the free round card was shown',
  'limit-card-tapped-round': 'the free round card was tapped',
  'report-offer-seen': 'and we count that it was shown',
  'report-offer-tapped': 'that it was tapped',
  'report-offer-dismissed': 'that it was put away',
  'lifetime-chosen': 'that someone chose the lifetime membership',
  'quick-mystery-started': 'someone started a round of Mystery Card',
  'quick-mystery-finished': 'someone finished a round of Mystery Card',
  'host-card-seen': 'the hosting card was shown',
  'host-card-open-tapped': 'its open a room button was tapped',
  'host-card-membership-tapped': 'its membership button was tapped',
  'room-full-seen': 'a full room turned someone away',
  'free-report-progress-seen': 'the free report card on the lobby was shown',
  'free-report-progress-tapped': 'the free report card on the lobby was tapped',
  'member-card-seen': 'the member card was shown',
  'member-card-report-tapped': 'its report row was tapped',
  'member-card-review-tapped': 'its review row was tapped',
  'member-report-line-tapped': 'the report button on the end card was tapped',
  'review-summary-seen': 'the review summary was shown',
  'review-started': 'a review was started',
  'free-review-started': 'the day’s free review was started',
  'mistakes-started': 'someone played their mistakes again',
  'mistakes-finished': 'they got to the end of them',
  'review-limit-seen': 'the note that the day’s free review is used was shown',
  'review-limit-tapped': 'its membership button was tapped',
  'member-welcome-row-tapped': 'a row on the member welcome was tapped',
  'nav-play-tapped': 'Play in the bottom bar was tapped',
  'nav-drills-tapped': 'Drills in the bottom bar was tapped',
  'nav-learn-tapped': 'Learn in the bottom bar was tapped',
  'nav-stats-tapped': 'Stats in the bottom bar was tapped',
  'nav-more-tapped': 'More in the bottom bar was tapped',
  'home-play-tapped': 'Play on Home was tapped',
  'email-ask-seen': 'the email question was shown',
  'email-ask-on': 'email was turned on from it',
  'email-ask-dismissed': 'the email question was put away',
  'landing-dealt-in': 'someone was dealt in from a page',
  'install-banner-seen': 'the install row was shown',
  'install-banner-tapped': 'its install button was tapped',
  'app-installed': 'Pip was added to a home screen',
  'streak-sheet-opened': 'someone opened their streak rewards',
  'rating-sheet-opened': 'someone opened their rating',
  'leaderboard-opened': 'someone opened the leaderboard',
  'shop-open': 'someone opened the shop',
  'shop-save': 'someone picked an item to save up for',
  'shop-buy': 'someone bought an item with chips',
  'rating-share-opened': 'someone opened the picture of their rating',
  'rating-shared': 'someone shared or saved it',
  'fix-opened': 'someone opened Fix it now',
  'fix-finished': 'someone finished it',
  'exam-started': 'someone sat an exam',
  'exam-passed': 'someone passed one',
  'week-opened': 'someone opened Webb’s week',
  'month-opened': 'someone opened the month’s skill',
  'friends-opened': 'someone opened their friends',
  'friend-request-sent': 'someone sent a friend request',
  'friend-request-accepted': 'someone accepted a friend request',
  'friend-challenge-tapped': 'someone tapped to challenge a friend',
  'in-person-started': 'someone started a game in person',
  'in-person-ten-hands': 'one reached its tenth hand',
}

/** `track('x')` and `trackOnce('x')`, single or double quoted, literals only. */
const CALL = /\btrack(?:Once)?\(\s*['"]([\w-]+)['"]\s*\)/g

/** The wrapper's own definition and re-export, which are not call sites. */
const NOT_A_CALL_SITE = /src\/lib\/analytics\.ts$/

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) sourceFiles(path, out)
    else if (/\.tsx?$/.test(entry.name) && !NOT_A_CALL_SITE.test(path)) out.push(path)
  }
  return out
}

function read(path: string): string {
  return readFileSync(new URL(path, import.meta.url), 'utf-8')
}

/** JSX wraps mid-sentence, so compare on collapsed whitespace, not raw source. */
const PRIVACY_PROSE = read('../src/app/privacy/page.tsx').replace(/\s+/g, ' ')

const FIRED: string[] = []
const FILES = sourceFiles('../src')
for (const path of FILES) {
  for (const match of read(path).matchAll(CALL)) FIRED.push(match[1])
}

test('the walk found the call sites, so a pass means something', (t) => {
  t.true(FILES.length > 100, 'the source walk found almost nothing')
  t.true(FIRED.length >= 4, `expected several track() calls, found ${FIRED.length}`)
})

test('every event the app sends is described on /privacy', (t) => {
  for (const event of new Set(FIRED)) {
    t.true(
      event in DESCRIBED_ON_PRIVACY,
      `${event} is sent but not in this file. Add it, and add words for it to /privacy: ` +
        'the page enumerates what we count, so an undescribed event makes it false.',
    )
  }
})

test('every description in the registry is really on the page', (t) => {
  // Guards the other direction: rewording /privacy must not quietly drop an
  // event's description and leave this file asserting a sentence nobody serves.
  for (const [event, description] of Object.entries(DESCRIBED_ON_PRIVACY)) {
    t.true(
      PRIVACY_PROSE.includes(description),
      `/privacy no longer says "${description}", which is how it describes ${event}`,
    )
  }
})

test('nothing in the registry has stopped being sent', (t) => {
  // A described event that no longer fires is the same fault pointing the other
  // way: the page would be telling players about a count we do not keep.
  for (const event of Object.keys(DESCRIBED_ON_PRIVACY)) {
    t.true(FIRED.includes(event), `/privacy describes ${event}, but nothing sends it any more`)
  }
})
