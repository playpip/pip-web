import type { Metadata } from 'next'
import { FeaturesPage } from '@/components/marketing/Landing'
import { SITE_URL, contentAlternates, APP_BANNER } from '@/config/site'

// "/features": the venues, multiplayer, the feature cards and Learn, which
// were the middle of the home page until 2026-12-06 (components/marketing/Landing).

const TITLE = 'Features'
const DESCRIPTION =
  'What Pip gives you at the table: your odds beside your cards, the Daily Deal, hands you can share as a link, a ten-venue ladder, side tables, multiplayer with friends, and lessons with Webb.'
const PATH = '/features'

// The site's own card: this page has no art of its own. Written out because a
// route that declares `openGraph` replaces the root layout's block whole.
const SITE_CARD = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: 'Pip — poker without the casino',
}

export const metadata: Metadata = {
  ...APP_BANNER,
  title: 'Features · Pip',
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

export default function Page() {
  return <FeaturesPage />
}
