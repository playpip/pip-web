import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage, Section, Src } from '@/components/marketing/LegalPage'
import { BLOG_POSTS, formatPostDate, postMetadata } from '@/config/blog'
import { characterById } from '@/config/cast'
import { REGULARS_TABLE } from '@/config/venues'
import { LADDER, MEMBER_MULTIPLIER, MILESTONES, STREAK_TABLE_DAY } from '@/lib/dailyReward'

const post = BLOG_POSTS.find((p) => p.slug === 'the-regulars-table')!

export const metadata: Metadata = postMetadata(post)

const linkClass =
  'font-medium text-foreground underline decoration-foreground/25 underline-offset-2 transition hover:decoration-foreground'

// Maud is read from the cast, not retyped, so if her bio or lines change this
// page changes with them.
const maud = characterById('maud')!
const n = (x: number) => x.toLocaleString('en-GB')
const times = (x: number) => (x === 1 ? 'one buy-in' : `${n(x)} buy-ins`)
const opponents = REGULARS_TABLE.seats - 1

export default function RegularsTablePost() {
  return (
    <LegalPage
      title={post.title}
      subtitle={formatPostDate(post.date)}
      back={{ href: '/blog', label: 'All posts' }}
    >
      <Section title="Same seat">
        <p>
          Pip has one table that money does not reach. Play a hand or claim your daily chips on{' '}
          {STREAK_TABLE_DAY} days in a row and {REGULARS_TABLE.name} opens: {REGULARS_TABLE.seats}{' '}
          seats, a {n(REGULARS_TABLE.buyIn)}-chip buy-in, blinds of {REGULARS_TABLE.smallBlind} and{' '}
          {REGULARS_TABLE.bigBlind}. One of your {opponents} opponents is always Maud, who plays
          nowhere else.
        </p>
        <p>
          Her bio reads, in full: “{maud.bio}” When you sit down: {maud.lines.seat[0]} When she
          takes a pot: {maud.lines.win[0]}
        </p>
        <p>
          The other chairs go to faces you know from the rest of the game, so the poker is an honest
          game at its price. What is different is who is there and how you got in.
        </p>
      </Section>

      <Section title="What turning up gets you">
        <p>
          A day counts once you play a hand or claim the daily chips, and days run midnight to
          midnight UTC. The chips are counted in buy-ins at the last table you beat on the ladder:
          day 1 pays {times(LADDER[0])}, day 7 pays {times(LADDER[LADDER.length - 1])}, and every
          day after that keeps paying {times(LADDER[LADDER.length - 1])}. Members get{' '}
          {MEMBER_MULTIPLIER === 2 ? 'double' : `${MEMBER_MULTIPLIER} times`} the chips. What the
          streak hands over is the same for everybody:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {MILESTONES.map((m) => (
            <li key={m.id}>
              Day {m.day}: {m.name}
            </li>
          ))}
        </ul>
        <p>
          None of it is sold. Not for money, not for chips, not with the membership. Where the game
          shows one of these, the only price on it is a number of days.
        </p>
      </Section>

      <Section title="Miss a day">
        <p>
          The streak goes back to day 1. Whatever you earned stays yours, the table included: once
          it is open, it is open for good, and Maud keeps the seat whether you come back tomorrow or
          in March.
        </p>
        <p>
          Nothing will chase you about it. There is a reminder email if you turn it on, and both
          email switches start off. There is no pop-up on the way in. The streak sits on Home, where
          you can tap it to see what you have had and what is next, or ignore it.
        </p>
      </Section>

      <Section title="On your honour">
        <p>
          The streak and the chips live on your device, like the rest of the chips in the game, so a
          determined person could fake {STREAK_TABLE_DAY} days. We have not tried to stop that.
          There is nothing at the table worth cheating for except a seat next to a woman who has
          already ordered you a tea.
        </p>
      </Section>

      <Section title="Where to start">
        <p>
          Today counts.{' '}
          <Link href="/game" className={linkClass}>
            Play a hand
          </Link>{' '}
          or claim the chips on Home, then do it again tomorrow.
        </p>
      </Section>

      <Section title="How we counted">
        <p>
          The days, the chips and the list above are read from <Src path="src/lib/dailyReward.ts" />{' '}
          when this page is built. The table is in <Src path="src/config/venues.ts" />, and Maud,
          her bio and her lines are in <Src path="src/config/cast.ts" />. If any of them change,
          this page changes with them.
        </p>
      </Section>
    </LegalPage>
  )
}
