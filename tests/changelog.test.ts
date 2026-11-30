import test from 'ava'
import { BLOG_POSTS } from '@/config/blog'
import { CHANGELOG } from '@/config/changelog'

const EM_DASH = String.fromCharCode(0x2014)
const VERSION = /^\d+\.\d+\.\d+$/

function parts(version: string): number[] {
  return version.split('.').map(Number)
}

function compare(a: string, b: string): number {
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]
  return 0
}

test('every week starts on a Monday, once, newest first', (t) => {
  const weeks = CHANGELOG.map((w) => w.week)
  t.is(new Set(weeks).size, weeks.length)
  t.deepEqual(weeks, [...weeks].sort().reverse())
  for (const week of weeks) {
    t.regex(week, /^\d{4}-\d{2}-\d{2}$/)
    t.is(new Date(`${week}T00:00:00Z`).getUTCDay(), 1, `${week} is not a Monday`)
  }
})

test('versions run forward and never overlap between weeks', (t) => {
  const oldestFirst = [...CHANGELOG].reverse()
  for (const [i, week] of oldestFirst.entries()) {
    t.regex(week.from, VERSION)
    t.regex(week.to, VERSION)
    t.true(compare(week.from, week.to) <= 0, `${week.week}: ${week.from} is after ${week.to}`)
    const previous = oldestFirst[i - 1]
    if (previous)
      t.true(compare(previous.to, week.from) < 0, `${week.week} overlaps ${previous.week}`)
  }
})

test('every week says something, in the house style', (t) => {
  for (const week of CHANGELOG) {
    t.true(week.title.length > 0)
    t.true(week.items.length > 0, `${week.week} has no items`)
    for (const line of [week.title, ...week.items]) {
      t.true(line.length > 0)
      t.false(line.includes(EM_DASH), `em-dash in ${week.week}: ${line}`)
      t.false(line.includes('$'), `a dollar sign in ${week.week}: ${line}`)
    }
  }
})

test('no blog post takes the changelog’s address', (t) => {
  t.false(BLOG_POSTS.some((post) => post.slug === 'changelog'))
})
