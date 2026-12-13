import { MoveChip } from '@/components/review/GradeChip'
import { BLUFF_AIR, BLUFF_BET, BLUFF_FLOP, bluffGrades } from '@/config/bluffHands'

// One graded bet on the Session review card, so the page shows what the review
// says instead of only describing it (priority 2, read against a full week).
//
// The verdict and the sentence come from `gradeMove` through `bluffGrades`, the
// same hand the post `grading-a-bluff` walks through, and
// `tests/bluffHands.test.ts` pins it as Brilliant. Labelled an example, because
// it is one: nobody played this hand.

const SUITS: Record<string, string> = { h: '♥', d: '♦', c: '♣', s: '♠' }
const show = (codes: readonly string[]) =>
  codes.map((c) => `${c[0] === 'T' ? '10' : c[0]}${SUITS[c[1]]}`).join(' ')

const sample = bluffGrades().airFolds

export function ReviewSample() {
  return (
    <figure className="mt-4 rounded-2xl border border-foreground/10 bg-background/40 p-4">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Example: {show(BLUFF_AIR)} on {show(BLUFF_FLOP)}. You bet {BLUFF_BET}, Doris folds.
        </span>
        <MoveChip verdict={sample.verdict} />
      </figcaption>
      <p className="mt-2 text-sm leading-relaxed text-foreground">{sample.line}</p>
    </figure>
  )
}
