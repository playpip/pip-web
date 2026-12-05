import { notFound } from 'next/navigation'
import BetSizing from '@/app/learn/bet-sizing/page'
import HandRankings from '@/app/learn/hand-rankings/page'
import FlopASet from '@/app/learn/how-often-do-you-flop-a-set/page'
import HowToPlay from '@/app/learn/how-to-play-texas-holdem/page'
import Position from '@/app/learn/position/page'
import PotOdds from '@/app/learn/pot-odds/page'
import StartingHands from '@/app/learn/starting-hands/page'
import ThreePair from '@/app/learn/three-pair-in-texas-holdem/page'
import OddsCalculator from '@/app/poker-odds-calculator/page'
import { InApp } from '@/components/learn/place'

// The written guides, and the odds calculator, inside the app: the very same
// pages the website serves at `/learn/<slug>`, in the app's shell with Back to
// the shelf (components/learn/place). The website's copies are the ones a
// search finds; `/game` is noindex (app/game/layout.tsx), so these are not a
// second copy to a crawler.

const PAGES: Record<string, () => React.ReactNode> = {
  'bet-sizing': BetSizing,
  'hand-rankings': HandRankings,
  'how-often-do-you-flop-a-set': FlopASet,
  'how-to-play-texas-holdem': HowToPlay,
  position: Position,
  'pot-odds': PotOdds,
  'starting-hands': StartingHands,
  'three-pair-in-texas-holdem': ThreePair,
  'poker-odds-calculator': OddsCalculator,
}

export const dynamicParams = false

export function generateStaticParams() {
  return Object.keys(PAGES).map((slug) => ({ slug }))
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const Guide = PAGES[slug]
  if (!Guide) notFound()
  return (
    <InApp>
      <Guide />
    </InApp>
  )
}
