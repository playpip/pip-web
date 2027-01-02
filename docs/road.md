# The roads

The ladder (`/game/ladder`) and Webb's course (`/game/learn`), each as one winding road you walk
(Will, 2027-01-02, after chess.com's puzzle path). Rules in `src/lib/road/`, drawn in
`src/components/road/`, tested by `tests/road.test.ts`.

## What a step is

**The road keeps no score of its own.** Every step is read off a record the profile already had, so
players from before it started with what they had earned.

| Road | Steps | Done when |
|---|---|---|
| The ladder, 55 | Sit down, Win a showdown, Knock someone out, Get to heads-up, Win the table, at each rung and then The Invitational | `venueRecords`: `entered`, `showdown`, `knockout`, `headsUp` (or a best finish of 2nd), `won`. **Winning does all five** |
| After hours, 50 | The same five, at the ten rooms late | As the ladder |
| Webb's, 29 | The tour, every lesson, every drill of `COURSE`, and an exam a level | `profile.lessons` has it; a drill has 10 answers. The tour also counts for anybody with 20 hands behind them |

- **Steps pay nothing** (Will). The daily reward is the one thing that hands out chips.
- **You stand on the first step not done.** A step done past it stays ticked, ahead of you.
- **The Invitational is on the road and is still not a rung** (`LADDER_PLACES`, against `VENUES`): the
  daily reward, a room's stakes and the lobby's strip never see it ([venues.md](./venues.md)).
- **One answer to "what next"** (`lib/road/next`), on Home's card and under both table roads: the
  step, how it is done, what winning opens, and a button to a table you can really sit at.
- **After hours shows its three keys** wherever it is shut, in the order to do them: win The Main
  Event, the membership, Webb's Tournaments exam. The next one has the button.
- **Out of chips, the road points at the Kitchen Table**: its model, what it pays, and a free seat.
  Short of only the next room, it points at the dearest one behind you (`rebuildAt`).
- **A room opens once the one before it is won**, which is the ladder's rule and not the road's
  (`rungBefore`, [training.md](./training.md)). The steps inside a room can be done in any order.
- **Three marks a rung** (`marksFor`) never hold anybody up: win it, win it 3 times, win it with 90%
  accuracy (`bestAccuracy`, [review.md](./review.md#accuracy)).
- New on the profile at `PERSIST_VERSION` 45: `lessons`, and four optional fields on a venue's
  record. `recordVenueFeats` runs after each hand on the ladder, and only ever adds.

## Moving along it

Come back with steps done and your piece walks there (`useWalk`): a deep knock a step (sound `step`),
a small burst, and a fuller one (`arrive`) on the last step of a place. At most six at a time. Where
you last saw yourself is the device's own, `pip.road.ladder` and `pip.road.learn`; the first visit
walks nothing.

- Haptics follow the sound, for players who have them on. The store app is sent the nearest cue it
  already knows (`APP_BUZZ` in `lib/haptics`), so it needed no update.
- Reduced motion: no walk, no burst, no buzz. The sound stays.
- The end of a run says how many steps it took you (`RunRecap`).

## Looking ahead

The whole road scrolls, with the place you are looking at named at the top and *Back to you* once you
are away from it. Tapping a place or a step opens a sheet; the way to a table is always the table's
own page.

**The list is a tap away** (`road/view`, kept in `pip.road.view`): the grid of rooms, or Webb's shelf
with everything there is to read. It is also what shows where the bars leave a road no height: a phone
on its side.

**Every text size has the road**, 200% on a phone included. A bend grows with the text (`lookFor`), so
a label of two or three lines stays clear of the next chip and of the face on it, and the bars drop
what is said elsewhere. Checked at 100, 125, 150 and 200% from 320px to 1360px wide: no label over a
chip, no name over a label, nothing off the side.

## Friends

Your friends' faces stand beside the step they have got to, on both roads (Will, 2027-01-02). Three
at a step, then a number; a tap opens the profile.

- Friends only, accepted both ways, and only those who show **Your progress** in Your
  profile. **On by default**, except for anybody who keeps out of search.
- What is shared is a few counts, `card.road`: steps on each road, exams passed, the month (`lib/social/card`), sent when you open a road and it has
  moved. `my_friends()` returns it (`20270102190000_friends_on_the_road.sql`). A friend appears once
  their own app has sent it.

## The pictures

`pnpm art:road` draws every model from `scripts/art/road.ts` into `public/road/`, and their sizes into
`components/road/art.ts`. To add a place, add a model there and name it in `lib/road/steps`.

## Not built

- Anything past After hours.
