import { readFileSync } from 'node:fs'
import test from 'ava'
import { MEMBERSHIP_FEATURES, MEMBERSHIP_PILLARS, MEMBERSHIP_SHOWCASE } from '@/config/membership'
import { comparisonRows } from '@/lib/membership/compare'
import { membershipSamples } from '@/lib/membership/pageSamples'

// The pictures on `/membership`. Each is worked out by the code that does the
// job in the app, so this holds the story each one is there to tell: if the
// grader or a generator changes its mind, the build fails rather than the page
// showing something nobody checked.

const samples = membershipSamples()

test('the hero shows a mistake, and folding was the better move', (t) => {
  t.true(['mistake', 'blunder'].includes(samples.mistake.verdict))
  t.is(samples.mistake.better, 'Fold')
  t.regex(samples.mistake.line, /Folding was better/)
})

test('the review card shows a move that was rated well', (t) => {
  t.is(samples.bluff.verdict, 'brilliant')
})

test('the report leads with the river, and has every street', (t) => {
  t.is(samples.report.streets[0].street, 'river')
  t.is(samples.report.streets.length, 4)
})

test('the drill and the lesson each ask something', (t) => {
  t.deepEqual(samples.drill.choices, ['Call', 'Fold'])
  t.true(samples.drill.toCall > 0 && samples.drill.pot > samples.drill.toCall)
  t.true(samples.lesson.ask.endsWith('?'))
  t.is(samples.lesson.hole.length, 2)
})

test('everything drawn on the page is a real feature with a line to go under it', (t) => {
  const ids = MEMBERSHIP_FEATURES.map((f) => f.id)
  for (const id of [...MEMBERSHIP_SHOWCASE, ...MEMBERSHIP_PILLARS.flatMap((p) => p.ids)])
    t.true(ids.includes(id), id)
  for (const { id, line } of MEMBERSHIP_FEATURES) {
    t.truthy(line, `${id} has no line`)
    t.true(line.length <= 70, `${id}'s line is a paragraph`)
  }
})

test('every feature a lock can open on has a picture there', (t) => {
  const code = readFileSync(
    new URL('../src/components/membership/TappedFor.tsx', import.meta.url),
    'utf-8',
  )
  const pictures = code.slice(code.indexOf('min-h-48'), code.indexOf('{children}'))
  for (const { id, shipped } of MEMBERSHIP_FEATURES)
    if (shipped) t.true(pictures.includes(`feature.id === '${id}' &&`), `${id} has no picture`)
})

test('the comparison opens on a few rows, not all of them', (t) => {
  const lead = comparisonRows().filter((row) => row.lead)
  t.true(lead.length >= 4 && lead.length <= 6)
})

test('only the page works the pictures out, so the graders stay out of its script', (t) => {
  for (const file of ['MembershipScreen', 'Pictures', 'Showcase']) {
    const code = readFileSync(
      new URL(`../src/components/membership/${file}.tsx`, import.meta.url),
      'utf-8',
    )
    t.notRegex(code, /import \{[^}]*\} from '@\/lib\/membership\/pageSamples'/, file)
  }
})
