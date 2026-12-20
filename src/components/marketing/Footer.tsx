import Link from 'next/link'
import { AppStoreBadge } from './AppStoreBadge'
import { Wordmark } from './Wordmark'

/**
 * The one site footer — shared by the landing page and the prose pages so the
 * chrome never shifts between routes. Quiet link columns, no anchors back into
 * page sections.
 */

const FOOTER_GROUPS: {
  title: string
  links: { label: string; href: string; external?: boolean }[]
}[] = [
  {
    title: 'Explore',
    links: [
      { label: 'Features', href: '/features' },
      { label: 'Learn poker', href: '/learn' },
      // The one internal link into the free-poker landing page. A page nothing
      // links to is a page a crawler reaches only through the sitemap, and this
      // is the label it would want to be found under anyway.
      { label: 'Free poker, no signup', href: '/play-poker-free-no-signup' },
      // Added 2026-09-03, and it is the same rule as the line above applied
      // late. The calculator shipped without a single internal link and took
      // 62 of the site's 202 Google impressions in August anyway, more than
      // every guide put together, from eleven separate calculator queries. It
      // was the best-performing page on the site and the only way to reach it
      // was to already know the URL.
      { label: 'Poker odds calculator', href: '/poker-odds-calculator' },
      // The game besides Hold'em that search already finds us for, free since
      // 2026-12-20, and so a page that needs a way in from every other page.
      { label: 'Five-Card Draw', href: '/five-card-draw' },
      // The Daily's front door. The tournament itself is /play/daily, which is
      // app rather than content and is not in the sitemap, so the single most
      // linkable thing we own had no URL anybody could arrive on: the share
      // line the app copies named a deal number and pointed nowhere.
      { label: 'The Daily Deal', href: '/daily' },
      { label: 'Blog', href: '/blog' },
      { label: 'Credits', href: '/credits' },
      // A quiet text link rather than an icon: we have exactly one social
      // account, and a row built for one icon reads as a placeholder.
      { label: 'X', href: 'https://x.com/playpipio', external: true },
    ],
  },
  {
    title: 'Open source',
    links: [
      { label: 'GitHub', href: 'https://github.com/playpip/pip-web', external: true },
      {
        label: 'Roadmap',
        href: 'https://github.com/playpip/pip-web/blob/main/ROADMAP.md',
        external: true,
      },
      {
        label: 'Contributing',
        href: 'https://github.com/playpip/pip-web/blob/main/CONTRIBUTING.md',
        external: true,
      },
    ],
  },
  {
    title: 'The fine print',
    links: [
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
      { label: 'Support', href: '/support' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="border-t border-foreground/5">
      {/* A container, so the link columns can count in rem: at 200% text on a
          phone two columns leave "Contributing" wider than its column. */}
      <div className="@container mx-auto flex w-full max-w-6xl flex-col justify-between gap-10 px-6 py-12 md:flex-row md:px-10">
        <div>
          <Wordmark />
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">
            Casual Texas Hold’em, redesigned. Free, open source, and play money — never real
            gambling.
          </p>
          <AppStoreBadge className="mt-5" />
        </div>
        <div className="grid grid-cols-1 gap-x-12 gap-y-8 @[17rem]:grid-cols-2 @[34rem]:grid-cols-3">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="text-sm font-medium">{group.title}</p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {group.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="transition hover:text-foreground"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className="transition hover:text-foreground">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  )
}
