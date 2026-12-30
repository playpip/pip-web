'use client'

// The admin panel's Financials tab (docs/admin.md → Financials): what Pip
// costs to run and what it brings in, typed in by the team and kept in the
// database, and what is left month by month. The server decides who may:
// every call here is refused without the `team` badge.

import { type ReactNode, useEffect, useState } from 'react'
import { RowButton } from '@/components/social/parts'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { type CurrencyCode, MEMBERSHIP_PRICES } from '@/config/membership'
import type { Sources } from '@/lib/admin/api'
import { type Draft, deleteLine, loadFinance, saveLine } from '@/lib/admin/finance'
import {
  byCategory,
  type Cadence,
  type Kind,
  type Line,
  ledger,
  monthsTo,
  running,
  toPence,
} from '@/lib/admin/financeMaths'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { Panel, Panels, Section, Tile, Tiles } from './AdminView'
import { BarList } from './charts'
import { Empty, List, Mark } from './PlayersView'

/** How many months the table goes back, this one included. */
const MONTHS = 12

/** Pence as pounds, to the penny only when there are pennies. */
function pounds(pence: number): string {
  const whole = Math.round(pence)
  const text = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: whole % 100 === 0 ? 0 : 2,
  }).format(Math.abs(whole) / 100)
  return whole < 0 ? `−${text}` : text
}

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

/**
 * Per-currency amounts as one figure in pence, at the rates the prices were set
 * from (docs/admin.md). A currency with no rate is left out, and `partial` says so.
 */
function inPence(amounts: Record<string, number>): { pence: number; partial: boolean } {
  let pence = 0
  let partial = false
  for (const [currency, minor] of Object.entries(amounts)) {
    const price = MEMBERSHIP_PRICES[currency.toUpperCase() as CurrencyCode]
    if (price) pence += minor / price.ratePerGbp
    else if (minor !== 0) partial = true
  }
  return { pence, partial }
}

/**
 * Memberships month by month, in pence: what they were worth (`byMonth`, a
 * yearly plan a twelfth) or what was paid (`paidByMonth`, a yearly plan in full
 * when it was bought). `partial` when a source or a currency is missing.
 */
function subscriptionMonths(
  sources: Sources | null,
  field: 'byMonth' | 'paidByMonth',
): {
  months: Record<string, number>
  partial: boolean
} {
  const months: Record<string, number> = {}
  let partial = false
  for (const source of [sources?.stripe, sources?.stores]) {
    const byMonth = source?.state === 'ok' ? source.data[field] : undefined
    if (!byMonth) partial = true
    for (const [month, amounts] of Object.entries(byMonth ?? {})) {
      const one = inPence(amounts)
      months[month] = (months[month] ?? 0) + one.pence
      partial ||= one.partial
    }
  }
  return { months, partial }
}

/** Monthly recurring revenue as one figure in pence. Null until Stripe has answered. */
function recurring(sources: Sources | null): { pence: number; partial: boolean } | null {
  if (sources?.stripe.state !== 'ok') return null
  const sets = [sources.stripe.data.mrr]
  if (sources.stores.state === 'ok') sets.push(sources.stores.data.mrr)
  let pence = 0
  let partial = sources.stores.state !== 'ok'
  for (const set of sets) {
    const one = inPence(set)
    pence += one.pence
    partial ||= one.partial
  }
  return { pence, partial }
}

const CADENCE: Record<Cadence, string> = { monthly: 'Monthly', yearly: 'Yearly', once: 'One-off' }

/** When a line counts, in words. */
function timing(line: Line): string {
  if (line.cadence === 'once') return `${pounds(line.pence)} once · ${monthName(line.starts)}`
  const amount =
    line.cadence === 'yearly'
      ? `${pounds(line.pence)} a year (${pounds(line.pence / 12)} a month)`
      : `${pounds(line.pence)} a month`
  const until = line.ends ? ` until ${monthName(line.ends)}` : ''
  return `${amount} · from ${monthName(line.starts)}${until}`
}

