# Getting better, and things to do

Six things built together on 2027-01-02 (Will: "as a subscription business we need to keep people
getting better at poker and giving them things to do"). Of 261 players with a hundred hands behind
them, 183 had never answered a drill, so these bring the practice to the game rather than wait for
people to go looking. Tested by `tests/training.test.ts`.

| | What | Where | Who |
|---|---|---|---|
| **Locks** | A rung opens once the one before it is won | `rungBefore` in `lib/sitDown` | Everybody |
| **Fix it now** | The run's dearest mistake, asked again with other cards | `lib/fix`, `/game/fix` | Free once a day, then members |
| **Exams** | Ten spots at the end of each level, eight to pass | `lib/exams`, `/game/exam/<level>` | Level 1 free, the rest members |
| **Webb's week** | One thing from your own games, three jobs, a result | `lib/plan`, `/game/week` | Members |
| **After hours** | The ladder's ten rooms again, harder | `LATE_TABLES`, `/game/late` | Members, once earned |
| **The month's skill** | One decision for everybody to get right, with friends | `lib/month`, `/game/month` | Everybody |

## Locks

`refuseSitDown` answers `rung-locked`, before the money, because chips would not open it. **Nobody lost
a room**: a rung is also open to anybody who has sat at it, or at any above it. Only `VENUES` is
locked: the Rail, side tables, bots, challenges, the Daily and rooms are as they were.

## Fix it now

On the end card when the last run had a mistake that can be asked again (`lib/mistakes/spot`): your own
hand, cut at your move, then the same decision twice more with other cards, regraded. The free one
is spent on the first answer, not on opening it (`profile.fixedOn`). The card never mentions the
membership; the page it opens does (`tests/membershipSurfaces.test.ts`).

## Exams

The drills' own spots on their own felts (`drills/ExamScreen`), so they also move those drills'
ratings. Sit one as often as you like; a pass is never lost. Passing gives a chip
(`exam-<level>`), a step on Webb's road, and a count on your profile. Tournaments (level 4) is the
key to After hours.

## Webb's week

- **What it is about** is the report's worst finding that was not last week's (`HELP` maps each to a
  lesson and a drill; a test fails if the report can find something it has no help for). Under 120
  hands it is the next lesson of the course.
- **Three jobs**: the lesson, 20 spots on the drill, 3 tournaments. Counted from counters the profile
  already keeps.
- **The result is counted**: how often since Monday against before, with the focus's 20-sample floor
  (`lib/report/focus`). Too little play says so.
- No streak, nothing held against anybody. Weeks are Monday to Sunday, UTC.
- Without the membership the page shows the player's own finding and the jobs locked.

## After hours

Opens with the Main Event won and the Tournaments exam passed; each room then asks for the one
before. Regulars come from three rungs up, blinds rise every 4 or 5 hands, and the last four rooms
seat eight. Same buy-ins, a buy-in a chair. **Not rungs**: nothing that reads `VENUES` sees them. The
day's free member game can be spent on one. Difficulty is set from the ladder's own profiles and has
not been measured against players.

## The month's skill

Seven, going round from January 2027. Every right decision of that kind at a Hold'em table counts, and
every right answer on its drills. A hundred is the goal, and a chip the first time. Friends are
counted beside you if they show **Your progress** (docs/road.md).

## Saved

`PERSIST_VERSION` 46: `exams`, `fixedOn`, `plan`, `month`, each with a merge rule in `lib/sync/merge`.
