# The roads

The ladder (`/game/ladder`) and Webb's course (`/game/learn`), each as one winding road you walk
(Will, 2027-01-02, after chess.com's puzzle path). Rules in `src/lib/road/`, drawn in
`src/components/road/`, tested by `tests/road.test.ts`.

## What a step is

**The road keeps no score of its own.** Every step is read off a record the profile already had, so
players from before it started with what they had earned.

| Road | Steps | Done when |
|---|---|---|
| The ladder, 50 | Sit down, Win a showdown, Knock someone out, Get to heads-up, Win the table, at each rung | `venueRecords`: `entered`, `showdown`, `knockout`, `headsUp` (or a best finish of 2nd), `won`. **Winning does all five** |
| Webb's, 24 | The tour, every lesson, every drill of `COURSE` | `profile.lessons` has it; a drill has 10 answers. The tour also counts for anybody with 20 hands behind them |

- **Steps pay nothing** (Will). The daily reward is the one thing that hands out chips.
- **You stand on the first step not done.** A step done past it stays ticked, ahead of you.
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
with everything there is to read. It is also what shows where a road would not fit: 150% text and up
on a phone, or a phone on its side.

## The pictures

`pnpm art:road` draws every model from `scripts/art/road.ts` into `public/road/`, and their sizes into
`components/road/art.ts`. To add a place, add a model there and name it in `lib/road/steps`.

## Not built

- **Friends on the road.** It needs a place to share how far you have got, and a profile switch.
- **After hours**: the same ten rooms again, harder, once the Main Event is won.
