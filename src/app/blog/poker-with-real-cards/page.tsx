import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage, Section, Src } from '@/components/marketing/LegalPage'
import { BLOG_POSTS, formatPostDate, postMetadata } from '@/config/blog'
import { MAX_PLAYERS, MIN_PLAYERS } from '@/lib/inPerson/game'

const post = BLOG_POSTS.find((p) => p.slug === 'poker-with-real-cards')!

export const metadata: Metadata = postMetadata(post)

const linkClass =
  'font-medium text-foreground underline decoration-foreground/25 underline-offset-2 transition hover:decoration-foreground'

export default function PokerWithRealCardsPost() {
  return (
    <LegalPage
      title={post.title}
      subtitle={formatPostDate(post.date)}
      back={{ href: '/blog', label: 'All posts' }}
    >
      <Section title="A deck and a phone">
        <p>
          Pip now has a mode for the game on your kitchen table. Real cards, real people, and one
          phone in the middle saying whose turn it is, what the bet is, what is in the pot and what
          happens next. Pip keeps the chips, so a deck of cards is all anybody needs.
        </p>
        <p>
          It seats {MIN_PLAYERS} to {MAX_PLAYERS}, it is free and it needs no account. Only the
          phone in the middle needs Pip. Everybody else needs somewhere to sit.
        </p>
      </Section>

      <Section title="What the phone does">
        <p>
          You type the names in the order people sit, then pick the starting chips, how long the
          night should last, whether the blinds go up and whether people can buy back in. The phone
          goes down in the middle. The names sit round its edge the way people sit round the table,
          and the instruction turns to face whoever it is talking to.
        </p>
        <p>
          From there it runs the betting with the same rules as every other table on Pip: the
          blinds, whose turn it is, what a call costs, the smallest raise allowed, and the side pots
          when somebody goes all in short. It never offers Fold when checking is free. Folding there
          is never right, and it is one fewer button to hit by accident.
        </p>
        <p>
          People holding cards and drinks mis-tap, so Undo goes back a long way, across hands. An
          argument about a wrong button is shorter than an argument about chips.
        </p>
      </Section>

      <Section title="What it does not do">
        <p>
          It never sees the cards. Somebody deals, somebody turns the board over when the phone says
          so, and at the end everybody shows their hand and taps who won. A split pot is two taps.
          Deciding whether that was really a straight is still the table’s job.
        </p>
      </Section>

      <Section title="What stays where">
        <p>
          A game in person never touches your Roll, your Pip Rating or your stats. The names stay on
          the phone and do not follow your account to another device. We count two things: that a
          game started, and that one reached its tenth hand. The chips are play chips, like every
          chip on Pip, and nothing in it records a stake.
        </p>
      </Section>

      <Section title="Where to start">
        <p>
          <Link href="/game/in-person" className={linkClass}>
            Play in person
          </Link>{' '}
          is on Home. On a computer the set-up shows a code that opens it on a phone, because a
          phone lying flat in the middle is still the better way to play.
        </p>
      </Section>

      <Section title="How we counted">
        <p>
          The number of seats is read from <Src path="src/lib/inPerson/game.ts" /> when this page is
          built. How the rest works, and why, is in <Src path="docs/in-person.md" />. What we count
          is on the{' '}
          <Link href="/privacy" className={linkClass}>
            privacy page
          </Link>
          .
        </p>
      </Section>
    </LegalPage>
  )
}
