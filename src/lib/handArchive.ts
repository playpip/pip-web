/**
 * Every exportable hand played on this device, kept so a hand history can cover
 * more than the one session the review holds.
 *
 * **IndexedDB, not `localStorage`.** `localStorage` is five megabytes for the
 * whole app and is read and rewritten whole; this is on disk, written one small
 * row at a time, and nothing is read until an export asks. A hand is stored cut
 * down (`slimHand`) to about a kilobyte, so ten thousand of them cost a phone
 * around ten megabytes of storage and none of its memory.
 *
 * **Not in the backup and not synced.** Both are sized for a profile. The
 * exported file is the copy to keep.
 *
 * Everything here fails quietly: a browser with no IndexedDB, or one that has
 * run out of room, plays on without an archive.
 */

import { type ExportSession, type ExportableHand, slimHand } from './handHistory'

const DB_NAME = 'pip-hands'
const STORE = 'hands'

/** One stored hand: the sit-down it belongs to, its place in it, and the hand. */
export interface ArchiveRow {
  /** When the sit-down began (ms): with `v`, which session this is. */
  s: number
  v: string
  n: string
  c: boolean
  /** 1-based place in the sit-down. */
  o: number
  h: ExportableHand
}

/** Rows, in the order they were written, as the sessions they were played in. */
export function sessionsFromRows(rows: readonly ArchiveRow[]): ExportSession[] {
  const sessions: ExportSession[] = []
  let current: ExportSession | undefined
  for (const row of rows) {
    if (!current || current.startedAt !== row.s || current.venueId !== row.v) {
      current = {
        venueId: row.v,
        venueName: row.n,
        cash: row.c,
        startedAt: row.s,
        dropped: 0,
        hands: [],
      }
      sessions.push(current)
    }
    current.hands.push({ record: row.h, order: row.o })
  }
  return sessions
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { autoIncrement: true })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

// --- the count, as something a component can read ----------------------------

let count: number | null = null
let counting = false
const listeners = new Set<() => void>()

function setCount(next: number | null) {
  count = next
  for (const listener of listeners) listener()
}

function refreshCount() {
  if (counting || typeof indexedDB === 'undefined') return
  counting = true
  run('readonly', (store) => store.count())
    .then(setCount, () => setCount(0))
    .finally(() => {
      counting = false
    })
}

/** For `useSyncExternalStore`: the first subscriber starts the count. */
export function subscribeArchiveCount(listener: () => void): () => void {
  listeners.add(listener)
  if (count === null) refreshCount()
  return () => listeners.delete(listener)
}

/** Hands kept, or null until they have been counted. */
export const archiveCount = (): number | null => count

// --- writing and reading -------------------------------------------------------

/** Keep a finished hand. `order` is its 1-based place in the sit-down. */
export function archiveHand(
  session: Pick<ExportSession, 'venueId' | 'venueName' | 'cash' | 'startedAt'>,
  order: number,
  record: ExportableHand,
) {
  if (typeof indexedDB === 'undefined') return
  const row: ArchiveRow = {
    s: session.startedAt,
    v: session.venueId,
    n: session.venueName,
    c: session.cash,
    o: order,
    h: slimHand(record),
  }
  run('readwrite', (store) => store.add(row)).then(
    () => {
      if (count !== null) setCount(count + 1)
    },
    () => {
      /* no room, or no database: the hand is simply not kept */
    },
  )
}

/** Every hand kept, as sessions, oldest first. */
export async function loadArchive(): Promise<ExportSession[]> {
  if (typeof indexedDB === 'undefined') return []
  const rows = await run<ArchiveRow[]>('readonly', (store) => store.getAll())
  return sessionsFromRows(rows)
}

export async function clearArchive(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  await run('readwrite', (store) => store.clear())
  setCount(0)
}
