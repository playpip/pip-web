import Link from 'next/link'
import { Wordmark } from '@/components/marketing/Wordmark'

// Any address that is not a page. Next's default was the one screen on the
// site that did not look like Pip.
export default function NotFound() {
  return (
    <main
      data-safe-top
      data-plain
      className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(60%_60%_at_50%_-10%,color-mix(in_oklch,var(--color-pip)_16%,transparent),transparent_70%)]"
      />
      <div className="flex max-w-sm flex-col items-center text-center">
        <Wordmark />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">Page not found</h1>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/game"
            className="inline-flex min-h-11 items-center rounded-2xl bg-primary px-6 py-3 text-base font-semibold text-primary-foreground transition active:scale-[0.98]"
          >
            Back to the table
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-2xl bg-foreground/[0.06] px-6 py-3 text-base font-semibold transition hover:bg-foreground/10 active:scale-[0.98]"
          >
            Home page
          </Link>
        </div>
      </div>
    </main>
  )
}