const FIELD =
  'min-h-11 w-full min-w-0 rounded-xl border border-foreground/10 bg-foreground/[0.05] px-3 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-foreground/30'

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-xs text-muted-foreground">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  )
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Record<T, string>
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5 text-xs text-muted-foreground">
      <legend className="mb-1.5">{label}</legend>
      <div className="flex gap-1 self-start rounded-xl bg-foreground/[0.05] p-1">
        {(Object.keys(options) as T[]).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={cn(
              'min-h-9 rounded-lg px-3 text-sm font-medium transition',
              value === option
                ? 'bg-foreground/[0.1] text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {options[option]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * Adding a line, or changing one. Mounted only while open, so its fields start
 * from the line it was opened on (docs/development.md → set-state-in-effect).
 */
function LineForm({
  line,
  kind: startKind,
  month,
  categories,
  onSaved,
  onClose,
}: {
  line: Line | null
  kind: Kind
  month: string
  categories: string[]
  onSaved: () => void
  onClose: () => void
}) {
  const [kind, setKind] = useState<Kind>(line?.kind ?? startKind)
  const [name, setName] = useState(line?.name ?? '')
  const [amount, setAmount] = useState(line ? (line.pence / 100).toFixed(2) : '')
  const [cadence, setCadence] = useState<Cadence>(line?.cadence ?? 'monthly')
  const [starts, setStarts] = useState(line?.starts ?? month)
  const [ends, setEnds] = useState(line?.ends ?? '')
  const [category, setCategory] = useState(line?.category ?? '')
  const [note, setNote] = useState(line?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const save = async () => {
    const pence = toPence(amount)
    if (!name.trim()) return setProblem('Give it a name.')
    if (pence === null) return setProblem('The amount needs to be more than nothing, in pounds.')
    const draft: Draft = {
      kind,
      name: name.trim(),
      category: category.trim(),
      pence,
      cadence,
      starts,
      ends: cadence === 'once' || !ends ? null : ends,
      note: note.trim() || null,
    }
    sound.play('tap')
    setBusy(true)
    const failed = await saveLine(line?.id ?? null, draft)
    setBusy(false)
    setProblem(failed)
    if (!failed) onSaved()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {line ? `Change “${line.name}”` : kind === 'cost' ? 'A new cost' : 'New income'}
        </DialogTitle>
      </DialogHeader>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          <Choice
            label="Kind"
            value={kind}
            options={{ cost: 'Cost', income: 'Income' }}
            onChange={setKind}
          />
          <Choice label="How often" value={cadence} options={CADENCE} onChange={setCadence} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="finance-name" label="Name">
            <input
              id="finance-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder={kind === 'cost' ? 'Hosting' : 'Sponsorship'}
              className={FIELD}
            />
          </Field>
          <Field
            id="finance-amount"
            label={
              cadence === 'yearly'
                ? 'Pounds a year'
                : cadence === 'monthly'
                  ? 'Pounds a month'
                  : 'Pounds'
            }
          >
            <input
              id="finance-amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="20.00"
              className={cn(FIELD, 'tabular-nums')}
            />
          </Field>
          <Field id="finance-starts" label={cadence === 'once' ? 'Month' : 'First month'}>
            <input
              id="finance-starts"
              type="month"
              value={starts}
              onChange={(e) => setStarts(e.target.value)}
              placeholder="2026-12"
              required
              className={FIELD}
            />
          </Field>
          {cadence !== 'once' && (
            <Field id="finance-ends" label="Last month (leave empty while it is still running)">
              <input
                id="finance-ends"
                type="month"
                value={ends}
                min={starts}
                onChange={(e) => setEnds(e.target.value)}
                placeholder="2027-12"
                className={FIELD}
              />
            </Field>
          )}
          <Field id="finance-category" label="Category (optional)">
            <input
              id="finance-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              maxLength={40}
              list="finance-categories"
              placeholder="Hosting, ads, fees…"
              className={FIELD}
            />
            <datalist id="finance-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field id="finance-note" label="Note (optional)">
            <input
              id="finance-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              className={FIELD}
            />
          </Field>
        </div>
        {cadence === 'yearly' && (
          <p className="text-xs text-muted-foreground">
            A yearly line counts a twelfth in every month, not all at once in the month it is paid.
          </p>
        )}
        {problem && <p className="text-sm text-destructive">{problem}</p>}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="min-h-9 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/85 active:scale-[0.97] disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
          <RowButton disabled={busy} onClick={onClose}>
            Cancel
          </RowButton>
        </div>
      </form>
    </>
  )
}

/** The lines of one kind, each with Change and Delete. */
function Lines({
  lines,
  month,
  empty,
  busy,
  onEdit,
  onDelete,
}: {
  lines: Line[]
  month: string
  empty: string
  busy: boolean
  onEdit: (line: Line) => void
  onDelete: (line: Line) => void
}) {
  // Delete asks twice: the first press arms it, the second does it.
  const [armed, setArmed] = useState<number | null>(null)
  if (lines.length === 0) return <Empty>{empty}</Empty>
  return (
    <List>
      {lines.map((line) => {
        const over = line.cadence === 'once' ? line.starts < month : (line.ends ?? month) < month
        return (
          <li
            key={line.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 [overflow-wrap:anywhere]">
                <span className={cn('font-medium', over && 'text-muted-foreground')}>
                  {line.name}
                </span>
                {line.category && <Mark>{line.category}</Mark>}
                {over && line.cadence !== 'once' && <Mark>Ended</Mark>}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums [overflow-wrap:anywhere]">
                {timing(line)}
                {line.note ? ` · ${line.note}` : ''}
              </span>
            </div>
            <div className="flex gap-2">
              <RowButton disabled={busy} onClick={() => onEdit(line)}>
                Change
              </RowButton>
              <RowButton
                disabled={busy}
                onClick={() => {
                  if (armed === line.id) onDelete(line)
                  setArmed(armed === line.id ? null : line.id)
                }}
              >
                {armed === line.id ? 'Really delete?' : 'Delete'}
              </RowButton>
            </div>
          </li>
        )
      })}
    </List>
  )
}

export function FinanceView({ sources }: { sources: Sources | null }) {
  const [lines, setLines] = useState<Line[] | 'failed' | null>(null)
  const [version, setVersion] = useState(0)
  // The form: closed, open on a new line of one kind, or open on a line.
  const [open, setOpen] = useState<{ line: Line | null; kind: Kind; key: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // This month, in UTC as the rest of the page is.
  const [month] = useState(() => new Date().toISOString().slice(0, 7))

  // `version` is here on purpose: bumping it reads the lines again.
  useEffect(() => {
    let live = true
    void loadFinance().then((r) => {
      if (live && version >= 0) setLines(r ?? 'failed')
    })
    return () => {
      live = false
    }
  }, [version])

  const show = (line: Line | null, kind: Kind) => {
    sound.play('tap')
    setProblem(null)
    setOpen({ line, kind, key: Date.now() })
  }

  const remove = async (line: Line) => {
    sound.play('tap')
    setBusy(true)
    const failed = await deleteLine(line.id)
    setBusy(false)
    setProblem(failed)
    if (!failed) setVersion((v) => v + 1)
  }

  if (lines === null) return <p className="px-1 text-sm text-muted-foreground">Loading…</p>
  if (lines === 'failed') {
    return <p className="px-1 text-sm text-muted-foreground">The financials could not be read.</p>
  }

  const costs = lines.filter((l) => l.kind === 'cost')
  const income = lines.filter((l) => l.kind === 'income')
  const months12 = monthsTo(month, MONTHS)
  const subscriptions = subscriptionMonths(sources, 'byMonth')
  const paid = subscriptionMonths(sources, 'paidByMonth')
  const paidTotal = months12.reduce((n, m) => n + (paid.months[m] ?? 0), 0)
  const months = ledger(lines, months12, subscriptions.months).reverse()
  const total = months.reduce(
    (sum, m) => ({
      income: sum.income + m.income,
      costs: sum.costs + m.costs,
      profit: sum.profit + m.profit,
    }),
    { income: 0, costs: 0, profit: 0 },
  )
  const runningCosts = running(lines, month)
  const mrr = recurring(sources)
  const categories = [...new Set(lines.map((l) => l.category).filter(Boolean))].sort()
  const split = byCategory(lines, month).map((c) => ({ ...c, name: c.name || 'No category' }))

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4 px-1">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Financials</h1>
          <div className="flex gap-2">
            <RowButton primary onClick={() => show(null, 'cost')}>
              Add a cost
            </RowButton>
            <RowButton onClick={() => show(null, 'income')}>Add income</RowButton>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          In pounds. Subscriptions are read live from Stripe and the apps, before fees; costs and
          any other income are what the team has typed in here.
        </p>
        {problem && <p className="text-sm text-destructive">{problem}</p>}
      </header>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="sm:max-w-xl">
          {open && (
            <LineForm
              key={open.key}
              line={open.line}
              kind={open.kind}
              month={month}
              categories={categories}
              onClose={() => setOpen(null)}
              onSaved={() => {
                setOpen(null)
                setVersion((v) => v + 1)
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Section title="Now" note={monthName(month)}>
        <Tiles>
          <Tile
            label="Running costs a month"
            value={pounds(runningCosts)}
            sub={`${pounds(runningCosts * 12)} a year · no one-offs`}
          />
          <Tile
            label="Recurring revenue a month"
            value={mrr ? `≈ ${pounds(mrr.pence)}` : 'n/a'}
            sub={
              !mrr
                ? 'Stripe has not answered'
                : mrr.partial
                  ? 'Before fees · not every source counted'
                  : 'Stripe and the apps, before fees'
            }
          />
          <Tile
            label={`Subscriptions paid, ${monthName(month)}`}
            value={`≈ ${pounds(paid.months[month] ?? 0)}`}
            sub={
              paid.partial
                ? 'Yearly plans in full · not every source counted'
                : 'Yearly plans in full, before fees'
            }
          />
          <Tile
            label="Left after running costs"
            value={mrr ? `≈ ${pounds(mrr.pence - runningCosts)}` : 'n/a'}
            sub="Recurring revenue less running costs"
          />
          <Tile
            label={`Profit, ${MONTHS} months`}
            value={`≈ ${pounds(total.profit)}`}
            sub={`${pounds(total.income)} in · ${pounds(total.costs)} out`}
          />
        </Tiles>
      </Section>

      <Section
        title="Month by month"
        note={
          subscriptions.partial || paid.partial
            ? 'Not every subscription source counted'
            : 'Income spreads a yearly plan over its twelve months. Subscriptions paid shows it in full when it was bought'
        }
      >
        <Panel title={`The last ${MONTHS} months`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm tabular-nums">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-4 font-normal">Month</th>
                  <th className="py-1.5 pr-4 text-right font-normal">Subscriptions paid</th>
                  <th className="py-1.5 pr-4 text-right font-normal">Income</th>
                  <th className="py-1.5 pr-4 text-right font-normal">Costs</th>
                  <th className="py-1.5 text-right font-normal">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foreground/[0.07]">
                {months.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2 pr-4">{monthName(m.month)}</td>
                    <td className="py-2 pr-4 text-right">{pounds(paid.months[m.month] ?? 0)}</td>
                    <td className="py-2 pr-4 text-right">{pounds(m.income)}</td>
                    <td className="py-2 pr-4 text-right">{pounds(m.costs)}</td>
                    <td
                      className={cn(
                        'py-2 text-right font-medium',
                        Math.round(m.profit) < 0 && 'text-destructive',
                      )}
                    >
                      {pounds(m.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-foreground/20 font-medium">
                  <td className="py-2 pr-4">Total</td>
                  <td className="py-2 pr-4 text-right">{pounds(paidTotal)}</td>
                  <td className="py-2 pr-4 text-right">{pounds(total.income)}</td>
                  <td className="py-2 pr-4 text-right">{pounds(total.costs)}</td>
                  <td
                    className={cn(
                      'py-2 text-right',
                      Math.round(total.profit) < 0 && 'text-destructive',
                    )}
                  >
                    {pounds(total.profit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Panel>
      </Section>

      <Section title="What is recorded">
        <Panels>
          <Panel title={`Costs (${costs.length})`}>
            <Lines
              lines={costs}
              month={month}
              empty="No costs yet. Add what Pip pays for each month."
              busy={busy}
              onEdit={(line) => show(line, line.kind)}
              onDelete={(line) => void remove(line)}
            />
          </Panel>
          <Panel title={`Income (${income.length})`}>
            <Lines
              lines={income}
              month={month}
              empty="Nothing recorded. Subscriptions are counted by themselves; add any other income."
              busy={busy}
              onEdit={(line) => show(line, line.kind)}
              onDelete={(line) => void remove(line)}
            />
          </Panel>
          <Panel title={`Costs in ${monthName(month)}, by category`}>
            <BarList rows={split} format={pounds} empty="Nothing this month." />
          </Panel>
        </Panels>
      </Section>
    </div>
  )
}
