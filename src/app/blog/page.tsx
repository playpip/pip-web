import type { Metadata } from 'next'
import Link from 'next/link'
import { A, LegalPage } from '@/components/marketing/LegalPage'
import { BLOG_POSTS, formatPostDate } from '@/config/blog'
import { contentAlternates, contentSocial } from '@/config/site'

const DESCRIPTION =
  'Notes from the Pip table — what shipped, what changed, and the occasional hand worth talking about.'

export const metadata: Metadata = {
  title: 'Blog · Pip',
  description: DESCRIPTION,
  alternates: contentAlternates('/blog'),
  ...contentSocial({
    path: '/blog',
    title: 'The Pip blog',
    description: DESCRIPTION,
    type: 'website',
  }),
}

export default function BlogIndexPage() {
  return (
    <LegalPage
      title="Blog"
      subtitle="Notes from the table — what shipped, what changed, and the occasional hand worth talking about."
    >
      <p className="mb-10 text-md leading-relaxed text-muted-foreground">
        <Link
          href="/blog/changelog"
          className="font-medium text-foreground underline decoration-foreground/25 underline-offset-2 transition hover:decoration-foreground"
        >
          The changelog
        </Link>{' '}
        has every week since July: what changed, and which versions it went out in.
      </p>

      <ul className="space-y-8">
        {BLOG_POSTS.map((post) => (
          <li key={post.slug}>
            <Link href={`/blog/${post.slug}`} className="group block">
              <p className="text-sm text-muted-foreground">{formatPostDate(post.date)}</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight transition group-hover:text-foreground/80">
                {post.title}
              </h2>
              <p className="mt-1.5 text-md leading-relaxed text-muted-foreground">
                {post.description}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-12 text-md leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground">Follow along:</span>{' '}
        <A href="/rss.xml">RSS</A>. No email, no account, no unsubscribe link to hunt for.
      </p>
    </LegalPage>
  )
}
