# Play in person

Real cards, real people, and a phone in the middle of the table. It says whose turn it is,
what the bets are, what is in the pot and what to do next. `/game/in-person` sets a game up;
`/game/in-person/table` is the phone in the middle.

Everybody can use it, with no account and no profile. It is one device for the whole table:
nobody else needs Pip, and nobody types their cards in.

## How it is built

| Piece | Where |
|---|---|
| The rules of the evening: what happens next, who won, blinds, buying back in | `src/lib/inPerson/game.ts` (pure, `tests/inPerson.test.ts`) |
| The live game, undo, and the last set-up | `src/store/inPerson.ts` |
| Set-up, the table, the middle panel, the menu | `src/components/inPerson/` |

**The betting is the poker engine's.** Turn order, minimum raises, side pots and odd chips all
come from `lib/poker/engine.ts`. The one thing it normally knows and this cannot is the cards,
so the people do two jobs: turn the board over when told, and say who won. The engine still
deals itself a deck, because a hand needs one to run. Nothing reads those cards, and what the
engine paid out on them is taken back at once (`withoutPayouts`). A test plays 150 games of
random answers and counts the chips after every hand.

Two things are stricter than the engine, in `liveLegal`: a short all-in does not let somebody
who has already acted raise again, and nobody is offered a raise when everyone else is all in.

## Decisions

- **One instruction at a time, as big as it goes.** It is read from across a table by people
  holding cards.
- **Names go round the screen as people go round the table**, clockwise from the bottom edge
  (`around`). The middle turns to face whoever it is talking to
  (`EDGE_ANGLE`). The card itself holds still and only what is on it twists round, in a fifth
  of a second: turning the whole card swung its ends off the screen. Side on, it is laid out
  tall instead of wide. It can be switched off in the menu.
  **On a computer it never turns** (Will, 2027-01-01), and the menu does not offer it: a laptop
  stands up, so everybody reads it the same way round. That goes by the main pointer
  (`useIsComputer`), not the width, because a tablet can lie flat.
- **The table is always landscape** (Will, 2026-12-31). The installed app and the store app are
  pinned upright and an iPhone gives a web page no orientation lock, so on an upright screen the
  whole table is drawn a quarter turn round (`STAGE` in `InPersonTable`), and its dialogs open
  inside it (`DialogStage`). So `sm:`/`md:` are wrong in there: they measure the screen. The
  set-up stays upright, because it is a form.
- **The set-up is a different screen on a desktop** (Will, 2027-01-01). It lines up at the left
  like every `PageShell` screen. From `lg`, the table being made stands beside the questions
  (`TablePreview`, seated by the same `around` as the game) with Play under it, Enter goes down
  the names and adds the next one, and a QR code opens the page on a phone, because a phone in
  the middle is still the better way to play. The code carries no names: it is only the link.
  A phone keeps the one column with Play at the end.
- **It follows the text size setting**, up to 150% at the table like every felt, and 200% on the
  set-up.
- **The board's face-down cards wear the player's own card back.** Once out they are a plain
  face: the phone never knows which card it is.
- **Fold is not offered when checking is free.** It is never the right move and it is one fewer
  button.
- **Undo goes back 40 taps**, across hands. People mis-tap, and an argument about chips is worse
  than a wrong button. Ending the game is the one thing with no undo, so it takes two taps.
- **Blinds rise between hands, one level at a time**, however long the phone was away.
- **Pip keeps the chips**, so a deck of cards is all anybody needs. Real chips work beside it.
- **The screen stays on** (`lib/useWakeLock`), where the browser allows it.
- **It never touches the Roll, the rating or stats.** The game is kept under its own
  `localStorage` key, `pip.inPerson`, not on the profile: it holds other people's names and must
  not follow an account to another device. An older save is dropped rather than migrated.
- **Play money, as everywhere.** "Buy back in" is chips. Nothing here records or suggests stakes.

## Free, and what might not be

Everything above is free. A thing that shipped free stays free
([membership.md](./membership.md)), so anything paid here has to be something added.

`in-person-started` and `in-person-ten-hands` count whether people start games and whether they
keep going. Not built, and not decided:

- The other games (Omaha, Short Deck, Hi-Lo), which are the membership's everywhere else.
- Regular groups: saved line-ups, results over a season, who is up on whom.
- Everybody's own phone as a second screen, so the middle one is only the table.
