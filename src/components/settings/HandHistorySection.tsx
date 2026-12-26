'use client'

import { useSyncExternalStore } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { SettingsGroup, SettingsRow } from '@/components/settings/group'
import { archiveCount, clearArchive, loadArchive, subscribeArchiveCount } from '@/lib/handArchive'
import { useHandExport } from '@/lib/useHandExport'
import { sound } from '@/lib/sound'

const PILL =
  'flex shrink-0 items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-medium transition hover:bg-foreground/10 active:scale-[0.98] disabled:opacity-50'

/**
 * Every hand kept on this device (lib/handArchive), as one file for a tracker.
 *
 * Here rather than on the review screen because it is not about a session: it
 * is the device's whole history, and Settings is where the rest of "your data,
 * as a file" already lives.
 */
export function HandHistoryGroup() {
  const count = useSyncExternalStore(subscribeArchiveCount, archiveCount, () => null)
  const { run, busy, note, ready } = useHandExport(loadArchive, true)
  const kept =
    count === null
      ? 'Counting the hands kept on this device.'
      : count === 0
        ? 'Hands you play at the reviewed tables are kept on this device from now on.'
        : `${count.toLocaleString()} ${count === 1 ? 'hand' : 'hands'} kept on this device.`
  return (
    <SettingsGroup label="Hand history">
      <SettingsRow
        icon={Download}
        tint="green"
        label="Export every hand"
        hint={note ?? `${kept} One text file in the PokerStars format.`}
        control={
          <button
            type="button"
            disabled={busy || !count}
            onClick={() => {
              sound.play('tap')
              void run()
            }}
            className={PILL}
          >
            {ready ? 'Save file' : busy ? 'Writing…' : 'Export'}
          </button>
        }
      />
      {count ? (
        <SettingsRow
          icon={Trash2}
          label="Clear the kept hands"
          hint="Export first: this cannot be undone."
          control={
            <button
              type="button"
              onClick={() => {
                if (confirm(`Delete all ${count.toLocaleString()} kept hands from this device?`)) {
                  void clearArchive()
                }
              }}
              className={`${PILL} text-suit-red`}
            >
              Clear
            </button>
          }
        />
      ) : null}
    </SettingsGroup>
  )
}
