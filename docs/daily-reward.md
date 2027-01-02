# The daily reward

> **Status: built (2026-10-25).** Rules in `src/lib/dailyReward.ts` (tested by
> `tests/dailyReward.test.ts`); the card and the claim in `src/components/menu/DailyReward.tsx`;
> the record is `profile.dailyReward` (`PERSIST_VERSION` 28), merged by `mergeRewards`.

Come back each day, claim chips, and the chips grow with the streak (Will, 2026-10-25). It is
a retention feature, and the one place Pip hands out chips for turning up.

## The rules

- **One flame.** Claiming counts the day for the streak (`lib/streak`), the same as playing a
  hand. The streak is days you showed up.
- **Counted in buy-ins at the last table you beat** (`yourTable`): the rung below the lowest one
  you have not won, the Garage until you have won it, the Main Event once you have won them all.
  Day 1 is always a seat there.
  - Changed on 2027-01-02 (Will). It was the lowest rung not yet won ("at least enough to get to
    a table relative to your level", 2026-10-25), which paid for a free go at the next rung every
    day. A rough simulation at the win rates players were getting, three games a day, cleared
    the ladder in a median of 21 days on the old rule and 43 on this one.
- **A seven-day ladder:** 1 / 1.25 / 1.5 / 1.75 / 2 / 2.5 / 3 buy-ins. A brand-new player gets
  100 on day 1 and 300 on day 7; someone climbing toward the Main Event gets 300,000 on day 1.
- **Past the first week the top rate holds** (Will, 2026-10-25): every day after day 7 pays three
  buy-ins, so a long streak is always worth more than starting one.
- **Miss a day and it goes back to day 1.** Earned items stay yours.
- **Members get double the chips**, every day. Streak items are the same for everybody.
- **What the streak hands over** (`MILESTONES`), never sold, held in `owned` once earned.
  Extended on 2026-12-06 (Will: "more and varying streak rewards"):

  | Day | What |
  |---|---|
  | 3, 5, 10, 25, 50, 180 | **Bonus day**: 1, 1.5, 3, 5, 10, 20 extra buy-ins on top (`BONUS_DAYS`) |
  | 7 | **Pick one of three**: Ember ring, The Campfire background, The Lighthouse background |
  | 12 | **Taster:** the Gilt ring, for 3 days |
  | 14 | Kindling card back |
  | 18 | The Harbour background |
  | 21 | **The Regulars' Table** (`REGULARS_TABLE`), and **Maud**, a regular who only sits there |
  | 28, 56 | The pick again: what is left of day 7's three |
  | 30 | Hearth dealer button |
  | 35 | **Taster:** the Lock-In card back, for 3 days |
  | 40 | The Night Train background |
  | 45 | Ember flair |
  | 60 | Embers table finish |
  | 70 | **Taster:** the Smoke table finish, for 5 days |
  | 75 | The Observatory background |
  | 90 | Northern Lights background |
  | 100 | The Hundred (souvenir) |
  | 120 | The Bridge background |
  | 150 | Crackle sound pack |
  | 200 | Phoenix card back |
  | 220 | Comet flair |
  | 250 | The Balloons background |
  | 300 | The Picture House background |
  | 365 | The Year (souvenir) |

  Items carry `streakDay` in their config and live on the shop's Streak tab. The table carries
  `streakUnlock`; `refuseSitDown` answers `streak-locked` without it (after the money check), and
  its lobby card (`RegularsCard`) appears only once earned. Its painting is
  `public/venues/regulars.jpg`.
- **Pick days** (`PICK_DAYS`, `pickChoices`). Day 7 offers three things and the claim waits for
  a choice. The two not chosen come round on day 28 and day 56, so the choice is the order and
  nothing is lost. The last one left is simply that day's unlock. `claimDailyReward` takes the
  chosen id; with none it takes the first on offer.
- **Tasters** (`TASTERS`, `lib/loans.ts`) lend something that comes with the membership for a
  few days. The claim records the loan in `profile.loans` (item id and the last day it is yours,
  `PERSIST_VERSION` 35) and never puts it in `owned`. While the loan runs the item counts as
  owned in the shop and Style, where its tile reads "3 days left". When it ends, `endLoans`
  (run on open by `AppBoot`) puts the loan away and takes the item off if it is still on, unless
  the player has since bought it or become a member. Two devices keep the later end
  (`mergeLoans`).
- **Bonus days** pay their extra on the same claim. Members double it with the rest.
- **Backgrounds** are paintings to put behind a profile (`config/backdrops.ts`, drawn by
  `scripts/art/scenes/backdrops.ts`). An earned one is `backdrop-<id>` in `owned`; the profile's
  Background picker shows the rest with their day and lets them be looked at, not saved.
- **A gift, not winnings:** the Roll goes up and the peak does not.

## Where it shows

- **A card under the streak flame**, waiting to be tapped. Never a pop-up. Once claimed, it goes,
  and the flame stays.
- **The claim dialog**: the week's ladder, then **Coming up**, the next three days that hand
  something over (`comingUp`: an item, a pick, or a bonus), the claim, a burst of chips, and the
  item turned over if one is due. On a pick day the three choices take Coming up's place and the
  button reads "Pick one to claim" until one is chosen.
- **The streak sheet** (2026-11-04, Will: "I just want to see what i've had and what's coming up
  so I can see rewards i'm gonna get as well as my current streak"). The flame under the Roll
  (`StreakBadge`) is always on Home, claimed or not, and opens a bottom sheet
  (`components/menu/StreakSheet.tsx`, on `ui/sheet`). It holds three things only:
  - **the streak**, big: the flame and "N days" (or "No streak yet"). Once it scrolls away the
    title row shows it instead, like an iOS large title;
  - **what you've had**: every day of this streak, oldest first, with its date and chips, and each
    unlock ticked if it is in `owned`. Plain days from day 7 on pay the same, so a run of them
    between unlocks is one row ("Days 8 to 13, 300 chips a day");
  - **today**, marked, "Claimed" or "Not claimed yet", then **what's coming**: the next five days
    each, then every unlock still ahead with its day and "in N days".

  One timeline: a solid rail through the days had, dashed through the days to come. It opens
  scrolled so today is in sight. Members see doubled chips; there is no other members line. One
  footnote: "Miss a day and it starts again." Claiming stays on the Home card.

  **What it knows about the past.** No history of claims is stored, only `streak` (its length
  and last day) and `dailyReward.lastClaim`. So a past day's chips are worked out from the rules
  at today's table and today's membership; a day kept by playing a hand rather than claiming
  shows what that day would have paid. Unlocks are ticked from `owned`, so those are exact.
  Opening it sends `streak-sheet-opened` once per tab (`trackOnce`). The chip and the item art
  it shares with the card live in `components/menu/RewardArt.tsx`.
- **The streak reminder email** (docs/email.md) says what today's claim pays, what a member gets,
  and what item is next. The day after a streak ends, it offers day 1.

## The 12 Days of Chip-mas

> **Status: built (2026-12-18), runs 25 December 2026 to 5 January 2027 (UTC), then switches
> itself off.** Rules in `src/lib/chipmas.ts` (tested by `tests/chipmas.test.ts`); the record
> is `profile.chipmas` (`PERSIST_VERSION` 37), merged by `mergeChipmas`. Announced at
> `/blog/the-12-days-of-chip-mas`.

A Christmas layer on the daily reward (Will, 2026-12-15, built as "a loose version" on
2026-12-18). It is not a second reward: there is no Chip-mas claim, no second card and no
second lock.

- **Claiming the daily reward on a day in the window is a Chip-mas day.** `withChipmas` folds
  the day's extra into the `Reward` (`chips` and `baseChips` go up, `chipmas` says by how
  much), so the card, the dialog and the store all pay the same number.
- **Twelve rewards, in order, counted by claims and not by date** (`ChipmasRecord.claims`).
  A missed day pushes the player back: miss the second day and the third pays reward 2. The
  window still closes on its date, so each missed day costs a reward off the top end, and only
  twelve claims in twelve days reaches reward 12 (Will, 2026-12-15).
- **The extra is in buy-ins at the same table as the reward** (`CHIPMAS_EXTRA`): 0.5, 0.5, 0.75, 0.75, 1, 1,
  1.25, 1.5, 1.75, 2, 2.5, 3. Sixteen and a half buy-ins over the twelve days, on top of the
  ladder. Members double it with the rest. The ticket's first sketch was a flat 20 and 30
  chips, which would have meant nothing beside a day 1 that already pays a buy-in.
- **Three rewards hand over something to keep** (`CHIPMAS_GIFTS`): reward 6 the Candy Cane
  ring, reward 11 the Tree flair, reward 12 the Santa flair. Kept for good, in `owned`.
- **A gift is a new kind of cosmetic** (`gift` on `Cosmetic` and `ShopItem`): priced at zero,
  unlocked only by `owned`, never on a shop shelf, and left out of the Style picker for anybody
  who was not given it (`listed` in `config/shop.ts`). Nobody is shown a locked tile for a thing
  that can no longer be had.
- **Today's reward is the same number before and after the claim**: the record keeps the day of
  the last claim (`last`), which also stops a day being counted twice.
- **Where it shows.** The Home card's second line reads "Chip-mas day 4 of 12" with the extra
  or the gift. The claim dialog has a row of twelve: claimed, today, the gift days marked, and
  any reward a missed day has put out of reach faded (`chipmasReach`). The week's tiles from
  today on include the extra. During Chip-mas "Coming up" shows one row, not three, to make
  room. Still a card and never a pop-up.
- **What was left out on purpose:** a Santa profile picture (avatars are generated, there is
  no picture slot), a separate reward track screen, and a prompt on the way in.

**Known gaps.** The streak sheet and the streak reminder email work their chips out from
`rewardFor` alone, so during the twelve days they understate a day by its Chip-mas extra.

**Next year** is a change to the dates and `year` in `CHIPMAS`. The record is kept per year,
so everybody starts from nothing.

## Honest limits

Chips live on the device, so a player who edits their profile can claim twice. That is the same
trade the rest of the economy makes (docs/sync.md). A second device cannot claim the same day:
`mergeRewards` keeps the later claim.
