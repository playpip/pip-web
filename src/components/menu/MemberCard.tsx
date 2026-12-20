'use client'

// A member's own card on the lobby (Will, 2026-12-20).
//
// Where a free player sees `FreeReportCard` and `MembershipCard`, a member sees
// this: the report's top finding and the last session kept for review, each one
// tap away. Before it a member's lobby said nothing about the membership at
// all, and the report had no way in from Home. The rules for what each row
// says are in `lib/membership/memberCard`.
//
// Furniture on the same terms as the cards it replaces: on the lobby, never
// over anything, nothing to dismiss. It sells nothing, so it links to nothing
// about buying. Renders nothing until the membership store has a real answer.

import { useEffect, useMemo } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ChevronRight, FileText, History, Star } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  memberReportRow,
  memberReviewRow,
  reportRowLine,
  reviewRowLine,
} from '@/lib/membership/memberCard'
import { loadReview } from '@/lib/review/session'
import { track, trackOnce } from '@/lib/analytics'
import { useFreeReport } from '@/lib/useFreeReport'
import { useMembership } from '@/store/entitlement'
import { sound } from '@/lib/sound'

export function MemberCard({ delay = 0 }: { delay?: number }) {
  const member = useMembership((s) => s.checked && s.member)
  const report = useFreeReport()
  if (!member || !report.ready) return null
  return <Card delay={delay} />
}

function Card({ delay }: { delay: number }) {
  useEffect(() => trackOnce('member-card-seen'), [])
  const { read, hands } = useFreeReport()
  const reportRow = useMemo(() => memberReportRow(read, hands), [read, hands])
  // A finished session does not change under the lobby: one read, on mount.
  const reviewRow = useMemo(() => memberReviewRow(loadReview()), [])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: 'easeOut' }}
      className="relative isolate w-full overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.02]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 top-0 -z-10 size-56 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--color-pip)_14%,transparent),transparent_65%)] blur-2xl"
      />
      <h2 className="flex items-center gap-1.5 px-4 pt-4 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
        <Star className="size-3 fill-pip text-pip" aria-hidden />
        Your membership
      </h2>
      <div className="mt-1 flex flex-col divide-y divide-foreground/10">
        <Row
          href="/game/report"
          icon={FileText}
          label="Your report"
          title={
            reportRow.kind === 'finding'
              ? reportRow.title
              : reportRow.kind === 'counting'
                ? `${reportRow.hands} of ${reportRow.of} hands`
                : 'No leaks found'
          }
          line={reportRowLine(reportRow)}
          onTap={() => track('member-card-report-tapped')}
        />
        {reviewRow && (
          <Row
            href={reviewRow.href}
            icon={History}
            label="Review your last session"
            title={reviewRow.venueName}
            line={reviewRowLine(reviewRow)}
            onTap={() => track('member-card-review-tapped')}
          />
        )}
      </div>
    </motion.div>
  )
}

function Row({
  href,
  icon: Icon,
  label,
  title,
  line,
  onTap,
}: {
  href: string
  icon: LucideIcon
  label: string
  title: string
  line: string
  onTap: () => void
}) {
  return (
    <Link
      href={href}
      onClick={() => {
        sound.play('tap')
        onTap()
      }}
      className="group flex min-h-11 w-full items-center gap-4 p-4 text-left transition hover:bg-foreground/[0.04] active:bg-foreground/[0.06]"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground/[0.05] ring-1 ring-foreground/10">
        <Icon className="size-5 text-pip" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-2xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span className="mt-0.5 block text-base font-semibold leading-snug">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{line}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  )
}
