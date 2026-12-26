import { useState } from 'react'
import type { ExportSession } from './handHistory'
import { type PreparedExport, prepareExport, saveTextFile } from './handHistoryFile'

/**
 * One export button's state: write the file, hand it over, say what happened.
 *
 * What it says afterwards is the count, because a hand that could not be
 * written exactly is left out (lib/handHistory) and the player is owed that.
 *
 * `held` is a file the phone refused to open the share sheet for, because
 * reading the hands took longer than a tap stays good for. The next tap hands
 * over the same file at once, which it cannot refuse.
 */
export function useHandExport(
  load: () => ExportSession[] | Promise<ExportSession[]>,
  all: boolean,
) {
  const [busy, setBusy] = useState(false)
  const [held, setHeld] = useState<PreparedExport | null>(null)
  const [note, setNote] = useState<string | null>(null)

  async function hand(file: PreparedExport) {
    const outcome = await saveTextFile(file.name, file.text)
    if (outcome === 'blocked') {
      setHeld(file)
      setNote('The file is ready. Tap again to save it.')
      return
    }
    setHeld(null)
    if (outcome === 'cancelled') {
      setNote(null)
      return
    }
    const hands = `${file.exported.toLocaleString()} ${file.exported === 1 ? 'hand' : 'hands'}`
    setNote(
      file.skipped > 0
        ? `Saved ${hands}. ${file.skipped.toLocaleString()} could not be written exactly and ${file.skipped === 1 ? 'was' : 'were'} left out.`
        : `Saved ${hands}.`,
    )
  }

  async function run() {
    if (busy) return
    if (held) return hand(held)
    setBusy(true)
    try {
      const file = prepareExport(await load(), all)
      if (file.exported === 0) {
        setNote(
          file.skipped > 0
            ? 'None of these hands could be written out. Hands played from now on can be.'
            : 'No hands to export yet.',
        )
        return
      }
      await hand(file)
    } catch {
      setNote('The hands could not be read.')
    } finally {
      setBusy(false)
    }
  }

  return { run, busy, note, ready: held !== null }
}
