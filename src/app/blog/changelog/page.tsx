import type { Metadata } from 'next'
import { Item, LegalPage, List } from '@/components/marketing/LegalPage'
import { formatPostDate } from '@/config/blog'
import { CHANGELOG } from '@/config/changelog'
import { contentAlternates, contentSocial } from '@/config/site'

const DESCRIPTION =
  'What changed in Pip, a week at a time, from the first version in July 2026 to last week.'

export const metadata: Metadata = {
  title: 'Changelog · Pip',
  description: DESCRIPTION,
  alternates: contentAlternates('/blog/changelog'),
  ...contentSocial({
    path: '/blog/changelog',
    title: 'The Pip changelog',
    description: DESCRIPTION,
  }),
}

export default function ChangelogPage() {
  return (
    <LegalPage
      title="Changelog"
      subtitle="What changed, a week at a time. Newest first."
      back={{ href: '/blog', label: 'All posts' }}
    >
      {CHANGELOG.map((week) => (
        <section key={week.week} id={week.week} className="mt-12 scroll-mt-24 first:mt-0">
          <p className="text-sm text-muted-foreground">
            Week of {formatPostDate(week.week)} · {versions(week.from, week.to)}
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">
            <a href={`#${week.week}`} className="transition hover:text-foreground/80">
              {week.title}
            </a>
          </h2>
          <div className="mt-3 text-md leading-relaxed text-muted-foreground">
            <List>
              {week.items.map((item) => (
                <Item key={item}>{item}</Item>
              ))}
            </List>
          </div>
        </section>
      ))}
    </LegalPage>
  )
}

function versions(from: string, to: string): string {
  return from === to ? `version ${from}` : `versions ${from} to ${to}`
}
