import { cn } from '@/lib/utils'

/** The frame a picture on the membership page sits in: the table's cloth, lit from above. */
export function Stage({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      data-mirror="skip"
      className={cn(
        'w-full overflow-hidden rounded-3xl border border-foreground/10 bg-[radial-gradient(ellipse_at_50%_25%,color-mix(in_oklab,var(--color-pip)_24%,var(--color-table-cloth)),var(--color-table-cloth)_85%)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** A few facts side by side under a picture: a number or a word, and what it is. */
export function Facts({ facts }: { facts: readonly (readonly [string, string])[] }) {
  return (
    <dl className="grid grid-cols-3 divide-x divide-foreground/[0.08] border-t border-foreground/[0.08] bg-background/40">
      {facts.map(([what, value]) => (
        <div key={what} className="flex min-w-0 flex-col-reverse px-2 py-3 text-center">
          <dt className="text-xs text-muted-foreground">{what}</dt>
          <dd className="text-base font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
