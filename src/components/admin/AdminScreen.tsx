'use client'

// The admin panel (docs/admin.md): Team Pip's numbers, on one page. Who may
// look is the server's call: `admin_metrics()` refuses anyone without the
// `team` badge, and this screen says so when it does.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PageShell } from '@/components/PageShell'
import {
  loadMetrics,
  loadRooms,
  loadSources,
  type Metrics,
  type Rooms,
  type Sources,
  type Window,
} from '@/lib/admin/api'
import { syncConfigured } from '@/lib/sync/client'
import { useSync } from '@/store/sync'
import { cn } from '@/lib/utils'
import { sound } from '@/lib/sound'
import { AdminView } from './AdminView'
import { FinanceView } from './FinanceView'
import { PlayersView } from './PlayersView'

const TABS = { numbers: 'Numbers', players: 'Players', finance: 'Financials' } as const
type Tab = keyof typeof TABS

export function AdminScreen() {
  const router = useRouter()
  const ready = useSync((s) => s.ready)
  const signedIn = useSync((s) => s.status === 'signed-in')
  // Numbers, Players (reports, flagged names and one account's page), or
  // Financials: what Pip costs to run and what is left.
  const [tab, setTab] = useState<Tab>('numbers')
  const [days, setDays] = useState<Window>(30)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [problem, setProblem] = useState<'team' | 'offline' | null>(null)
  const [sources, setSources] = useState<Sources | null>(null)
  const [sourcesState, setSourcesState] = useState<'loading' | 'failed'>('loading')
  const [rooms, setRooms] = useState<Rooms | null>(null)
  const [busy, setBusy] = useState(false)
  // Only the latest request may land: a slow 90 days must not overwrite 7.
  const asked = useRef(0)

  const load = useCallback((window: Window, refresh: boolean) => {
    const mine = ++asked.current
    setBusy(true)
    setSourcesState('loading')
    const numbers = loadMetrics(window).then((r) => {
      if (mine !== asked.current) return
      if (r.ok) setMetrics(r.value)
      setProblem(r.ok ? null : r.problem)
    })
    const outside = loadSources(window, refresh).then((s) => {
      if (mine !== asked.current) return
      // A failed reload keeps what was there; the first one says it failed.
      if (s) setSources(s)
      else setSourcesState('failed')
    })
    void loadRooms().then((r) => {
      if (mine === asked.current) setRooms(r)
    })
    void Promise.all([numbers, outside]).then(() => {
      if (mine === asked.current) setBusy(false)
    })
  }, [])

  useEffect(() => {
    if (!signedIn) return
    const first = setTimeout(() => load(days, false), 0)
    return () => clearTimeout(first)
  }, [signedIn, days, load])

  const message = !syncConfigured()
    ? 'This build has no accounts, so there is nothing to show.'
    : !ready
      ? null
      : !signedIn
        ? 'Sign in to open this page.'
        : problem === 'team'
          ? 'This page is for Team Pip.'
          : problem === 'offline' && !metrics
            ? 'The numbers could not be reached.'
            : null

  return (
    <PageShell leading="back" backLabel="Back" onBack={() => router.push('/game')}>
      <div className="@container flex w-full flex-col">
        {!message && (
          <div
            role="tablist"
            aria-label="Admin"
            className="mb-6 flex gap-1 self-start rounded-2xl bg-foreground/[0.05] p-1"
          >
            {(Object.keys(TABS) as Tab[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => {
                  sound.play('tap')
                  setTab(t)
                }}
                className={cn(
                  'min-h-9 rounded-xl px-4 text-sm font-medium transition',
                  tab === t
                    ? 'bg-foreground/[0.1] text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {TABS[t]}
              </button>
            ))}
          </div>
        )}
        {message ? (
          <p className="px-1 text-sm text-muted-foreground">{message}</p>
        ) : tab === 'players' ? (
          <PlayersView />
        ) : tab === 'finance' ? (
          <FinanceView sources={sources} />
        ) : metrics ? (
          <AdminView
            days={days}
            onDays={setDays}
            onRefresh={() => load(days, true)}
            busy={busy}
            metrics={metrics}
            sources={sources}
            sourcesState={sourcesState}
            rooms={rooms}
            onPlayers={() => setTab('players')}
          />
        ) : (
          <p className="px-1 text-sm text-muted-foreground">Loading…</p>
        )}
      </div>
    </PageShell>
  )
}
