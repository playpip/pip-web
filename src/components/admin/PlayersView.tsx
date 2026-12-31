'use client'

// The admin panel's Players tab (docs/admin.md → Players): the reports, the
// names the word filter refuses, looking an account up, and one account's page
// with what the team can do about it. The server decides who may: every call
// here is refused without the `team` badge.

import { type ReactNode, useEffect, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { RowButton } from '@/components/social/parts'
import {
  type Action,
  act,
  type BlockRow,
  endGrant,
  type Found,
  findPlayers,
  grantMembership,
  loadNames,
  loadPlayer,
  loadReports,
  type Player,
  type PlayerReport,
  type Report,
  resolveReport,
} from '@/lib/admin/players'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { num, Panel, Panels, Section, Tile, Tiles } from './AdminView'

const day = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'never'

const REASON: Record<string, string> = {
  abuse: 'abuse',
  camera: 'their camera',
  cheating: 'cheating',
  profile: 'their profile',
  other: 'something else',
}

const DONE: Record<string, string> = {
  flag: 'Flagged',
  unflag: 'Unflagged',
  'clear-bio': 'Bio cleared',
  'reset-handle': 'Handle reset',
  'resolve-reports': 'Every open report closed',
  'resolve-report': 'Report closed',
  'reopen-report': 'Report opened again',
  suspend: 'Suspended',
  restore: 'Suspension lifted',
  'grant-month': 'Given a month of membership',
  'grant-year': 'Given a year of membership',
  'grant-life': 'Given membership for life',
  'end-grant': 'Given membership ended',
}

export function Mark({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-2xs font-medium',
        strong ? 'bg-destructive/15 text-destructive' : 'bg-foreground/[0.08] text-foreground/80',
      )}
    >
      {children}
    </span>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
)

export const List = ({ children }: { children: ReactNode }) => (
  <ul className="flex flex-col divide-y divide-foreground/[0.07]">{children}</ul>
)

/** A handle that opens that account's page. */
function Who({
  id,
  handle,
  onOpen,
}: {
  id: string
  handle: string | null
  onOpen: (id: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(id)}
      className="font-medium underline-offset-4 hover:underline"
    >
      {handle ? `@${handle}` : 'an account with no profile'}
    </button>
  )
}

/** One account in a list: opens its page, with room for a button at the end. */
function Account({
  account,
  onOpen,
  children,
}: {
  account: Found
  onOpen: (id: string) => void
  children?: ReactNode
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
      <button
        type="button"
        onClick={() => onOpen(account.id)}
        className="group flex min-w-0 flex-1 flex-col gap-0.5 text-left text-sm"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 [overflow-wrap:anywhere]">
          <span className="font-medium group-hover:underline">{account.name ?? 'No name'}</span>
          {account.handle && <span className="text-muted-foreground">@{account.handle}</span>}
          {account.flagged && <Mark>Flagged</Mark>}
          {account.suspended && <Mark strong>Suspended</Mark>}
          {account.openReports > 0 && (
            <Mark strong>
              {num(account.openReports)} open {account.openReports === 1 ? 'report' : 'reports'}
            </Mark>
          )}
        </span>
        <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {account.said && account.said !== account.name ? `Says “${account.said}” · ` : ''}
          {account.email ?? 'No email'} · joined {day(account.created)}
        </span>
      </button>
      {children}
    </li>
  )
}

// --- the lists ------------------------------------------------------------------

