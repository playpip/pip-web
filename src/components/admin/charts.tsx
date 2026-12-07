'use client'

// The admin panel's charts (docs/admin.md). Hand-rolled like RollGraph, and
// plainer: these are read for their numbers, so they carry an axis, a legend
// when there is more than one series, and a readout under the pointer.

import { useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * The series colours, in a fixed order, for charts with more than one series.
 * Checked as a set against Pip's near-black surface for colour-blind separation
 * and contrast; a single series wears the pip accent instead.
 */
export const SERIES_COLOURS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b'] as const

export interface Series {
  key: string
  label: string
  colour?: string
}

export type Row = { day: string } & Record<string, number | string>

const num = (n: number) => n.toLocaleString('en-GB')

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })

/** The next round number at or above `n`, so the axis ends on a figure worth reading. */
function niceMax(n: number): number {
  if (n <= 4) return 4
  const pow = 10 ** Math.floor(Math.log10(n))
  for (const step of [1, 2, 2.5, 5, 10]) if (n <= step * pow) return step * pow
  return 10 * pow
}

/** Compact past ten thousand, in full below it: one style per axis. */
const tick = (n: number, max: number) =>
  max >= 10_000 ? `${Math.round(n / 100) / 10}K` : num(Math.round(n * 10) / 10)

/** Days folded into weeks (named by their first day), once there are too many to draw a bar each. */
function byWeek(rows: Row[], keys: string[]): Row[] {
  const out: Row[] = []
  for (let i = 0; i < rows.length; i += 7) {
    const week: Row = { day: rows[i].day }
    for (const k of keys) {
      week[k] = rows.slice(i, i + 7).reduce((n, r) => n + Number(r[k] ?? 0), 0)
    }
    out.push(week)
  }
  return out
}

/**
 * A chart over days: lines, or columns stacked by series.
 *
 * Columns fold into weeks past 45 days, because a column per day stops being a
 * column. Lines never fold: a daily line over a year is still a line.
 */
