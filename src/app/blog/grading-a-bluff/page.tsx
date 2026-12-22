import type { Metadata } from 'next'
import Link from 'next/link'
import { Correction, LegalPage, Section, Src } from '@/components/marketing/LegalPage'
import { BLOG_POSTS, formatPostDate, postMetadata } from '@/config/blog'
import {
  BLUFF_AIR,
  BLUFF_BET,
  BLUFF_BLINDS,
  BLUFF_FLOP,
  BLUFF_POT,
  BLUFF_VALUE,
  BLUFF_VILLAIN,
  bluffGrades,
} from '@/config/bluffHands'
import { membershipFor } from '@/config/membership'
import { MOVE_LABELS } from '@/lib/review/moveGrade'

const post = BLOG_POSTS.find((p) => p.slug === 'grading-a-bluff')!

export const metadata: Metadata = postMetadata(post)

const linkClass =
  'font-medium text-foreground underline decoration-foreground/25 underline-offset-2 transition hover:decoration-foreground'

const SUITS: Record<string, string> = { h: '♥', d: '♦', c: '♣', s: '♠' }
const show = (codes: readonly string[]) =>
  codes.map((c) => `${c[0] === 'T' ? '10' : c[0]}${SUITS[c[1]]}`).join(' ')

const pct = (share: number) => `${Math.round(share * 100)}%`
const chips = (n: number) => `${Math.round(Math.abs(n))} chips`

const g = bluffGrades()

export default function GradingABluffPost() {
  return (
    <LegalPage
      title={post.title}
      subtitle={formatPostDate(post.date)}
      back={{ href: '/blog', label: 'All posts' }}
    >
      <Correction date="22 December 2026">
        <p>
          The review no longer grades moves this way. Since 21 December your own moves, and since 22
          December everybody’s, are graded on what the player could see when they acted, not with
          every card face up. A bluff that works is now Standard, with “No clear best move”, because
          its worth is how often the other player folds. The cards still turn face up, and when they
          disagree with a grade the review says so in a sentence. The four grades below were what it
          gave when this went up.
        </p>
      </Correction>

      <Correction date="7 December 2026">
        <p>
          Since 7 December the Pip Rating grades one bet after the flop: when it is checked to you
          and your hand is well ahead of what they can hold, betting costs nothing and checking
          costs rating. A bluff like the one below is still not graded, because its worth is how
          often the other player folds. The line saying the rating grades no bet after the flop was
          true when it went up.
        </p>
      </Correction>

      <Section title="One bet, four grades">
        <p>
          Blinds of {BLUFF_BLINDS.small} and {BLUFF_BLINDS.big}. The flop comes {show(BLUFF_FLOP)}{' '}
          with {BLUFF_POT} chips in the middle. Doris holds {show(BLUFF_VILLAIN)}. You bet{' '}
          {BLUFF_BET}.
        </p>
        <p>
          Play it four times. Twice you hold {show(BLUFF_AIR)}, which is nothing: you win only if
          the right cards come, about {pct(g.airFolds.equity)} of the time. Twice you hold{' '}
          {show(BLUFF_VALUE)}, top pair, which wins about {pct(g.valueCalled.equity)} of the time.
          Each time, Doris either folds or calls. Here is what Pip’s hand review says about your bet
          in each case.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Nothing, and she folds: <strong>{MOVE_LABELS[g.airFolds.verdict]}</strong>. The bet won{' '}
            {chips(g.airFolds.bb * BLUFF_BLINDS.big)} more than a showdown would have.
          </li>
          <li>
            Nothing, and she calls: <strong>{MOVE_LABELS[g.airCalled.verdict]}</strong>. On average
            a bet there loses {chips(g.airCalled.bb * BLUFF_BLINDS.big)}.
          </li>
          <li>
            Top pair, and she calls: <strong>{MOVE_LABELS[g.valueCalled.verdict]}</strong>. On
            average a bet there wins {chips(g.valueCalled.bb * BLUFF_BLINDS.big)}.
          </li>
          <li>
            Top pair, and she folds: <strong>{MOVE_LABELS[g.valueFolds.verdict]}</strong>. You were
            winning anyway, so the bet only won {chips(g.valueFolds.bb * BLUFF_BLINDS.big)} more
            than letting it play out.
          </li>
        </ul>
        <p>The best grade of the four goes to the bet with the worst cards. That is not a quirk.</p>
      </Section>

      <Section title="Why the bluff wins the most">
        <p>
          When everyone folds, you take the whole pot. If the hand had played out instead, you would
          have won your share of it, the share your cards were worth. So the fold earned you the
          rest: the pot times one minus your chance. With top pair the rest is small, because the
          pot was mostly yours already. With nothing it is nearly all of it.
        </p>
        <p>
          When someone calls, you have each put the bet in, and you win both halves as often as your
          chance. With a chance above half, the bet makes money against checking. Below half, you
          paid to be shown a better hand, and the number says how much.
        </p>
        <p>
          A bet that wins the pot with a good share of it is ordinary good play. Pip saves{' '}
          {MOVE_LABELS.brilliant} for a winning move made from well behind: taking a pot down, or
          calling one off and being right, with under about a third of it.
        </p>
      </Section>

      <Section title="Hindsight, on purpose">
        <p>
          You could not see Doris’s queens when you bet. The review can. It turns every card face up
          and asks what each move was worth against what was really there, which is why it can grade
          a bet at all. The free read during a hand and the Pip Rating judge you on the cards you
          could see, and neither grades a bet after the flop, because whether a bet was good depends
          on how often the other player folds, and that is a guess.
        </p>
        <p>
          The review is the one place where hindsight is the point. It grades each street as if the
          hand stopped there, with no credit for chips won later, and it never grades a check,
          because a check puts nothing in. Everyone at the table gets the same treatment, so you can
          also watch Doris make her mistakes.
        </p>
        <p>
          Against Pip’s AI players every card is known, so every bet gets a grade. In a room with
          friends the review sees only the cards that were shown, so their folded hands stay theirs,
          and a bet is graded only when every hand still in it was turned over.
        </p>
      </Section>

      <Section title="Who gets it">
        <p>
          With an account, Pip keeps your games and you can step back through any of them for free.
          The grades on each move come with{' '}
          <Link
            href={`${membershipFor('review')}&from=blog&post=grading-a-bluff`}
            className={linkClass}
          >
            the membership
          </Link>
          , as Session review.
        </p>
      </Section>

      <Section title="How we counted">
        <p>
          The four hands are real hand records in <Src path="src/config/bluffHands.ts" />, graded
          when this page is built by the same function the review runs,{' '}
          <Src path="src/lib/review/moveGrade.ts" />. Your chance in each hand is dealt out exactly
          over every turn and river, not sampled. If the grading ever changes, this page changes
          with it.
        </p>
      </Section>
    </LegalPage>
  )
}