function Queue({ onOpen }: { onOpen: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Found[] | null>(null)
  const [names, setNames] = useState<Found[] | 'failed' | null>(null)
  const [reports, setReports] = useState<Report[] | 'failed' | null>(null)
  const [resolved, setResolved] = useState(false)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const q = query.trim()
  const short = q.replace(/^@/, '').length < 2

  useEffect(() => {
    if (short) return
    let live = true
    const t = setTimeout(() => {
      void findPlayers(q).then((r) => {
        if (live) setResults(r ?? [])
      })
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q, short])

  // `version` is in each list on purpose: bumping it reads the lists again.
  useEffect(() => {
    let live = true
    void loadNames().then((r) => {
      if (live && version >= 0) setNames(r ?? 'failed')
    })
    return () => {
      live = false
    }
  }, [version])

  useEffect(() => {
    let live = true
    void loadReports(resolved).then((r) => {
      if (live && version >= 0) setReports(r ?? 'failed')
    })
    return () => {
      live = false
    }
  }, [resolved, version])

  const run = async (key: string, job: () => Promise<string | null>) => {
    sound.play('tap')
    setBusy(key)
    const failed = await job()
    setBusy(null)
    setProblem(failed)
    if (!failed) setVersion((v) => v + 1)
  }

  const waiting = names && names !== 'failed' ? names.filter((n) => !n.flagged) : []
  const dealt = names && names !== 'failed' ? names.filter((n) => n.flagged) : []

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4 px-1">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Players</h1>
        <label className="flex items-center gap-2.5 rounded-2xl border border-foreground/10 bg-foreground/[0.05] px-4 transition focus-within:border-foreground/30 focus-within:bg-foreground/[0.07]">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Handle, name, email or account id"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Look up a player"
            className="min-w-0 flex-1 bg-transparent py-3 outline-none placeholder:text-muted-foreground/70"
          />
        </label>
        {problem && <p className="text-sm text-destructive">{problem}</p>}
      </header>

      {!short && (
        <Section title="Found">
          <Panel title={results ? `${num(results.length)} accounts` : 'Looking…'}>
            {results && results.length === 0 ? (
              <Empty>Nobody by that handle, name or email.</Empty>
            ) : (
              <List>
                {(results ?? []).map((a) => (
                  <Account key={a.id} account={a} onOpen={onOpen} />
                ))}
              </List>
            )}
          </Panel>
        </Section>
      )}

      <Section
        title="Names to look at"
        note="Accounts whose name, handle or bio the word filter refuses"
      >
        <Panel title={names && names !== 'failed' ? `${num(waiting.length)} not flagged` : 'Names'}>
          {names === null ? (
            <Empty>Loading…</Empty>
          ) : names === 'failed' ? (
            <Empty>The names could not be read.</Empty>
          ) : waiting.length === 0 ? (
            <Empty>Nothing waiting.</Empty>
          ) : (
            <List>
              {waiting.map((a) => (
                <Account key={a.id} account={a} onOpen={onOpen}>
                  <RowButton
                    primary
                    disabled={busy === `flag:${a.id}`}
                    onClick={() =>
                      void run(`flag:${a.id}`, () => act(a.id, 'flag', `Name: ${a.said ?? ''}`))
                    }
                  >
                    Flag
                  </RowButton>
                </Account>
              ))}
            </List>
          )}
        </Panel>
        {dealt.length > 0 && (
          <Panel title={`${num(dealt.length)} already flagged`}>
            <List>
              {dealt.map((a) => (
                <Account key={a.id} account={a} onOpen={onOpen} />
              ))}
            </List>
          </Panel>
        )}
      </Section>

      <Section title="Reports">
        <div className="flex gap-2 px-1">
          {[false, true].map((r) => (
            <button
              key={String(r)}
              type="button"
              aria-pressed={resolved === r}
              onClick={() => {
                sound.play('tap')
                setReports(null)
                setResolved(r)
              }}
              className={cn(
                'min-h-9 rounded-xl px-3 text-sm font-medium transition',
                resolved === r
                  ? 'bg-foreground/[0.1] text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {r ? 'Dealt with' : 'Open'}
            </button>
          ))}
        </div>
        <Panel
          title={
            reports && reports !== 'failed'
              ? `${num(reports.length)} ${resolved ? 'dealt with' : 'open'}`
              : 'Reports'
          }
        >
          {reports === null ? (
            <Empty>Loading…</Empty>
          ) : reports === 'failed' ? (
            <Empty>The reports could not be read.</Empty>
          ) : reports.length === 0 ? (
            <Empty>{resolved ? 'None dealt with yet.' : 'None open.'}</Empty>
          ) : (
            <List>
              {reports.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 [overflow-wrap:anywhere]">
                      <span>
                        <Who id={r.reportedId} handle={r.reported} onOpen={onOpen} /> for{' '}
                        {REASON[r.reason] ?? r.reason}
                        {r.note ? `: ${r.note}` : ''}
                      </span>
                      {r.flagged && <Mark>Flagged</Mark>}
                      {r.openAgainst > 1 && <Mark strong>{num(r.openAgainst)} open</Mark>}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {day(r.at)} · by <Who id={r.reporterId} handle={r.reporter} onOpen={onOpen} />{' '}
                      · {r.room ? `room ${r.room}` : 'from their profile'}
                    </span>
                  </div>
                  <RowButton
                    disabled={busy === `report:${r.id}`}
                    onClick={() =>
                      void run(`report:${r.id}`, () => resolveReport(r.id, !r.resolved))
                    }
                  >
                    {r.resolved ? 'Open again' : 'Close'}
                  </RowButton>
                </li>
              ))}
            </List>
          )}
        </Panel>
      </Section>
    </div>
  )
}

// --- one account ----------------------------------------------------------------

function Reports({
  rows,
  made,
  busy,
  onOpen,
  onToggle,
}: {
  rows: PlayerReport[]
  /** Reports this account made, not ones about it. */
  made: boolean
  busy: string | null
  onOpen: (id: string) => void
  onToggle: (r: PlayerReport) => void
}) {
  if (rows.length === 0) return <Empty>None.</Empty>
  return (
    <List>
      {rows.map((r) => (
        <li
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
            <span className="[overflow-wrap:anywhere]">
              {made ? 'Reported ' : 'By '}
              <Who id={r.otherId} handle={r.other} onOpen={onOpen} /> for{' '}
              {REASON[r.reason] ?? r.reason}
              {r.note ? `: ${r.note}` : ''}
            </span>
            <span className="text-xs text-muted-foreground">
              {day(r.at)} · {r.room ? `room ${r.room}` : 'from a profile'} ·{' '}
              {r.resolved ? 'dealt with' : 'open'}
            </span>
          </div>
          <RowButton disabled={busy === `report:${r.id}`} onClick={() => onToggle(r)}>
            {r.resolved ? 'Open again' : 'Close'}
          </RowButton>
        </li>
      ))}
    </List>
  )
}

function Blocks({ rows, onOpen }: { rows: BlockRow[]; onOpen: (id: string) => void }) {
  if (rows.length === 0) return <Empty>Nobody.</Empty>
  return (
    <List>
      {rows.map((b) => (
        <li key={b.id} className="flex flex-wrap justify-between gap-x-4 py-2 text-sm">
          <Who id={b.id} handle={b.handle} onOpen={onOpen} />
          <span className="text-xs text-muted-foreground">{day(b.at)}</span>
        </li>
      ))}
    </List>
  )
}

/** Give a membership, or end one that was given. A paid one is only described. */
function GiveMembership({
  p,
  busy,
  run,
}: {
  p: Player
  busy: boolean
  run: (key: string, job: () => Promise<string | null>) => Promise<string | null>
}) {
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState<'life' | 'end' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const m = p.membership
  const given = Boolean(m?.live && m.granted)
  const paying = Boolean(m && !m.granted && ['active', 'trialing'].includes(m.status))
  const pending = Boolean(
    m && !m.granted && ['past_due', 'unpaid', 'incomplete', 'paused'].includes(m.status),
  )

  const go = async (key: string, job: () => Promise<string | null>) => {
    const failed = await run(key, job)
    setAsking(null)
    setProblem(failed)
    if (!failed) setNote('')
  }
  const ask = (what: 'life' | 'end') => {
    sound.play('tap')
    setAsking(what)
  }

  const title = paying
    ? 'Paying for a membership'
    : pending
      ? 'Their last payment failed'
      : given
        ? m?.lifetime
          ? 'Given a membership for life'
          : `Given a membership until ${day(m?.until)}`
        : 'Not a member'

  return (
    <Panel title={title}>
      <p className="text-sm text-muted-foreground">
        {paying
          ? 'Nothing to give: they already have everything, and giving one would not stop the charge.'
          : pending
            ? 'The payment is being retried, so a membership cannot be given until that is settled or cancelled.'
            : 'A given membership has everything a paid one has. It ends by itself, nothing is charged, and it is not counted as a member in the numbers. They are not told, so tell them.'}
      </p>
      {!paying && !pending && (
        <>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="What it is for (optional)"
            aria-label="What the membership is for"
            className="min-h-11 rounded-xl border border-foreground/10 bg-foreground/[0.05] px-3 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-foreground/30"
          />
          <div className="flex flex-wrap gap-2">
            {asking ? (
              <>
                <RowButton
                  primary
                  disabled={busy}
                  onClick={() =>
                    void (asking === 'end'
                      ? go('end-grant', () => endGrant(p.id, note))
                      : go('grant', () => grantMembership(p.id, 'life', note)))
                  }
                >
                  {asking === 'end' ? 'Yes, end it now' : 'Yes, for life'}
                </RowButton>
                <RowButton disabled={busy} onClick={() => setAsking(null)}>
                  Cancel
                </RowButton>
              </>
            ) : (
              <>
                {!(given && m?.lifetime) && (
                  <>
                    <RowButton
                      primary={!given}
                      disabled={busy}
                      onClick={() => void go('grant', () => grantMembership(p.id, 'month', note))}
                    >
                      {given ? 'Add a month' : 'Give a month'}
                    </RowButton>
                    <RowButton
                      disabled={busy}
                      onClick={() => void go('grant', () => grantMembership(p.id, 'year', note))}
                    >
                      {given ? 'Add a year' : 'Give a year'}
                    </RowButton>
                    <RowButton disabled={busy} onClick={() => ask('life')}>
                      {given ? 'Make it for life…' : 'Give for life…'}
                    </RowButton>
                  </>
                )}
                {given && (
                  <RowButton disabled={busy} onClick={() => ask('end')}>
                    End it…
                  </RowButton>
                )}
              </>
            )}
          </div>
        </>
      )}
      {problem && <p className="text-sm text-destructive">{problem}</p>}
    </Panel>
  )
}

function PlayerPage({
  id,
  onOpen,
  onBack,
}: {
  id: string
  onOpen: (id: string) => void
  onBack: () => void
}) {
  const [loaded, setLoaded] = useState<{ id: string; value: Player | 'missing' | null } | null>(
    null,
  )
  const [version, setVersion] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [sure, setSure] = useState(false)

  useEffect(() => {
    let live = true
    void loadPlayer(id).then((value) => {
      if (live && version >= 0) setLoaded({ id, value })
    })
    return () => {
      live = false
    }
  }, [id, version])

  /** Do it, then read the account again. What went wrong, or null. */
  const change = async (key: string, job: () => Promise<string | null>) => {
    sound.play('tap')
    setBusy(key)
    const failed = await job()
    setBusy(null)
    if (!failed) setVersion((v) => v + 1)
    return failed
  }
  const run = async (key: string, job: () => Promise<string | null>) => {
    const failed = await change(key, job)
    setSure(false)
    setProblem(failed)
    if (!failed) setNote('')
  }
  const doing = (action: Action) => () => void run(action, () => act(id, action, note))

  const back = (
    <button
      type="button"
      onClick={() => {
        sound.play('tap')
        onBack()
      }}
      className="flex min-h-9 items-center gap-2 self-start rounded-xl px-1 text-sm font-medium text-muted-foreground transition hover:text-foreground"
    >
      <ArrowLeft className="size-4" /> Players
    </button>
  )

  // Another account's page until this one's has arrived.
  const p = loaded?.id === id ? loaded.value : undefined
  if (p === undefined || p === null || p === 'missing') {
    return (
      <div className="flex flex-col gap-4 px-1">
        {back}
        <Empty>
          {p === undefined
            ? 'Loading…'
            : p === 'missing'
              ? 'There is no such account. It may have been deleted.'
              : 'This account could not be read.'}
        </Empty>
      </div>
    )
  }

  const shownName = p.syncedName ?? p.rating?.name ?? p.profile?.name ?? 'No name'
  const toggle = (r: PlayerReport) =>
    void run(`report:${r.id}`, () => resolveReport(r.id, !r.resolved))

  return (
    <div className={cn('flex flex-col gap-10 transition-opacity', busy && 'opacity-60')}>
      <header className="flex flex-col gap-3 px-1">
        {back}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] md:text-4xl">
            {shownName}
          </h1>
          {p.team && <Mark>Team Pip</Mark>}
          {p.membership?.live && <Mark>Member</Mark>}
          {p.flagged && <Mark>Flagged</Mark>}
          {p.suspended && <Mark strong>Suspended</Mark>}
        </div>
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {p.profile ? `@${p.profile.handle} · ` : ''}
          {p.email ?? 'No email'}
          {p.providers.length > 0 ? ` · signs in with ${p.providers.join(', ')}` : ''}
        </p>
        <p className="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{p.id}</p>
      </header>

      <Section title="What to do">
        <Panel title={p.flagged ? 'This account is flagged' : 'This account is not flagged'}>
          <p className="text-sm text-muted-foreground">
            A flagged account is hidden, not banned. It is off the leaderboard, out of search, has
            no profile page, its tables are left off the open tables list, and it sits at any table
            as “Player”. The player can still sign in and play.
          </p>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="A note for the record (optional)"
            aria-label="A note for the record"
            className="min-h-11 rounded-xl border border-foreground/10 bg-foreground/[0.05] px-3 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-foreground/30"
          />
          <div className="flex flex-wrap gap-2">
            {p.flagged ? (
              <RowButton disabled={busy !== null} onClick={doing('unflag')}>
                Unflag
              </RowButton>
            ) : (
              <RowButton primary disabled={busy !== null} onClick={doing('flag')}>
                Flag
              </RowButton>
            )}
            {p.social.openAgainst > 0 && (
              <RowButton disabled={busy !== null} onClick={doing('resolve-reports')}>
                Close {num(p.social.openAgainst)} open{' '}
                {p.social.openAgainst === 1 ? 'report' : 'reports'}
              </RowButton>
            )}
            {p.profile?.bio && (
              <RowButton disabled={busy !== null} onClick={doing('clear-bio')}>
                Clear bio
              </RowButton>
            )}
            {p.profile && (
              <RowButton disabled={busy !== null} onClick={doing('reset-handle')}>
                Reset handle
              </RowButton>
            )}
            {p.suspended ? (
              <RowButton disabled={busy !== null} onClick={doing('restore')}>
                Lift suspension
              </RowButton>
            ) : p.team ? null : sure ? (
              <>
                <RowButton primary disabled={busy !== null} onClick={doing('suspend')}>
                  Yes, suspend
                </RowButton>
                <RowButton disabled={busy !== null} onClick={() => setSure(false)}>
                  Cancel
                </RowButton>
              </>
            ) : (
              <RowButton
                disabled={busy !== null}
                onClick={() => {
                  sound.play('tap')
                  setSure(true)
                }}
              >
                Suspend…
              </RowButton>
            )}
          </div>
          {sure && (
            <p className="text-sm text-muted-foreground">
              Suspending stops this account signing in, on every device, within the hour, and flags
              it. It can be lifted.
            </p>
          )}
          {p.flagged && p.social.openAgainst >= 3 && (
            <p className="text-sm text-muted-foreground">
              Three people reporting a profile in a week flags it again, so close the open reports
              before unflagging.
            </p>
          )}
          {problem && <p className="text-sm text-destructive">{problem}</p>}
        </Panel>
      </Section>

      <Section title="Membership">
        <GiveMembership key={p.id} p={p} busy={busy !== null} run={change} />
      </Section>

      <Section title="The account">
        <Tiles>
          <Tile label="Joined" value={day(p.created)} sub={`Last seen ${day(p.lastSeen)}`} />
          <Tile
            label="Games on the account"
            value={num(p.play.games)}
            sub={`${num(p.play.hands)} hands · ${num(p.play.multiplayer)} multiplayer · last ${day(p.play.last)}`}
          />
          <Tile
            label="Pip Rating"
            value={p.rating ? num(p.rating.rating) : 'n/a'}
            sub={
              p.rating
                ? [
                    `peak ${num(p.rating.peak)}`,
                    `${num(p.rating.decisions)} decisions`,
                    ...(p.rating.flagged ? ['off the leaderboard'] : []),
                    ...(p.rating.hiddenByPlayer ? ['hidden by the player'] : []),
                    ...(p.rating.rejected ? [`${num(p.rating.rejected)} submits refused`] : []),
                  ].join(' · ')
                : 'Not rated'
            }
          />
          <Tile
            label="Membership"
            value={
              !p.membership
                ? 'None'
                : p.membership.lifetime
                  ? 'Lifetime'
                  : p.membership.live
                    ? 'Member'
                    : 'Lapsed'
            }
            sub={
              p.membership
                ? [
                    p.membership.granted
                      ? 'given by Team Pip'
                      : p.membership.source.replace('_', ' '),
                    p.membership.status,
                    ...(p.membership.until && !p.membership.lifetime
                      ? [
                          `${p.membership.cancelling || p.membership.granted ? 'ends' : 'renews'} ${day(p.membership.until)}`,
                        ]
                      : []),
                  ].join(' · ')
                : undefined
            }
          />
          <Tile
            label="Reports about them"
            value={num(p.social.reportsAgainst)}
            sub={`${num(p.social.openAgainst)} open · from ${num(p.social.reporters)} ${p.social.reporters === 1 ? 'person' : 'people'}`}
          />
          <Tile label="Reports they made" value={num(p.social.reportsMade)} />
          <Tile
            label="Blocked by"
            value={num(p.social.blockedBy)}
            sub={`Has blocked ${num(p.social.blocks)}`}
          />
          <Tile label="Friends" value={num(p.social.friends)} />
        </Tiles>
        <Panel title="What they are called">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm @[30rem]:grid-cols-[auto_1fr]">
            <dt className="text-muted-foreground">At tables (synced name)</dt>
            <dd className="[overflow-wrap:anywhere]">{p.syncedName ?? 'Not synced'}</dd>
            <dt className="text-muted-foreground">On the leaderboard</dt>
            <dd className="[overflow-wrap:anywhere]">{p.rating?.name ?? 'Not rated'}</dd>
            <dt className="text-muted-foreground">On their profile</dt>
            <dd className="[overflow-wrap:anywhere]">
              {p.profile ? `${p.profile.name} · @${p.profile.handle}` : 'No profile'}
            </dd>
            <dt className="text-muted-foreground">Bio</dt>
            <dd className="[overflow-wrap:anywhere]">{p.profile?.bio || 'None'}</dd>
          </dl>
        </Panel>
      </Section>

      <Section title="Reports and blocks">
        <Panels>
          <Panel title={`Reports about them (${num(p.social.reportsAgainst)})`}>
            <Reports
              rows={p.reportsAgainst}
              made={false}
              busy={busy}
              onOpen={onOpen}
              onToggle={toggle}
            />
          </Panel>
          <Panel title={`Reports they made (${num(p.social.reportsMade)})`}>
            <Reports rows={p.reportsMade} made busy={busy} onOpen={onOpen} onToggle={toggle} />
          </Panel>
          <Panel title={`Blocked by (${num(p.social.blockedBy)})`}>
            <Blocks rows={p.blockedBy} onOpen={onOpen} />
          </Panel>
          <Panel title={`Has blocked (${num(p.social.blocks)})`}>
            <Blocks rows={p.blocks} onOpen={onOpen} />
          </Panel>
        </Panels>
      </Section>

      <Section title="The record" note="What Team Pip has done about this account">
        <Panel title={`${num(p.log.length)} entries`}>
          {p.log.length === 0 ? (
            <Empty>Nothing yet.</Empty>
          ) : (
            <List>
              {p.log.map((l) => (
                <li key={l.id} className="flex flex-col gap-0.5 py-2.5 text-sm">
                  <span className="[overflow-wrap:anywhere]">
                    {DONE[l.action] ?? l.action}
                    {l.note ? `: ${l.note}` : ''}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {day(l.at)} · {l.by ? `@${l.by}` : 'the server'}
                  </span>
                </li>
              ))}
            </List>
          )}
        </Panel>
      </Section>
    </div>
  )
}

export function PlayersView() {
  const [open, setOpen] = useState<string | null>(null)
  return open ? (
    <PlayerPage id={open} onOpen={setOpen} onBack={() => setOpen(null)} />
  ) : (
    <Queue onOpen={setOpen} />
  )
}
