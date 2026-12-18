import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage, Section, Src } from '@/components/marketing/LegalPage'
import { BLOG_POSTS, formatPostDate, postMetadata } from '@/config/blog'
import { CHIPMAS, CHIPMAS_DAYS, CHIPMAS_EXTRA, chipmasGift } from '@/lib/chipmas'
import { MEMBER_MULTIPLIER } from '@/lib/dailyReward'

const post = BLOG_POSTS.find((p) => p.slug === 'the-12-days-of-chip-mas')!

export const metadata: Metadata = postMetadata(post)

const linkClass =
  'font-medium text-foreground underline decoration-foreground/25 underline-offset-2 transition hover:decoration-foreground'

const times = (x: number) => (x === 1 ? '1 buy-in' : `${x.toLocaleString('en-GB')} buy-ins`)

// The twelve rewards, read from the rules, so this list cannot drift from the game.
const rewards = CHIPMAS_EXTRA.map((extra, i) => ({
  day: i + 1,
  extra,
  gift: chipmasGift(i + 1),
}))
const gifts = rewards.filter((r) => r.gift)
const last = rewards[rewards.length - 1]

export default function ChipmasPost() {
  return (
    <LegalPage
      title={post.title}
      subtitle={formatPostDate(post.date)}
      back={{ href: '/blog', label: 'All posts' }}
    >
      <Section title="Twelve days, twelve rewards">
        <p>
          From {formatPostDate(CHIPMAS.start)} to {formatPostDate(CHIPMAS.end)}, the daily chips on
          Pip pay extra. There are {CHIPMAS_DAYS} rewards, one a day, and they grow as the days go
          on: none is smaller than the one before. {gifts.length === 3 ? 'Three' : gifts.length} of
          them also hand over something to keep.
        </p>
        <p>
          There is nothing new to find. Claim your daily chips on Home the way you already do, and
          the day’s Chip-mas reward is paid with them, on the same claim.
        </p>
      </Section>

      <Section title="What each reward pays">
        <p>
          The extra is counted in buy-ins at the table you are working on, like the daily chips
          themselves, so reward 1 is {CHIPMAS_EXTRA[0] * 100} chips at the Garage and a good deal
          more further up. It is paid on top of whatever your streak pays that day.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {rewards.map((r) => (
            <li key={r.day}>
              Reward {r.day}: {times(r.extra)} extra{r.gift ? `, and the ${r.gift.name}` : ''}
            </li>
          ))}
        </ul>
        <p>
          Members get {MEMBER_MULTIPLIER === 2 ? 'double' : `${MEMBER_MULTIPLIER} times`} the chips,
          as they do every day. The three things to keep are the same for everybody.
        </p>
      </Section>

      <Section title="Miss a day">
        <p>
          The rewards come in order, and a missed day does not skip one. If you claim on the first
          day and miss the second, the third day pays reward 2. Chip-mas still ends on{' '}
          {formatPostDate(CHIPMAS.end)}, though, so each day you miss comes off the far end: miss
          one and reward {last.day} is out of reach, and with it the {last.gift?.name}. All{' '}
          {CHIPMAS_DAYS} days gets you all {CHIPMAS_DAYS} rewards.
        </p>
        <p>
          Days run midnight to midnight UTC. The claim shows which rewards you can still reach, so
          you are never working towards one that has already gone.
        </p>
      </Section>

      <Section title="Yours to keep">
        <p>
          {gifts.map((r) => `The ${r.gift?.name}`).join(', ')}: once given, each one is yours for
          good. They are not sold, for chips or for money, and they do not come with the membership.
          After {formatPostDate(CHIPMAS.end)} the only way to have one is to have been here.
        </p>
      </Section>

      <Section title="Where to find it">
        <p>
          On Home, on the daily reward card, from {formatPostDate(CHIPMAS.start)}. There is no
          pop-up and nothing to opt in to.{' '}
          <Link href="/game" className={linkClass}>
            Open Pip
          </Link>{' '}
          on the day and claim.
        </p>
      </Section>

      <Section title="How we counted">
        <p>
          The dates, the rewards and the list above are read from <Src path="src/lib/chipmas.ts" />{' '}
          when this page is built. If the rules change, this page changes with them.
        </p>
      </Section>
    </LegalPage>
  )
}
