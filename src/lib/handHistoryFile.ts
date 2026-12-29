/**
 * The browser half of the hand-history export: hand the text to the player as
 * a file. Kept apart from `handHistory.ts` so that one stays pure and testable.
 */

import {
  type ExportSession,
  type HandHistoryExport,
  exportSessions,
  handHistoryFileName,
} from './handHistory'

export type SaveOutcome = 'saved' | 'cancelled' | 'blocked'

/**
 * Give the player a text file.
 *
 * **On a phone, through the share sheet.** A web app on an iPhone home screen
 * has no downloads: a link with `download` on it opens the text in a viewer
 * with no way to keep it, or does nothing. The share sheet has "Save to Files"
 * and every app that takes a file. Elsewhere a download is what people expect,
 * and a share sheet on a desktop is the odd one.
 *
 * `blocked` means the browser refused the sheet because too long had passed
 * since the tap (the hands were being read). The caller offers the file again
 * on a fresh tap, which cannot be refused.
 */
export async function saveTextFile(name: string, text: string): Promise<SaveOutcome> {
  const file = new File([text], name, { type: 'text/plain' })
  const touch = window.matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'saved'
    } catch (error) {
      const reason = error instanceof DOMException ? error.name : ''
      if (reason === 'AbortError') return 'cancelled'
      if (reason === 'NotAllowedError') return 'blocked'
      // Anything else: this sheet cannot take the file, so try a download.
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
  return 'saved'
}

export interface PreparedExport extends HandHistoryExport {
  name: string
}

/** The file for one session, or for everything kept: written, not yet saved. */
export function prepareExport(sessions: readonly ExportSession[], all: boolean): PreparedExport {
  const first = sessions[0]
  const name =
    all || !first
      ? `pip-hands-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.txt`
      : handHistoryFileName(first)
  return { ...exportSessions(sessions), name }
}