export function TimeChart({
  rows: daily,
  series,
  kind = 'line',
  className,
}: {
  rows: Row[]
  series: Series[]
  kind?: 'line' | 'bars'
  className?: string
}) {
  const [at, setAt] = useState<number | null>(null)
  const keys = series.map((s) => s.key)
  const weekly = kind === 'bars' && daily.length > 45
  const rows = weekly ? byWeek(daily, keys) : daily
  const colour = (i: number) =>
    series[i].colour ??
    (series.length === 1 ? 'var(--color-pip)' : SERIES_COLOURS[i % SERIES_COLOURS.length])

  const value = (r: Row, k: string) => Number(r[k] ?? 0)
  const top =
    kind === 'bars'
      ? Math.max(0, ...rows.map((r) => keys.reduce((n, k) => n + value(r, k), 0)))
      : Math.max(0, ...rows.flatMap((r) => keys.map((k) => value(r, k))))
  const max = niceMax(top)
  const n = rows.length
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50)
  const y = (v: number) => 100 - (v / max) * 100

  const pick = (clientX: number, box: DOMRect) => {
    if (n === 0) return
    const f = Math.max(0, Math.min(1, (clientX - box.left) / box.width))
    setAt(kind === 'bars' ? Math.min(n - 1, Math.floor(f * n)) : Math.round(f * (n - 1)))
  }
  const row = at !== null ? rows[at] : null
  const atX = at === null ? 0 : kind === 'bars' ? ((at + 0.5) / n) * 100 : x(at)
  const label = (r: Row) => (weekly ? `Week of ${shortDay(r.day)}` : shortDay(r.day))

  if (n === 0) return <p className="text-sm text-muted-foreground">Nothing yet.</p>

  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map((s, i) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span
                className={cn('w-3 shrink-0 rounded-full', kind === 'bars' ? 'h-2.5' : 'h-0.5')}
                style={{ background: colour(i) }}
              />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <div className="flex h-40 w-9 shrink-0 flex-col justify-between text-right text-2xs leading-none text-muted-foreground tabular-nums">
          <span>{tick(max, max)}</span>
          <span>{tick(max / 2, max)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="relative h-40 touch-pan-y rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-foreground/40"
            role="img"
            aria-label={`${series.map((s) => s.label).join(', ')} by ${weekly ? 'week' : 'day'}`}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the plot takes focus so the arrow keys can read it
            tabIndex={0}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setAt(null)}
            onBlur={() => setAt(null)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
              e.preventDefault()
              const step = e.key === 'ArrowLeft' ? -1 : 1
              setAt((i) => Math.max(0, Math.min(n - 1, (i ?? (step > 0 ? -1 : n)) + step)))
            }}
          >
            {/* The grid: three hairlines, level with the axis figures. */}
            {[0, 50, 100].map((p) => (
              <span
                key={p}
                className="absolute inset-x-0 border-t border-foreground/[0.07]"
                style={{ top: `${p}%` }}
              />
            ))}
            {kind === 'line' ? (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 size-full overflow-visible"
                aria-hidden
              >
                {series.map((s, i) => {
                  const line = rows
                    .map((r, j) => `${j === 0 ? 'M' : 'L'} ${x(j)} ${y(value(r, s.key))}`)
                    .join(' ')
                  return (
                    <g key={s.key}>
                      {series.length === 1 && n > 1 && (
                        <path d={`${line} L 100 100 L 0 100 Z`} fill={colour(i)} opacity={0.1} />
                      )}
                      <path
                        d={
                          n > 1
                            ? line
                            : `M 0 ${y(value(rows[0], s.key))} L 100 ${y(value(rows[0], s.key))}`
                        }
                        fill="none"
                        stroke={colour(i)}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </g>
                  )
                })}
              </svg>
            ) : (
              <div className="absolute inset-0 flex items-end">
                {rows.map((r, j) => {
                  const shown = series
                    .map((s, i) => ({ key: s.key, v: value(r, s.key), c: colour(i) }))
                    .filter((p) => p.v > 0)
                  return (
                    <div
                      key={r.day}
                      className="flex h-full min-w-0 flex-1 flex-col-reverse items-center gap-0.5"
                    >
                      {shown.map((p, k) => (
                        <span
                          key={p.key}
                          className={cn(
                            'w-[70%] max-w-6 shrink-0 transition-opacity',
                            k === shown.length - 1 && 'rounded-t-sm',
                            at !== null && at !== j && 'opacity-45',
                          )}
                          style={{ height: `${(p.v / max) * 100}%`, background: p.c, minHeight: 2 }}
                        />
                      ))}
                    </div>
                  )
                })}
              </div>
            )}
            {row && (
              <>
                {kind === 'line' && (
                  <>
                    <span
                      className="pointer-events-none absolute inset-y-0 w-px bg-foreground/25"
                      style={{ left: `${atX}%` }}
                    />
                    {series.map((s, i) => (
                      <span
                        key={s.key}
                        className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background"
                        style={{
                          left: `${atX}%`,
                          top: `${y(value(row, s.key))}%`,
                          background: colour(i),
                        }}
                      />
                    ))}
                  </>
                )}
                <div
                  className={cn(
                    'pointer-events-none absolute top-0 z-10 w-max max-w-[16rem] rounded-xl bg-popover px-3 py-2 text-xs shadow-lg ring-1 ring-foreground/10',
                    atX < 30 ? 'left-0' : atX > 70 ? 'right-0' : '-translate-x-1/2',
                  )}
                  style={atX >= 30 && atX <= 70 ? { left: `${atX}%` } : undefined}
                >
                  <p className="text-muted-foreground">{label(row)}</p>
                  {series.map((s, i) => (
                    <p key={s.key} className="mt-0.5 flex items-center gap-1.5">
                      <span
                        className="h-0.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: colour(i) }}
                      />
                      <span className="font-semibold tabular-nums">{num(value(row, s.key))}</span>
                      <span className="text-muted-foreground">{s.label}</span>
                    </p>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mt-1.5 flex justify-between gap-2 text-2xs whitespace-nowrap text-muted-foreground tabular-nums">
            <span>{shortDay(rows[0].day)}</span>
            {n > 2 && (
              <span className="hidden @[15rem]:inline">
                {shortDay(rows[Math.floor((n - 1) / 2)].day)}
              </span>
            )}
            {n > 1 && <span>{shortDay(rows[n - 1].day)}</span>}
          </div>
        </div>
      </div>
      {/* The same numbers as a table, for a screen reader. */}
      <div className="sr-only">
        <table>
          <thead>
            <tr>
              <th>{weekly ? 'Week of' : 'Day'}</th>
              {series.map((s) => (
                <th key={s.key}>{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.day}>
                <td>{shortDay(r.day)}</td>
                {series.map((s) => (
                  <td key={s.key}>{value(r, s.key)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}

/**
 * A ranked list: a name, a figure, and a bar behind them for the eye. For top
 * pages, queries, countries and the like, where the names are the point.
 */
export function BarList({
  rows,
  format = num,
  empty = 'Nothing yet.',
  limit = 10,
}: {
  rows: { name: string; n: number; note?: string }[]
  format?: (n: number) => string
  empty?: string
  limit?: number
}) {
  const [all, setAll] = useState(false)
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>
  const max = Math.max(1, ...rows.map((r) => r.n))
  const shown = all ? rows : rows.slice(0, limit)
  return (
    <div className="@container flex flex-col gap-1">
      <ul className="flex flex-col gap-1">
        {shown.map((r) => (
          <li key={r.name} className="relative flex min-h-8 items-center gap-3 px-2.5 py-1 text-sm">
            <span
              className="absolute inset-y-0 left-0 rounded-md bg-foreground/[0.07]"
              style={{ width: `${Math.max(1.5, (r.n / max) * 100)}%` }}
            />
            <span
              className="relative min-w-0 flex-1 [overflow-wrap:anywhere] @[15rem]:truncate"
              title={r.name}
            >
              {r.name || '(none)'}
            </span>
            {r.note && (
              <span className="relative hidden shrink-0 text-xs text-muted-foreground tabular-nums @[15rem]:inline">
                {r.note}
              </span>
            )}
            <span className="relative shrink-0 font-medium tabular-nums">{format(r.n)}</span>
          </li>
        ))}
      </ul>
      {rows.length > limit && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="self-start rounded-md px-2.5 py-1 text-xs text-muted-foreground transition hover:text-foreground"
        >
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  )
}
