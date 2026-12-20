import type { Metadata } from 'next'
import Link from 'next/link'
import { Lead } from '@/components/learn/Guide'
import { DrawHand } from '@/components/marketing/DrawHand'
import { LegalPage, Section } from '@/components/marketing/LegalPage'
import { DEAL_PATH, SITE_URL, contentAlternates, APP_BANNER } from '@/config/site'
import { DRAW_TABLES, familyPagePath, SIDE_SHELF } from '@/config/venues'

// A landing page for a game, like /play-poker-free-no-signup is for a query.
//
// Five-Card Draw is the one game besides Hold'em that people already find Pip
// for: the blog post about it was shown in search 391 times in the three
// months to December 2026, with no clicks, and what it led to was a table
// behind the membership. On 2026-12-20 The Parlour went free for everybody,
// with a stake a new player's Roll covers, and this is the page that says so
// and gets out of the way: the button first, one hand dealt through the draw,
// then the rules and the questions the searches actually ask.
//
// The stakes and the seat count are read from the tables, so the page cannot
// promise a price the game does not have.

const TITLE = 'Five-Card Draw, free in your browser'
const DESCRIPTION =
  'Play Five-Card Draw free against AI players that draw and bluff properly. Five cards each, no board, swap as many as you like once, then show. Play money only, nothing to download.'
const PATH = '/five-card-draw'

const SITE_CARD = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: 'Pip — poker without the casino',
}

export const metadata: Metadata = {
  ...APP_BANNER,
  title: 'Five-Card Draw online, free: play in your browser · Pip',
  description: DESCRIPTION,
  alternates: contentAlternates(PATH),
  openGraph: {
    type: 'website',
    siteName: 'Pip',
    locale: 'en_GB',
    url: `${SITE_URL}${PATH}`,
    title: TITLE,
    description: DESCRIPTION,
    images: [SITE_CARD],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@playpipio',
    creator: '@playpipio',
    title: TITLE,
    description: DESCRIPTION,
    images: [SITE_CARD],
  },
}

const family = SIDE_SHELF.find((f) => f.id === 'draw')
const seats = DRAW_TABLES[0].seats
const chips = (n: number) => n.toLocaleString('en-GB')
const stakes = DRAW_TABLES.map((room) => chips(room.buyIn))
const stakeList = `${stakes.slice(0, -1).join(', ')} and ${stakes[stakes.length - 1]}`

/**
 * The questions the searches ask, in their own words. Plain strings, because
 * the structured data below is built from the same array and two copies of an
 * answer drift.
 */
const FAQ: { q: string; a: string }[] = [
  {
    q: 'How many cards can you replace in Five-Card Draw?',
    a: 'At Pip, any number from none to all five, once. Throwing none is called standing pat. Some home games cap the draw at three, or four with an ace; The Parlour does not.',
  },
  {
    q: 'Does Five-Card Draw have three-card runs?',
    a: 'No. A straight is five cards in a row and nothing shorter counts. Three or four in a row is just a high card, or a pair if two of them match.',
  },
  {
    q: 'What beats what?',
    a: 'The same ranking as every other poker game: royal flush, straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, a pair, high card. There are no wild cards.',
  },
  {
    q: 'Who am I playing against?',
    a: `Up to ${seats - 1} of Pip’s regulars, who are AI. Each decides what to throw by the same rule every hand, and they bluff, so the number of cards somebody asks for is real information and not always the truth.`,
  },
  {
    q: 'Is it really free?',
    a: `Yes. The Parlour is free for everybody at every stake (${stakeList} chips), and it stays free. The chips are play money and are not for sale.`,
  },
]

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((entry) => ({
    '@type': 'Question',
    name: entry.q,
    acceptedAnswer: { '@type': 'Answer', text: entry.a },
  })),
}

const link =
  'font-medium text-foreground underline decoration-foreground/25 underline-offset-2 transition hover:decoration-foreground'

export default function FiveCardDrawPage() {
  return (
    <LegalPage title="Five-Card Draw, free in your browser">
      {/* Stripped from the Markdown mirror by gen-llms.mjs, which drops <script>. */}
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: a build-time constant, no user input
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Lead>
        <p>
          Five cards each, all face down, and no board. Bet, throw away as many cards as you like
          and take replacements, bet again, then show. The only thing anybody learns all hand is how
          many cards you asked for.
        </p>
        <p>
          On Pip the table is called The Parlour. It is free at every stake, the chips are play
          money, and it runs in the tab you are reading this in.
        </p>
      </Lead>

      <div className="mt-8">
        {/* Straight to a seat at the first stake, player or no player
            (app/play/now). A returning player whose Roll does not cover it is
            sat wherever the lobby would have put them. */}
        <Link
          href={`${DEAL_PATH}?to=${DRAW_TABLES[0].id}`}
          className="inline-flex rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
        >
          Play Five-Card Draw
        </Link>
        <p className="mt-3 text-sm text-muted-foreground">
          One tap and you are at the table, playing as “Player” with {chips(DRAW_TABLES[0].buyIn)}{' '}
          chips in front of you. You can pick a name and a face afterwards.{' '}
          {family && (
            <Link href={familyPagePath(family)} className={link}>
              All three stakes
            </Link>
          )}
        </p>
      </div>

      <Section title="One hand, through the draw">
        <p>
          Both sides are dealt five. Each throws what the table’s own players would throw, takes the
          same number back, and shows. The cards each side kept are ringed.
        </p>
        <DrawHand />
      </Section>

      <Section title="How a hand goes">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Two players post the blinds, and everybody is dealt five cards face down.</li>
          <li>A round of betting: fold, call or raise.</li>
          <li>
            The draw. Everybody still in throws away any number of cards, from none to all five, and
            is dealt that many back.
          </li>
          <li>A second round of betting.</li>
          <li>Whoever is left shows, and the best five-card hand takes the pot.</li>
        </ol>
        <p>
          It is a tournament at each stake: {seats} seats, the blinds go up every{' '}
          {DRAW_TABLES[0].handsPerLevel} hands, and the last player with chips wins the prize.
        </p>
      </Section>

      <Section title="What the draw tells you">
        <p>
          With no board there is nothing on the table to read. What you have is the count: a player
          who takes three is usually keeping a pair, one who takes one is usually drawing to a flush
          or a straight or sitting on two pair, and one who stands pat either has a made hand or
          wants you to think so. We wrote up{' '}
          <Link href="/blog/five-card-draw-what-a-draw-gives-away" className={link}>
            what each number gives away
          </Link>
          , with the counts from every deal.
        </p>
      </Section>

      <Section title="Questions">
        <dl className="space-y-5">
          {FAQ.map((entry) => (
            <div key={entry.q}>
              <dt className="font-medium text-foreground">{entry.q}</dt>
              <dd className="mt-1">{entry.a}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </LegalPage>
  )
}
