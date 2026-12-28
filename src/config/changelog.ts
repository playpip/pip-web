// The changelog: what changed in Pip, a week at a time, at /blog/changelog.
//
// One entry per week that put something live, written for players rather
// than taken from commit subjects. A change belongs to the week its release
// went out, not the week it was written. `from` and `to` are the first and
// last version released that week, read from the git tags.
//
// A week is added once it has ended, so the newest entry is always a whole
// week. Everything here is past tense on purpose: an entry describes the week
// it is dated, and later weeks say what changed after it.

export interface ChangelogWeek {
  /** The Monday the week starts on, ISO. Also the entry's anchor. */
  week: string
  /** First version released that week, e.g. '1.52.10'. */
  from: string
  /** Last version released that week. */
  to: string
  /** The week in one line. */
  title: string
  items: string[]
}

/** Newest first, the order the page renders. */
export const CHANGELOG: ChangelogWeek[] = [
  {
    week: '2026-12-21',
    from: '1.75.1',
    to: '1.78.8',
    title: 'Play bots, a review of every game, and the rating on a new scale',
    items: [
      'Play bots: forty opponents from beginner to advanced, each showing the Pip Rating it was measured at. Play one, or fill a table with up to seven, for chips or for nothing. Six are free and the membership opens the rest. It sits on Home beside Next up.',
      'Every game end, and every time you stand up, shows how many good moves, mistakes and blunders you made, with a button to review the game. The summary of every game is free, and so is one full review a day.',
      'Your moves, and now everybody else’s, are graded on the cards each player could see, never on how the hand turned out. A mistake shows the best move, and each game gets an accuracy score from 0 to 100. The stats page lists your latest games with their accuracy and result.',
      'The Pip Rating moved to a new scale, with bands at 600, 1,000, 1,500, 2,000 and 2,500. It remembers about 600 decisions rather than 300, so it swings less, and it grades a limp from the small blind and between the charts. Your peak and graph started again on the new scale.',
      'Your rank is your rating’s band now, and the Roll’s titles are gone. The Daily’s difficulty and prizes follow your band, and each ladder and Rail table says what its regulars rate.',
      'The members’ report compares you with a strong player on hands played, hands raised, and betting against calling, with one thing to change for each.',
      'Past the Main Event: the Invitational, a 10M table for anyone who has won it. The Rail gained the Million Ring and the Gold Ring, Roll milestones run to 1B, and Pearl sells six gold items.',
      'Guides in the app are short now: the answer, one thing to tap, three things to remember, then the lesson. The long versions stay on the website. Two new lessons: Your first hand (Level 1, free) and Bet sizing (Level 3, members).',
      'Members can play their own mistakes again, dealt with other cards until they get them right, and practise facing a raise in a new pack.',
      'A setting lays your cards face down until you press and hold to look. It starts off.',
      'A host can close a room for everyone before the deal, or leave it open while they wait and hear when someone joins. The inbox can be cleared, or a row swiped away.',
      'The membership page shows pictures of what you get instead of describing it, and a tap on a lock opens on a picture of that thing. The FAQ names lifetime while it is on sale.',
      'Fixed: a lapsed membership left its included items worn. Starting a new game now asks before it replaces one in progress, and a member no longer sees a padlock on an open table’s camera and mic.',
    ],
  },
  {
    week: '2026-12-14',
    from: '1.69.12',
    to: '1.75.0',
    title: 'Chip-mas, a bottom bar on phones, and Five-Card Draw for everyone',
    items: [
      'The 12 Days of Chip-mas, 25 December to 5 January: the daily chips pay extra, and three of the rewards are kept for good. None of them are for sale.',
      'Five-Card Draw is free at every stake, with a new 200-chip room so a new player can sit down, and a page of its own.',
      'On a phone, a bar along the bottom: Play, Drills, Learn, Stats and More. Home has a Play button under your number, and your face in the top bar opens your profile.',
      'The Ladder, Cash and Side tables share one Tables screen, with a tab each.',
      'The end of a run has one button for what comes next, one row for looking back, and a way home.',
      'The session review opens on a summary of the session, with the hands worth opening first. It keeps more of the Hold’em tables the rating prices, and standing up from one offers it as a card.',
      'Members get a card on Home with their report and last session, and the welcome after joining lists where to start.',
      'A new account gets one email saying it is ready, and nothing more unless asked. Home asks once whether you want the streak reminder and the Monday summary, and either answer puts it away.',
      '“Play a hand now” on the no-sign-up page sits you at a table in one tap. The hand rankings guide answers which hand beats which, and the odds calculator can set one hand against another.',
      'Fixed: a hand sent twice counts once on the Pip Rating, and a member keeps a taster’s item when the taster ends. Pearl’s counter is a full page on a phone.',
      'The team can hide an account that breaks the rules: it plays on as “Player”, off the leaderboard and out of search. /privacy says so.',
    ],
  },
  {
    week: '2026-12-07',
    from: '1.67.2',
    to: '1.69.9',
    title: 'Four new regulars, and the rating grades betting ahead',
    items: [
      'Four new regulars travel the top tables: Half-Pot Noor, Lucan, Zofia and Stacks Thabo. That makes four more scalps to collect.',
      'From the Pool Hall up, the AI players bet a strong hand nearly every time. Before, they sometimes checked the best hand on the river.',
      'The Pip Rating grades checking a hand that is well ahead after the flop: the bet costs nothing, the check costs a share of the pot. Bluffs still go unrated.',
      'Fixed: hands from a second device, a fast clock or a very big pot could go uncounted by the rating. Your peak now starts from your first established rating.',
      'Tap a player and each read says which street it covers and how many hands it rests on. A new read counts how many of the bets they showed down were bluffs, once it has seen ten.',
      'The membership page shows one graded bet from the Session review, labelled as the example it is.',
      'Two blog posts carry a correction note now that the rating grades betting ahead.',
    ],
  },
  {
    week: '2026-11-30',
    from: '1.56.1',
    to: '1.67.1',
    title: 'Your rating at the table, flairs, and streak rewards',
    items: [
      'Your Pip Rating shows at the table and moves hand by hand, multiplayer hands included. It also shows at multiplayer seats, in the friends list, in the welcome flow and in the recap, with a ladder from Novice to Master.',
      'Share your rating as a picture from the leaderboard or Home.',
      'Flairs: one small mark after your name. Some are free, some cost chips, some come with a streak or the membership.',
      'Choose the painting behind your profile, from forty free ones. Every painting in Pip was redrawn in one style.',
      'Streak rewards: day 7 lets you pick one of three, some days pay extra buy-ins, and a few days lend a members’ item for three to five days.',
      'Pearl’s shop: save up for an item and Home tells you when your chips cover it. The Style dialog became a bigger picker with a table that wears the look.',
      'A shorter home page, with the rest on a new features page. Menu pages line up in one column, and guides and the odds calculator open inside the app.',
      'Leaving a slow game is for good, and the way out is in the bar. A slow game you already joined moves to Earlier in the inbox.',
      'Security updates to Next.js and three other packages.',
    ],
  },
  {
    week: '2026-11-23',
    from: '1.52.10',
    to: '1.56.0',
    title: 'Open tables, game history, and the Pip Rating up front',
    items: [
      'Quick match left. Open tables took its place: a table anyone can join, with a notification when one opens if you want it.',
      'Your account keeps the games you played, and your profile can show them.',
      'Multiplayer hands count toward the Pip Rating.',
      'Home leads with the Pip Rating, and the Roll moved to the quieter row. By the end of the week you could tap the big number to swap them, and Pip remembered which you chose.',
      'Home has a line on last week: how many hands, on how many days.',
      'Tap your name to open your profile.',
      'Miss two moves in a slow game and you are out of it. Nobody plays your hand for you.',
      'The review opens the game you tapped, not your last session. Pressing ? lists the keys between hands too.',
    ],
  },
  {
    week: '2026-11-16',
    from: '1.49.5',
    to: '1.52.9',
    title: 'Friends and profiles',
    items: [
      'Friends: public profiles, friend requests, challenges and table invites, then suggested friends and badges the same day. The leaderboard opens a player’s profile.',
      'Menu screens got a sidebar on a computer and a drawer on a phone.',
      'A lifetime membership, paid once, on the web.',
      'Free accounts host one room a week, where it had been one a day.',
      'Space deals the next hand.',
      'The iPhone app accepts a membership bought from its App Store page.',
      'Fixed: folding replayed the deal. Watching a hand out after you were knocked out now plays to the end and leaves your record alone. A slow payment confirmation no longer leaves the welcome page waiting forever, on the web or in the app.',
    ],
  },
  {
    week: '2026-11-09',
    from: '1.48.0',
    to: '1.49.4',
    title: 'Notifications, and Settings gets a page',
    items: [
      'Notifications, if you allow them: when someone passes you on the leaderboard, and when your streak is about to end.',
      'Settings has its own page, with your account and every notification switch in one place. Every screen holds together at 200% text.',
      'Slow-game emails start switched off, like the other emails.',
      'Playing on two devices no longer asks which copy to keep after an update.',
    ],
  },
  {
    week: '2026-11-02',
    from: '1.34.1',
    to: '1.47.0',
    title: 'The Pip Rating, quick games and Poker Solitaire',
    items: [
      'The Pip Rating went live: a public number that grades your decisions, not your results, with a leaderboard. The next day it started grading opening moves too.',
      'Quick games on the side tables: Poker Solitaire, Ten Hands and Mystery Card. Solitaire then got a Puzzle and a Daily puzzle, and every one can be solved.',
      'Every table, Rail room and side game has its own page, in place of the old info box.',
      'Tap the streak flame to see the rewards you have had and the ones to come.',
      'Free-hosted rooms seat four and have no camera or voice.',
      'Players without the membership get one full coaching report, once.',
      'The regulars have a nightly form. Some nights they lean into their habits harder than others.',
      'A faster welcome for new players, with saving offered after the first game.',
      'Android players who come back see a row offering to install Pip. Close it and it stays closed.',
      'Joining no longer asks you to give up your right to a refund.',
      'Fixed: the raise buttons ignored the call when you faced a bet. The room table now fits a phone at large text.',
    ],
  },
  {
    week: '2026-10-26',
    from: '1.33.2',
    to: '1.34.0',
    title: 'Reviews for multiplayer games',
    items: [
      'The session review covers fast and slow multiplayer games.',
      'The iPhone app reached the App Store. Its badge went on the home page, and Safari offers it.',
      'You can close a slow game that is still waiting for players.',
      'The row of action buttons keeps one height, so nothing moves under your thumb.',
      'Each Blackjack table states its house edge, checked over 40 million hands a table.',
    ],
  },
  {
    week: '2026-10-19',
    from: '1.27.28',
    to: '1.33.1',
    title: 'Slow games, daily rewards and avatars',
    items: [
      'Slow games: a private table where each move can take hours. One deals itself when its last seat fills.',
      'Any account could host a free room a day, a free quick match a day and one slow game at a time.',
      'Daily rewards, streak unlocks and a roomier Chip Shop.',
      'Members build their avatar feature by feature.',
      'From The Riverboat up, the ladder seats six, seven or eight.',
      'Keyboard shortcuts at the table, on a computer.',
      'Stronger bots at the harder tables, more folk names for starting hands, and more for Jun to say at the dock.',
      'The lobby leads with a table you have not finished. The home page counts the hands played on Pip.',
    ],
  },
  {
    week: '2026-10-12',
    from: '1.27.9',
    to: '1.27.27',
    title: 'Eight seats, and rooms that hold up',
    items: [
      'Tables and private rooms of up to eight seats. At a Rail table you pick how many sit down.',
      'The win % beside your cards can be switched off, and stays off in rooms.',
      'Single-player tables shuffle with your device’s cryptographic randomness.',
      'Opponents sit round the rail in the order they act.',
      'Rooms: a reconnect no longer restarts your turn clock, a late alarm cannot freeze the table, the big blind moves one seat when a blind is knocked out, and camera and mic connect across more networks. Invite links show a friend’s table and sign newcomers up.',
      'A welcome page after you join.',
      'Fixed: resetting your profile while signed out wiped the account’s Roll at the next sign-in. The Five-Card Draw AI treated J-Q-K-A as an open-ended draw.',
    ],
  },
  {
    week: '2026-10-05',
    from: '1.25.13',
    to: '1.27.8',
    title: 'Multiplayer, the iPhone app, and a new table',
    items: [
      'Multiplayer: private rooms with friends, with camera and voice, and quick match. You can report, block and mute any player.',
      'The iPhone app took shape, with Apple and Google sign-in and the membership through the App Store.',
      'A welcome for new players: make your player, play a short first game at the Welcome Table, then save.',
      'The table was redrawn as a place: felt, the venue’s room, chips, seats round the rail.',
      'The Daily became free to enter, pays second place, gets harder as your rank rises, and keeps a streak.',
      'A streak counts a hand at any table, shown under the Roll.',
      'Email, if you turn it on.',
      'One free member game a day for everyone else.',
      'The cast play in distinct styles. Bots remember how you play, open by position and have habits.',
    ],
  },
  {
    week: '2026-09-28',
    from: '1.25.5',
    to: '1.25.12',
    title: 'Dark only, and Google and Apple sign-in',
    items: [
      'Sign in with Google or Apple.',
      'Pip went dark only, with the felt behind every screen, and a plainer review and session result.',
      'Deal me in deals you a hand.',
      'Tap something locked and the membership page opens on that thing.',
      'Fixed: the coaching priced a short stack’s call against a pot it could not win.',
    ],
  },
  {
    week: '2026-09-21',
    from: '1.25.0',
    to: '1.25.4',
    title: 'The membership',
    items: [
      'The membership went on sale, on the web. The ladder, the Rail, the Daily and the freeroll stay free.',
      'The Kitchen Table got its cover.',
      'Six guides said there was no money anywhere on Pip, next to a checkout. They stopped.',
    ],
  },
  {
    week: '2026-09-14',
    from: '1.21.0',
    to: '1.24.1',
    title: 'Sign-in stops doubling chips',
    items: [
      'Signing in no longer adds a guest’s Roll on top of the account’s.',
      'The AI can make the bets that are neither a bluff nor for value.',
      'The freeroll button goes where it says.',
      'The pictures of the game on the home page are drawn by the game.',
    ],
  },
  {
    week: '2026-09-07',
    from: '1.18.5',
    to: '1.20.2',
    title: 'Two devices, one Roll',
    items: [
      'Sync got honest: it can tell a device that is ahead from one in step after a reload, a buy-in on one device shows on the other, and a table open elsewhere no longer locks the lobby.',
      'Cashing out converts your table stack back to Roll chips at the rate you bought in.',
      'Play it out: one hand priced street by street, in the drills.',
      'The Daily Deal has its own page, and the share line points at it.',
      'The free account is easier to find.',
      'The table the lobby offers is the table you sit at.',
    ],
  },
  {
    week: '2026-08-31',
    from: '1.18.1',
    to: '1.18.4',
    title: 'A hand strength drill',
    items: [
      'A new drill: which hand is the favourite on this flop.',
      'The drills respect reduced motion.',
      'The odds calculator got a link from the rest of the site, three weeks after it shipped.',
    ],
  },
  {
    week: '2026-08-24',
    from: '1.15.1',
    to: '1.18.0',
    title: 'Drills, and a Daily you can check',
    items: [
      'Two drills for members: count your outs, and pot odds. Every drill shows which shapes you get right.',
      'The Daily’s shuffle is published, so you can check today’s deal yourself.',
      'The AI opens pots instead of limping, stopped folding aces, and stopped checking the flop round in pots of three or more.',
      'The drills rating says what it means, on the stats page.',
      'Three pages still said your data could not leave your device. With an account it can, and they say so.',
    ],
  },
  {
    week: '2026-08-10',
    from: '1.8.6',
    to: '1.15.0',
    title: 'Challengers, drills and bigger text',
    items: [
      'Challengers: a named opponent to beat, from a card on the home screen, with a chip for each one beaten.',
      'A text size setting, up to 200%.',
      'A second opinion after a hand: one honest read on what you just played.',
      'A recap at the end of a tournament.',
      'Haptics, off unless you turn them on.',
      'Drills, starting with “which hand wins”, free, with a rating, a best run and an accuracy.',
      'A poker odds calculator.',
      'Three more Learn guides: pot odds, position and bet sizing. Change your password from your account.',
    ],
  },
  {
    week: '2026-08-03',
    from: '1.1.42',
    to: '1.8.5',
    title: 'Accounts, optional',
    items: [
      'Optional accounts, to carry your progress to another device. Deleting one deletes it.',
      'Learn: written guides to hand rankings, how to play and starting hands, a Learn hub, and the tour at its own address.',
      'Three more rungs on the Rail.',
      'An RSS feed for the blog.',
      'The part of a link after the # no longer reaches our analytics.',
    ],
  },
  {
    week: '2026-07-27',
    from: '1.1.35',
    to: '1.1.41',
    title: 'A quiet week',
    items: [
      'Stats show the rank ladder and what the next rung costs.',
      'Refreshing puts you back in the hand you were in, and can no longer change what the Daily’s AI does.',
      'Screen readers can name the avatar colours and the bet slider.',
    ],
  },
  {
    week: '2026-07-20',
    from: '1.1.9',
    to: '1.1.34',
    title: 'The blog, and the credits',
    items: [
      'A blog.',
      'A credits page that lists everyone who has contributed, built from the repository.',
      'Nickname chips: win with a hand that has a folk name and you get its chip. Contributors added more of the names, and the Lilac card back.',
      'Friends’ Garage seats three instead of four.',
      'Links to Pip and to shared hands show a proper preview.',
      'Cookieless analytics, and a privacy page that says what they keep.',
    ],
  },
  {
    week: '2026-07-13',
    from: '1.0.0',
    to: '1.1.8',
    title: 'Pip, version one',
    items: [
      'Pip went up on 18 July: Hold’em against a cast of AI opponents, a ladder of tournaments, side tables, the Daily Deal, the Chip Shop, links to any hand, and your Roll on a graph.',
      'The Rail: cash tables that never end.',
      'Move your profile to another device with a QR code.',
      'The AI guesses what you might hold instead of treating every hand as random, and so does the win %.',
      'Privacy and terms pages, and the MIT licence.',
    ],
  },
]
