import test from 'ava'
import { ordinal, shareFileName, shareText } from '@/lib/rating/shareCard'

test('the line that goes with the picture says the number, the band and where to play', (t) => {
  t.is(
    shareText({ name: 'Will', rating: 1403, provisional: false }),
    'My Pip Rating is 1,403 (Solid). playpip.io',
  )
  t.is(
    shareText({ name: 'Will', rating: 2410, provisional: false, place: 3 }),
    'My Pip Rating is 2,410 (Master), 3rd on the leaderboard. playpip.io',
  )
})

test('a provisional rating says so, and never claims a band', (t) => {
  const text = shareText({ name: 'Will', rating: 1403, provisional: true })
  t.is(text, 'My Pip Rating is 1,403 (provisional). playpip.io')
  t.notRegex(text, /Solid/)
})

test('ordinals read the way they are said', (t) => {
  t.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111, 1002].map(ordinal), [
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '12th',
    '13th',
    '21st',
    '22nd',
    '23rd',
    '101st',
    '111th',
    '1,002nd',
  ])
})

test('the picture is saved under a name that says what it is', (t) => {
  t.is(shareFileName({ name: 'Will', rating: 1403, provisional: false }), 'pip-rating-1403.png')
})
