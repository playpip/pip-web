import { notFound } from 'next/navigation'
import OddsCalculator from '@/app/poker-odds-calculator/page'
import { BRIEFS } from '@/components/learn/briefs'
import { InApp } from '@/components/learn/place'

// The guides inside the app are the short ones (components/learn/briefs), each
// with the full guide a link away at `./full`. The odds calculator is a tool
// rather than a read, so it is the website's own page in the app's shell.

const PAGES: Record<string, () => React.ReactNode> = {
  ...BRIEFS,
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
