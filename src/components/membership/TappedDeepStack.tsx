'use client'

// Three times the chips, drawn: the stack you sit with on the ladder beside the
// one you sit with here for the same price, then all five prices. Every number
// is the table's own (`DEEP_STACK_TABLES`).

import { Stage } from '@/components/membership/Stage'
import { DEEP_STACK_TABLES, deepStackTwin } from '@/config/venues'
import { useMoney } from '@/lib/useMoney'

const CHIPS_ON_THE_LADDER = 5

function Stack({ chips, label, count }: { chips: number; label: string; count: string }) {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <span aria-hidden className="flex flex-col-reverse">
        {Array.from({ length: chips }, (_, i) => (
          <span
            key={i}
            className="-mt-0.5 h-3 w-16 rounded-[50%/60%] border border-dashed border-foreground/50 bg-pip shadow-[0_2px_0_var(--color-table-shade)]"
          />
        ))}
      </span>
      <span className="text-center">
        <span className="block text-lg font-semibold tabular-nums">{count}</span>
        <span className="block text-xs text-muted-foreground">{label}</span>
      </span>
    </div>
  )
}

export function TappedDeepStack() {
  const money = useMoney()
  const table = DEEP_STACK_TABLES[0]
  const twin = table && deepStackTwin(table)
  if (!table || !twin) return null
  const stack = table.startingStack ?? table.buyIn
  return (
    <Stage>
      <div className="flex items-end justify-center gap-12 px-4 pb-4 pt-6">
        <Stack chips={CHIPS_ON_THE_LADDER} count={money(twin.buyIn)} label={twin.name} />
        <Stack
          chips={Math.round((CHIPS_ON_THE_LADDER * stack) / twin.buyIn)}
          count={money(stack)}
          label="Deep Stack"
        />
      </div>
      <p className="pb-4 text-center text-sm">Same {money(table.buyIn)} to sit down.</p>
      <ul
        aria-label="The five prices"
        className="flex flex-wrap justify-center gap-1.5 border-t border-foreground/[0.08] bg-background/40 px-3 py-3"
      >
        {DEEP_STACK_TABLES.map((t) => (
          <li
            key={t.id}
            className="rounded-full bg-foreground/[0.08] px-2.5 py-1 text-xs font-semibold tabular-nums"
          >
            {money(t.buyIn)}
          </li>
        ))}
      </ul>
    </Stage>
  )
}
