import type { Metadata } from 'next'
import { Landing } from '@/components/marketing/Landing'
import { contentAlternates, APP_BANNER } from '@/config/site'

// "/" is the marketing landing page. The app itself lives at "/game".

// The share cards come from the root layout. The title and description are
// this page's own (2026-12-20): the layout's "Pip — clean poker" is right for
// a tab inside the app, and carries none of the words anybody searches. In the
// three months to December "free online poker" was the largest query the site
// was shown for that was not its own name, at an average of fifth, with no
// clicks. So the title says what it is in those words, and "clean poker" stays
// in the description.
//
// The canonical is here because the home page is the one directories link to
// most, and so the one most likely to be listed with a tracking parameter on
// the end.
export const metadata: Metadata = {
  ...APP_BANNER,
  title: 'Pip: free online poker. Texas Hold’em, no account needed',
  description:
    'Clean poker. Free Texas Hold’em against the house’s players or with friends, in your browser. Play money, no account needed, no fake felt, no neon.',
  alternates: contentAlternates(''),
}

export default function Page() {
  return <Landing />
}
