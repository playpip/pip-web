import { readFileSync } from 'node:fs'
import test from 'ava'
import { LEARN_GUIDES } from '@/config/learn'

// The short guides inside the app. The point of one is that it is short, and
// the way that is lost is a sentence at a time, so the length is held here.
// Read as source: rendering them would mean a DOM, and the words are the claim.

const source = readFileSync(new URL('../src/components/learn/briefs.tsx', import.meta.url), 'utf-8')

/** One brief's source, by slug. */
function briefOf(slug: string): string {
  const at = source.indexOf(`slug="${slug}"`)
  if (at === -1) return ''
  const end = source.indexOf('</Brief>', at)
  return source.slice(at, end)
}

test('every guide has a brief, and a full version to link to', (t) => {
  const full = readFileSync(
    new URL('../src/app/game/learn/[slug]/full/page.tsx', import.meta.url),
    'utf-8',
  )
  for (const { slug } of LEARN_GUIDES) {
    t.true(briefOf(slug).length > 0, `${slug} has no brief, so the app has no page for it`)
    t.regex(full, new RegExp(`learn/${slug}/page'`), `${slug}/full is a 404`)
  }
})

test('a brief is brief', (t) => {
  for (const { slug } of LEARN_GUIDES) {
    const words = [...briefOf(slug).matchAll(/(?:answer=|title: |body: )\{?(["'`])([\s\S]*?)\1/g)]
      .map((m) => m[2])
      .join(' ')
      .split(/\s+/).length
    t.true(words >= 50, `${slug}: read only ${words} words, so this test has stopped seeing them`)
    t.true(words <= 170, `${slug}: ${words} words. The long version is the guide`)
  }
})
