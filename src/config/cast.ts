// The cast — Pip's fixed troupe of opponents. Characters, not random names:
// each has a face (a fixed avatar spec), a one-line bio, a home range on the
// ladder, and a small personality nudge over the venue's AI profile. The venue
// sets the difficulty band (skill stays venue-owned — see docs/venues.md); the
// character sets the flavour. See docs/cast.md for the voice and how to add one.
//
// The one exception to "the venue owns difficulty" is a guest invited by name
// to a table the player built, who brings their home rung with them when it is
// the harder of the two. It is a one-way door — upward only — and `profileFor`
// below is where it happens.

import type { AvatarSpec } from '@/lib/avatar'
import type { AiProfile, Habit } from '@/lib/poker/ai/policy'
import { VENUES, type Venue } from './venues'

/** Where on the ladder a character plays, by buy-in. */
export type CastBand = 'low' | 'mid' | 'high'

export interface CharacterLines {
  /** Sitting down at the table. */
  seat: readonly string[]
  /** Winning a big pot. */
  win: readonly string[]
  /** Busting out of the tournament. */
  bust: readonly string[]
  /**
   * Waiting on the home screen with a standing challenge. One line, not an
   * array: the other three rotate because you sit at those tables over and
   * over, while a challenger appears once, so a second line would be seen by
   * almost nobody.
   *
   * Optional on the type and required by the gate: `tests/challenge.test.ts`
   * fails if any *challengeable* character lacks one. Making it required here
   * instead would mean inventing invitations for Ray, Pearl and Sable, who are
   * pinned to a venue and can never appear as a challenger: dead copy in the
   * one file that is pure voice.
   */
  challenge?: string
  /**
   * The table has noticed the player bets nearly every hand, and this
   * character just won a showdown off them. Optional, like `challenge`: only
   * some characters have something to say about it.
   */
  read?: readonly string[]
  /**
   * Sitting down on a quiet or a loud night (`Form`), in place of `seat`.
   * Optional and rare: a hint for whoever is paying attention, not a label.
   */
  quiet?: readonly string[]
  loud?: readonly string[]
}

export interface Character {
  id: string
  name: string
  /** One line, venue-tagline register: short, dry, affectionate. */
  bio: string
  avatar: AvatarSpec
  /** Ladder bands they frequent (ignored when `only` pins them). */
  bands: readonly CastBand[]
  /** Pin a character to specific venues (the Kitchen host, the Vault boss). */
  only?: readonly string[]
  /**
   * A local: of the venues in their bands, the only ones they play. Unlike
   * `only` they share the room with everybody who travels (a room's roster is
   * its locals plus the band's travellers), and they are a regular like any
   * other: challengeable, with a career record.
   */
  home?: readonly string[]
  /** Personality nudges over the venue's AiProfile. Never touches skill. */
  delta?: Partial<Pick<AiProfile, 'tightness' | 'aggression' | 'bluff'>>
  /**
   * The habit their bio already describes, played at every table they sit at
   * (see `Habit` in lib/poker/ai/policy). The thing a regular would learn about
   * them and use against them.
   */
  habit?: Habit
  /** Rare table talk — one quiet line, heavily rationed (see store/game). */
  lines: CharacterLines
}

const av = (seed: string, backgroundColor: string): AvatarSpec => ({
  seed: `pip-cast-${seed}`,
  backgroundColor,
})

export const CAST: readonly Character[] = [
  // --- the low tables: the Garage, the Pub, the Pool Hall and friends -------
  {
    id: 'doris',
    name: 'Doris',
    bio: 'Brings her own biscuits. Plays every hand she’s dealt.',
    avatar: av('doris', 'ffd5dc'),
    bands: ['low'],
    delta: { tightness: -0.2, aggression: -0.1 },
    lines: {
      seat: ['Doris settles in and opens a tin of biscuits.', '“Deal me in, love,” says Doris.'],
      win: [
        '“Beginner’s luck,” says Doris, for the ninth time.',
        'Doris sweeps the pot in like crumbs off a table.',
      ],
      bust: ['“Well, that’s the bus fare gone,” says Doris.', 'Doris heads home to feed the cat.'],
      challenge: 'Doris has poured two cups. One of them is yours.',
      read: ['“You do like a bet, love,” says Doris.'],
    },
  },
  {
    id: 'frank',
    name: 'Frank',
    bio: 'Swears he’s never bluffed in his life. Bluffs constantly.',
    avatar: av('frank', 'b6e3f4'),
    bands: ['low'],
    delta: { bluff: 0.12, aggression: 0.1 },
    lines: {
      seat: ['Frank arrives ten minutes late and blames traffic.'],
      quiet: ['Frank promises to play it straight tonight.'],
      loud: ['Frank says he’s feeling lucky tonight. He says it twice.'],
      win: [
        '“Told you I had it,” says Frank. He did not have it.',
        'Frank rakes it in, looking extremely honest.',
      ],
      bust: [
        'Frank leaves muttering about rigged decks.',
        '“One bad card,” says Frank. It was several.',
      ],
      challenge: '“Heads-up, no funny business,” says Frank. Frank is the funny business.',
      read: ['“You bluff more than I do,” says Frank, who would know.'],
    },
  },
  {
    id: 'marge',
    name: 'Marge',
    bio: 'Waits for aces. Sometimes gets them.',
    avatar: av('marge', 'd1f4d0'),
    bands: ['low'],
    delta: { tightness: 0.2, aggression: -0.1 },
    lines: {
      seat: [
        'Marge orders a lemonade and means business.',
        'Marge folds her coat, then her first six hands.',
      ],
      win: [
        'Marge taps the table twice. High praise.',
        '“Patience,” says Marge, stacking quietly.',
      ],
      bust: ['Marge taps the table and heads home.', 'Marge leaves exactly as calmly as she came.'],
      challenge: 'Marge has been waiting all evening. She would like it to be for you.',
      read: ['Marge waited. You bet anyway. She had it.'],
    },
  },
  {
    id: 'benny',
    name: 'Benny',
    bio: 'Watched every training video. Understood some.',
    avatar: av('benny', 'f4e7b6'),
    bands: ['low'],
    delta: { aggression: 0.2, bluff: 0.04 },
    lines: {
      seat: [
        'Benny shuffles his chips like the videos taught him.',
        'Benny mentions “ranges” within the first minute.',
      ],
      win: [
        '“Standard,” says Benny. It was not standard.',
        'Benny wins one and updates his spreadsheet.',
      ],
      bust: ['Benny goes home to rewatch episode four.', '“Cooler,” says Benny, uncertainly.'],
      challenge: 'Benny has a theory about you. He would like to test it heads-up.',
      read: ['“There’s a video about players like you,” says Benny.'],
    },
  },
  {
    id: 'priya',
    name: 'Priya',
    bio: 'Says three words an hour. All of them true.',
    avatar: av('priya', 'c0aede'),
    bands: ['low', 'mid'],
    delta: { tightness: 0.1, aggression: 0.1 },
    lines: {
      seat: ['Priya nods hello and says nothing else.', 'Priya sits, watches, waits.'],
      win: ['Priya says nothing. The chips say it.', '“Thank you,” says Priya, precisely once.'],
      bust: [
        '“Nice hand,” says Priya, and means it.',
        'Priya leaves without a word. Somehow politely.',
      ],
      challenge: 'Priya points at the empty chair. That is the whole invitation.',
      read: ['“Too often,” says Priya.'],
    },
  },
  {
    id: 'gus',
    name: 'Gus',
    bio: 'It’s his garage. He’d rather you didn’t win in it.',
    avatar: av('gus', 'ffdfbf'),
    bands: ['low'],
    delta: { tightness: -0.12 },
    lines: {
      seat: [
        'Gus drags in another folding chair. “Room for one more.”',
        'Gus sweeps sawdust off the felt. It isn’t felt.',
      ],
      win: [
        '“House rules,” Gus grins, raking it in.',
        'Gus wins and immediately re-racks everyone’s chips.',
      ],
      bust: ['Gus goes to find more folding chairs.', '“Lock up when you’re done,” says Gus.'],
      challenge: '“My garage, my table, my chair,” says Gus. “Sit in it.”',
    },
  },
  {
    id: 'sofia',
    name: 'Sofia',
    bio: 'Between shots. Never misses either table.',
    avatar: av('sofia', 'b6e3f4'),
    bands: ['low', 'mid'],
    delta: { bluff: 0.08, aggression: 0.05 },
    lines: {
      seat: [
        'Sofia chalks a cue she isn’t using.',
        'Sofia leans her cue against the chair. Claimed.',
      ],
      win: ['Sofia banks the pot off two cushions.', '“Called it,” says Sofia. She had, quietly.'],
      bust: [
        'Sofia shrugs and racks up the next game.',
        'Sofia is already lining up a long pot on the far table.',
      ],
      challenge: 'Sofia has racked up. She is offering you the break.',
    },
  },
  {
    id: 'ted',
    name: 'Ted',
    bio: 'Has a seat at the bar with his name on it. Literally.',
    avatar: av('ted', 'd1f4d0'),
    bands: ['low'],
    delta: { aggression: -0.15 },
    lines: {
      seat: [
        'Ted brings his pint over. It’s not his first.',
        'Ted asks what the blinds are. Again.',
      ],
      win: [
        'Ted toasts the table. “To poker!”',
        'Ted wins and buys himself a celebratory packet of crisps.',
      ],
      bust: [
        'Ted declares darts the superior game and leaves.',
        '“Same time next week,” says Ted, unbothered.',
      ],
      challenge: 'Ted has bought two pints and only needs one.',
    },
  },
  {
    id: 'astrid',
    name: 'Astrid',
    bio: 'On her fourth coffee. It’s not helping. Or it is.',
    avatar: av('astrid', 'c0aede'),
    bands: ['low', 'mid'],
    delta: { aggression: 0.12, bluff: 0.03 },
    lines: {
      seat: [
        'Astrid arrives with a thermos the size of a leg.',
        'Astrid checks the time, winces, sits anyway.',
      ],
      win: ['Astrid celebrates with more coffee.', '“Sleep is a fold,” says Astrid, stacking.'],
      bust: [
        'Astrid decides this is technically bedtime.',
        'Astrid leaves at exactly caffeine o’clock.',
      ],
      challenge: 'Astrid is on her fifth coffee and has decided this is your problem now.',
    },
  },

  // --- the mid tables: the Card Room up the Riverboat ------------------------
  {
    id: 'vivienne',
    name: 'Vivienne',
    bio: 'Plays position like a chess opening.',
    avatar: av('vivienne', 'c0aede'),
    bands: ['mid'],
    delta: { tightness: 0.12, aggression: 0.1 },
    habit: 'positional',
    lines: {
      seat: [
        'Vivienne takes the seat on the button’s left. Deliberately.',
        'Vivienne sets down her coat and her standards.',
      ],
      win: [
        '“Position,” says Vivienne, to no one in particular.',
        'Vivienne collects the pot like a rent payment.',
      ],
      bust: [
        'Vivienne leaves precisely as gracefully as she arrived.',
        '“Well played,” says Vivienne, meaning partly it.',
      ],
      challenge: '“Heads-up you have position half the time,” says Vivienne. “I like those odds.”',
      read: ['Vivienne makes a small note about how often you bet.'],
    },
  },
  {
    id: 'carlos',
    name: 'Carlos',
    bio: 'Knows every dealer downtown by name.',
    avatar: av('carlos', 'ffdfbf'),
    bands: ['mid'],
    lines: {
      seat: [
        'Carlos waves at the whole room on his way in.',
        'Carlos asks after the dealer’s kids. There is no dealer.',
      ],
      win: ['Carlos tips an imaginary dealer.', '“Downtown luck,” says Carlos, beaming.'],
      bust: [
        'Carlos is already texting the next table.',
        'Carlos leaves a tip anyway. Force of habit.',
      ],
      challenge: 'Carlos has told everyone downtown he is playing you. Do not make him a liar.',
    },
  },
  {
    id: 'jun',
    name: 'Jun',
    bio: 'Works the docks. Collects bounties both places.',
    avatar: av('jun', 'b6e3f4'),
    bands: ['mid'],
    delta: { aggression: 0.15 },
    lines: {
      seat: [
        'Jun cracks his knuckles out of habit, not menace.',
        'Jun checks the exits, then his cards.',
        'Jun sets his chips down. Nothing marked fragile.',
        'Jun rolls up his sleeves. The shift continues.',
      ],
      win: ['Jun stacks the pot like cargo. Efficiently.', '“Paid on delivery,” says Jun.'],
      bust: ['Jun clocks out early. The tide’s out.', 'Jun nods once and ships out.'],
      challenge: 'Jun has your name written down. It is a short list.',
    },
  },
  {
    id: 'mo',
    name: 'Mo',
    bio: 'Floats the flop, barrels the turn, blames the river.',
    avatar: av('mo', 'd1f4d0'),
    bands: ['mid'],
    delta: { bluff: 0.12 },
    habit: 'barreler',
    lines: {
      seat: ['Mo boards last, as always.', 'Mo licks a thumb and checks the wind. Indoors.'],
      win: ['“The river provides,” says Mo.', 'Mo hauls the pot in hand over hand.'],
      bust: [
        'Mo mutters something nautical and disembarks.',
        '“Wrong river,” says Mo, philosophically.',
      ],
      challenge: '“One hand,” says Mo. “The river owes me and you are standing near it.”',
      read: ['“Every street, eh?” says Mo. “Takes one to know one.”'],
    },
  },
  {
    id: 'elaine',
    name: 'Elaine',
    bio: 'Owns the chop shop. The name isn’t about cars.',
    avatar: av('elaine', 'ffd5dc'),
    bands: ['mid'],
    delta: { aggression: 0.12, tightness: -0.1 },
    lines: {
      seat: [
        'Elaine sets a kitchen timer on the table.',
        'Elaine rolls up her sleeves before the first deal.',
      ],
      win: ['Elaine’s timer dings, right on schedule.', '“Next,” says Elaine, stacking fast.'],
      bust: [
        'Elaine leaves. Somewhere, an engine revs.',
        'Elaine pockets the timer. “Back in twenty.”',
      ],
      challenge: 'Elaine has set the timer. It is not a long one.',
    },
  },
  {
    id: 'dmitri',
    name: 'Dmitri',
    bio: 'Thinks four streets ahead. Occasionally in the wrong hand.',
    avatar: av('dmitri', 'f4e7b6'),
    bands: ['mid'],
    delta: { tightness: 0.18 },
    habit: 'trapper',
    lines: {
      seat: [
        'Dmitri cleans his glasses. Twice.',
        'Dmitri arranges his chips by denomination, then by mood.',
      ],
      win: [
        '“As calculated,” says Dmitri, visibly relieved.',
        'Dmitri permits himself one small nod.',
      ],
      bust: [
        'Dmitri requests the hand history for later review.',
        '“Fascinating,” says Dmitri, meaning painful.',
      ],
      challenge: 'Dmitri has worked out how this ends. He would like to check his working.',
      read: ['Dmitri has been counting your bets. He would like you to know.'],
    },
  },
  {
    id: 'rosa',
    name: 'Rosa',
    bio: 'Calls the flop, the turn, your bluff.',
    avatar: av('rosa', 'ffd5dc'),
    bands: ['mid'],
    delta: { tightness: -0.15, aggression: -0.15 },
    habit: 'caller',
    lines: {
      seat: [
        'Rosa sits down like she never left.',
        'Rosa stacks her chips into one unbothered tower.',
      ],
      win: ['Rosa knew you didn’t have it.', '“Mm,” says Rosa, collecting.'],
      bust: [
        'Rosa applauds the table and takes her leave.',
        'Rosa leaves the tower standing. A monument.',
      ],
      challenge: 'Rosa does not think you have it. She never does.',
      read: ['Rosa stopped believing your bets a while ago.'],
    },
  },

  // --- the high tables: the Penthouse to the Main Event ----------------------
  {
    id: 'laurent',
    name: 'Laurent',
    bio: 'Old money. Older patience.',
    avatar: av('laurent', 'b6e3f4'),
    bands: ['high'],
    delta: { tightness: 0.18, aggression: -0.02 },
    lines: {
      seat: [
        'Laurent’s watch costs more than the prize.',
        'Laurent orders nothing. He brought his own stillness.',
      ],
      win: [
        'Laurent nods, as if it were always inevitable.',
        'Laurent accepts the pot the way one accepts weather.',
      ],
      bust: [
        'Laurent congratulates you in flawless understatement.',
        '“Refreshing,” says Laurent, departing.',
      ],
      challenge: 'Laurent has cleared his evening. He does not expect to need it.',
    },
  },
  {
    id: 'ingrid',
    name: 'Ingrid',
    bio: 'Won it all in Monte Carlo. Twice. Gave it back once.',
    avatar: av('ingrid', 'ffdfbf'),
    bands: ['high'],
    lines: {
      seat: [
        'Ingrid air-kisses the dealer’s general direction.',
        'Ingrid sits as though photographed.',
      ],
      win: ['Ingrid collects, comme il faut.', '“Encore,” says Ingrid, to the deck.'],
      bust: [
        '“Monaco calls,” says Ingrid, unbothered.',
        'Ingrid leaves; the table feels underdressed.',
      ],
      challenge: '“Just the two of us,” says Ingrid. “I have given money back before.”',
    },
  },
  {
    id: 'webb',
    name: 'Webb',
    bio: 'Wrote the book. The other pros wrote reviews.',
    avatar: av('webb', 'd1f4d0'),
    bands: ['high'],
    delta: { tightness: 0.08, aggression: 0.05 },
    lines: {
      seat: [
        'Webb reads the table like a first edition.',
        'Webb turns an invisible page and posts the blind.',
      ],
      win: [
        'Webb pencils a note in the margin of nothing.',
        '“Chapter six,” says Webb, raking it in.',
      ],
      bust: ['“Variance,” says Webb, almost fondly.', 'Webb closes the book on tonight.'],
      challenge: 'Webb has left a chapter unfinished. He thinks you are in it.',
      read: ['“Chapter nine,” says Webb. “Betting every street. Worth a read.”'],
    },
  },
  {
    id: 'kenji',
    name: 'Kenji',
    bio: 'Three bracelets. Sleeps with the third.',
    avatar: av('kenji', 'f4e7b6'),
    bands: ['high'],
    delta: { aggression: 0.12 },
    lines: {
      seat: [
        'Kenji stacks his chips into perfect towers.',
        'Kenji straightens one chip nobody else could see.',
      ],
      win: ['Kenji’s towers acquire a new wing.', 'Kenji wins without disturbing a single stack.'],
      bust: [
        'Kenji bows slightly and vanishes into the night.',
        'Kenji leaves the towers perfectly level. Respect.',
      ],
      challenge: 'Kenji has stacked chips for two. One stack is yours.',
      read: ['Kenji has seen enough of your bets to stop folding to them.'],
    },
  },
  {
    id: 'celeste',
    name: 'Celeste',
    bio: 'You’ve seen her on a final table. She hasn’t seen you.',
    avatar: av('celeste', 'c0aede'),
    bands: ['high'],
    delta: { bluff: 0.06, aggression: 0.05 },
    lines: {
      seat: [
        'Celeste doesn’t look up from behind her sunglasses.',
        'Celeste sits down and the lights feel dimmer.',
      ],
      win: [
        'Celeste wins like it’s a formality.',
        'Celeste slides the pot in without breaking gaze.',
      ],
      bust: [
        'Celeste removes her sunglasses. Respect.',
        'Celeste leaves; the cameras follow, out of habit.',
      ],
      challenge: 'Celeste has finally looked up. Make it worth her while.',
    },
  },
  {
    id: 'sal',
    name: 'Big Sal',
    bio: 'Plays big pots on feel. The feel is usually right.',
    avatar: av('sal', 'ffdfbf'),
    bands: ['high'],
    delta: { tightness: -0.18, aggression: 0.1 },
    lines: {
      seat: [
        'Big Sal’s laugh arrives before he does.',
        'Big Sal squeezes into the chair and calls it home.',
      ],
      win: ['Big Sal laughs. The chips join in.', '“Felt right,” says Big Sal. It usually does.'],
      bust: [
        'Big Sal tips his hat. “Kid, that was poker.”',
        'Big Sal leaves laughing at a joke nobody told.',
      ],
      challenge: 'Big Sal has a feeling about this one. He usually does.',
      read: ['Sal felt that one coming.'],
    },
  },
  // Four who travel with a style and nothing else (2026-12-07): the style is
  // the whole character, so the bio names it.
  {
    id: 'noor',
    name: 'Half-Pot Noor',
    bio: 'Never bet more than half the pot in her life. Bets that much twice as often.',
    avatar: av('noor', 'd1f4d0'),
    bands: ['high'],
    habit: 'smallBall',
    lines: {
      seat: [
        'Half-Pot Noor stacks her chips in small, even piles.',
        'Half-Pot Noor orders a half portion and a full pot of tea.',
      ],
      win: [
        'Half-Pot Noor took it a little at a time. It is all there now.',
        '“Small pot,” says Half-Pot Noor, of a pot that was not.',
      ],
      bust: [
        'Half-Pot Noor’s small bets met one large one.',
        'Half-Pot Noor leaves a modest tip and no forwarding address.',
      ],
      challenge: 'Half-Pot Noor has a small proposal. They are always small, at first.',
    },
  },
  {
    id: 'lucan',
    name: 'Lucan',
    bio: 'Has never just called a raise. Suspects it is not allowed.',
    avatar: av('lucan', 'b6e3f4'),
    bands: ['high'],
    habit: 'threeBettor',
    lines: {
      seat: [
        'Lucan sits down and raises his chair an inch.',
        'Lucan counts out a re-raise before anyone has raised.',
      ],
      win: [
        'Lucan raised it back. He usually does; this time he had it.',
        '“Again,” says Lucan, and the pot comes his way.',
      ],
      bust: [
        'Lucan re-raised into the one hand that wanted him to.',
        'Lucan leaves the way he played: over the top.',
      ],
      challenge: 'Lucan heard you raise. He would like to answer.',
    },
  },
  {
    id: 'zofia',
    name: 'Zofia',
    bio: 'Whatever you have decided about her, she heard you decide it.',
    avatar: av('zofia', 'ffd5dc'),
    bands: ['high'],
    delta: { bluff: 0.06, aggression: 0.05 },
    habit: 'shifter',
    lines: {
      seat: [
        'Zofia watches who watches her.',
        'Zofia plays the first hour for an audience and the second for money.',
      ],
      win: [
        'Zofia had it this time. That was the trick.',
        '“You were right about me,” says Zofia. “Yesterday.”',
      ],
      bust: [
        'Zofia changed gears one hand late.',
        'Zofia leaves you a read. It is out of date already.',
      ],
      challenge: 'Zofia knows what you think of her. She would like to discuss it.',
    },
  },
  {
    id: 'thabo',
    name: 'Stacks Thabo',
    bio: 'Bets the pot and then some. The name is a description.',
    avatar: av('thabo', 'f4e7b6'),
    bands: ['high'],
    delta: { tightness: -0.06, aggression: 0.05 },
    habit: 'overbettor',
    lines: {
      seat: [
        'Stacks Thabo brings more chips than the rack was built for.',
        'Stacks Thabo slides his stack forward to see how it looks there.',
      ],
      win: [
        'Stacks Thabo bet more than the pot. Nobody wanted to find out.',
        '“Too much?” asks Stacks Thabo, stacking it.',
      ],
      bust: [
        'Stacks Thabo bet big into bigger.',
        'Stacks Thabo’s last bet was his largest. It would be.',
      ],
      challenge: 'Stacks Thabo has a big bet and nobody to make it at.',
    },
  },
  // Two locals at the high tables (`home`): a caller at the Penthouse and a
  // barreler at the Penthouse and Monte Carlo, habits the mid tables have and
  // the top rooms lacked. Neither travels, so the Main Event seats nobody soft.
  {
    id: 'odile',
    name: 'Odile',
    bio: 'Has never believed a bet in her life. Pays to check.',
    avatar: av('odile', 'ffd5dc'),
    bands: ['high'],
    home: ['penthouse'],
    delta: { tightness: -0.2, aggression: -0.15 },
    habit: 'caller',
    lines: {
      seat: [
        'Odile sits down already unconvinced.',
        'Odile counts out calling chips before the cards are dealt.',
      ],
      win: [
        '“I thought so,” says Odile. She always thinks so.',
        'Odile was right to look. This time.',
      ],
      bust: ['Odile pays to see it one last time.', '“You had it,” says Odile, satisfied to know.'],
      challenge: 'Odile would like to see what you have. She usually pays to.',
      read: ['Odile never believed you. Tonight she had company.'],
    },
  },
  {
    id: 'anneliese',
    name: 'Anneliese',
    bio: 'Bets the flop, the turn and the river. Has it for one of them.',
    avatar: av('anneliese', 'c0aede'),
    bands: ['high'],
    home: ['penthouse', 'montecarlo'],
    delta: { aggression: 0.1, bluff: 0.14 },
    habit: 'barreler',
    lines: {
      seat: [
        'Anneliese stacks her chips nearest the middle. Saves time.',
        'Anneliese is betting before she is sitting.',
      ],
      win: [
        'Anneliese bet again. Nobody checked whether she had to.',
        '“Three streets,” says Anneliese. “Standard.”',
      ],
      bust: ['Anneliese ran out of streets.', 'Anneliese bets her last chip like the first.'],
      challenge: 'Anneliese has a bet ready. She would like somebody to make it at.',
      read: ['“Every street,” says Anneliese. “I see we have met.”'],
    },
  },

  // --- pinned characters ------------------------------------------------------
  {
    id: 'ray',
    name: 'Uncle Ray',
    bio: 'Hosts the Kitchen Table. Roots for you, mostly.',
    avatar: av('ray', 'd1f4d0'),
    bands: ['low'],
    only: ['kitchen'],
    lines: {
      seat: ['Uncle Ray puts the kettle on.', '“Just like old times,” says Uncle Ray, dealing.'],
      win: [
        '“One more?” says Uncle Ray, already shuffling.',
        'Uncle Ray wins and looks faintly apologetic.',
      ],
      bust: ['Uncle Ray beams. “Go get ’em.”', '“Knew you had it in you,” says Uncle Ray.'],
    },
  },
  {
    id: 'pearl',
    name: 'Pearl',
    bio: 'Runs the Chip Shop. Everything’s for sale except an edge.',
    avatar: av('pearl', 'f4e7b6'),
    bands: ['low'],
    // Pinned to a non-venue: Pearl works the counter, never a table.
    only: ['shop'],
    lines: {
      seat: [
        'Pearl polishes a chip that was already clean.',
        '“Browse all you like,” says Pearl. “The cards play the same either way.”',
        'Pearl straightens the shelf. It was already straight.',
        '“Style’s the only thing worth paying for,” says Pearl.',
      ],
      win: ['“Lovely choice,” says Pearl, wrapping it up.'],
      bust: ['Pearl flips the sign to CLOSED. It still says OPEN.'],
    },
  },
  {
    id: 'vic',
    name: 'Vic',
    bio: 'Deals blackjack. Has never once had an opinion about your cards.',
    avatar: av('vic', 'b6e3f4'),
    // Pinned, so Vic never turns up as a challenger. That is not tidiness: a
    // challenge is a heads-up poker table and Vic does not play poker, deals
    // to a fixed rule and cannot be beaten by out-playing them. It also keeps
    // the scalp shelf at twenty-two (tests/challenge.test.ts) — a dealer you
    // cannot challenge must not enlarge the collection you are counting.
    bands: ['mid'],
    only: ['blackjack'],
    lines: {
      seat: ['Vic squares the shoe and waits.', 'Vic deals without looking up.'],
      win: ['Vic pays it out. No comment.', 'Vic slides the chips across, already shuffling.'],
      bust: ['Vic takes the chips. Nothing personal — there is no personal.'],
    },
  },
  {
    id: 'sable',
    name: 'Sable',
    bio: 'The Vault’s last lock. Nobody’s picked it twice.',
    avatar: av('sable', 'c0aede'),
    bands: ['high'],
    only: ['vault'],
    delta: { tightness: 0.05, aggression: 0.05 },
    lines: {
      seat: ['Sable slides the deck across without a word.', 'The door seals. Sable deals.'],
      win: ['Sable locks the pot away.', 'Sable’s expression does not change. It never has.'],
      bust: [
        'Sable almost smiles. The Vault opens.',
        'Sable stands, nods once. Combination cracked.',
      ],
    },
  },

  // --- the member tables: after hours, and nobody is going home --------------
  //
  // Pinned to the member tables, which has a consequence worth stating:
  // `rosterFor` returns pinned characters *instead of* the band's regulars, and
  // `draftCast` then tops up from the wider cast when a table seats more than
  // the pins can fill. Three pins at a six-seat table means you always meet one
  // or two of these and the rest are faces you know. That is the intended feel
  // — another room in the same building, not a different game — and it is why
  // there are three of them rather than five.
  //
  // No `challenge` lines: a pinned character can never be drawn as a challenger
  // (`lib/challenge` excludes them the same way it excludes Pearl and Sable),
  // so writing invitations for them would be dead copy in the one file that is
  // pure voice.
  {
    id: 'bev',
    name: 'Bev',
    bio: 'Runs the lock-in. Has never once called time.',
    avatar: av('bev', 'ffe0b2'),
    bands: ['mid'],
    only: [
      'deepstack-750',
      'deepstack-2000',
      'deepstack-5000',
      'deepstack-15000',
      'deepstack-40000',
      'bigpot',
    ],
    delta: { tightness: 0.06, aggression: 0.1 },
    lines: {
      seat: ['Bev bolts the door and deals.', '“Nobody’s in a rush,” says Bev, dealing.'],
      win: [
        'Bev rakes it in and tops up her own glass.',
        '“House rules,” says Bev, of a rule she has just invented.',
      ],
      bust: ['Bev finally calls time. On herself.', 'Bev stands. The door is still bolted.'],
    },
  },
  {
    id: 'dez',
    name: 'Dez',
    bio: 'Finishes his shift, starts his stack.',
    avatar: av('dez', 'b2dfdb'),
    bands: ['mid'],
    only: [
      'deepstack-750',
      'deepstack-2000',
      'deepstack-5000',
      'deepstack-15000',
      'deepstack-40000',
      'bigpot',
    ],
    delta: { tightness: -0.1, aggression: 0.06 },
    lines: {
      seat: ['Dez sits down still in his hi-vis.', '“Ten minutes,” says Dez, at half past one.'],
      win: [
        'Dez stacks the pot like it is overtime.',
        '“That’s the gas bill,” says Dez, of money that does not exist.',
      ],
      bust: [
        'Dez checks the time and pretends to be surprised.',
        'Dez leaves to sleep through the afternoon.',
      ],
    },
  },
  {
    id: 'winnie',
    name: 'Winnie',
    bio: 'Knits through every hand. Counts every card.',
    avatar: av('winnie', 'd7ccc8'),
    bands: ['mid'],
    only: [
      'deepstack-750',
      'deepstack-2000',
      'deepstack-5000',
      'deepstack-15000',
      'deepstack-40000',
      'bigpot',
    ],
    delta: { tightness: 0.15, aggression: -0.06 },
    lines: {
      seat: [
        'Winnie sets the needles down. Briefly.',
        'Winnie has been here longer than the table.',
      ],
      win: [
        'Winnie picks the needles back up.',
        '“Two rows while you were thinking,” says Winnie.',
      ],
      bust: ['Winnie packs the wool away, unbothered.', 'Winnie leaves with a finished sleeve.'],
    },
  },
  {
    // The streak's regular (Will, 2026-10-25): you meet her only at the
    // Regulars' Table, which a 21-day streak opens. Pinned, so she never
    // challenges and is never a scalp — she is the reward, not a target.
    id: 'maud',
    name: 'Maud',
    bio: 'Has played this table every night for forty years. Remembers everyone who comes back.',
    avatar: av('maud', 'ffd5dc'),
    bands: ['mid'],
    only: ['regulars'],
    lines: {
      seat: ['“There you are,” says Maud. “Same seat.”', 'Maud has already ordered you a tea.'],
      win: ['“Forty years, love,” says Maud, stacking.', 'Maud wins and pats the felt.'],
      bust: ['“Tomorrow, then,” says Maud.', 'Maud waves you off. “Don’t be a stranger.”'],
    },
  },

  // --- the bots ---------------------------------------------------------------
  //
  // Faces who sit only at Play Bots (config/bots.ts). Pinned, so the ladder, the
  // Daily's draw and the scalp shelf are exactly who they were before: these
  // fill out the levels, above all the first one, which the ladder's softest
  // room starts too high for.
  {
    id: 'nigel',
    name: 'Nigel',
    bio: 'Asks whether a straight beats a flush. Every night.',
    avatar: av('nigel-6', 'ffdfbf'),
    bands: ['low'],
    only: ['bots'],
    delta: { tightness: -0.05 },
    lines: {
      seat: [
        'Nigel asks who goes first. It is Nigel.',
        '“Remind me about the blinds,” says Nigel.',
      ],
      win: [
        '“Is that good?” says Nigel. It is good.',
        'Nigel wins and checks the rules to be sure.',
      ],
      bust: ['“So a flush does beat it,” says Nigel.', 'Nigel thanks everybody, individually.'],
    },
  },
  {
    id: 'tilly',
    name: 'Tilly',
    bio: 'Here for the snacks. Stays for the snacks.',
    avatar: av('tilly', 'ffd5dc'),
    bands: ['low'],
    only: ['bots'],
    delta: { aggression: -0.1 },
    lines: {
      seat: ['Tilly moves the crisps to within reach.', 'Tilly asks if there is a dip.'],
      win: ['Tilly rakes it in with the clean hand.', '“Oh, did I win?” says Tilly, mid-biscuit.'],
      bust: ['Tilly is out, and nearer the kitchen.', 'Tilly takes the bowl along.'],
    },
  },
  {
    id: 'dot',
    name: 'Dot',
    bio: 'Every hand she’s dealt is her lucky one.',
    avatar: av('dot-2', 'f4e7b6'),
    bands: ['low'],
    only: ['bots'],
    delta: { tightness: -0.15 },
    lines: {
      seat: [
        'Dot sets out four lucky charms. In a row.',
        '“I’ve a feeling about tonight,” says Dot.',
      ],
      win: ['Dot thanks the rabbit’s foot.', '“Seven-four,” says Dot. “Never lets me down.”'],
      bust: ['Dot swaps the charms round for next time.', '“Luck’s only resting,” says Dot.'],
    },
  },
  {
    id: 'colin',
    name: 'Colin',
    bio: 'Has never folded a king. Has met a lot of aces.',
    avatar: av('colin', 'b6e3f4'),
    bands: ['low'],
    only: ['bots'],
    delta: { tightness: -0.1, aggression: -0.1 },
    habit: 'caller',
    lines: {
      seat: [
        'Colin looks for kings. Colin finds one.',
        '“I’ll see it,” says Colin, before the deal.',
      ],
      win: [
        '“You have to call,” says Colin. This time, yes.',
        'Colin turns over the king. Of course.',
      ],
      bust: ['“I had a king,” Colin explains.', 'Colin leaves, still calling.'],
    },
  },
  {
    id: 'raj',
    name: 'Raj',
    bio: 'Read the rules on the bus. It was a short ride.',
    avatar: av('raj', 'c0aede'),
    bands: ['low'],
    only: ['bots'],
    lines: {
      seat: ['Raj has a page of notes. One side.', '“I’ve got the first half down,” says Raj.'],
      win: ['“That was in the notes,” says Raj.', 'Raj underlines something.'],
      bust: ['Raj will read the rest on the way home.', '“Didn’t get to that bit,” says Raj.'],
    },
  },
  {
    id: 'lottie',
    name: 'Lottie',
    bio: 'Likes suited cards. Any suit. Any cards.',
    avatar: av('lottie-2', 'd1f4d0'),
    bands: ['low'],
    only: ['bots'],
    delta: { tightness: -0.1, aggression: 0.05 },
    lines: {
      seat: ['Lottie sorts two cards by colour.', '“Oh, they match,” says Lottie, giving it away.'],
      win: ['“Five of them,” says Lottie, delighted.', 'Lottie gets there on the river. Again.'],
      bust: ['“One more heart,” says Lottie. There wasn’t.', 'Lottie leaves one card short.'],
    },
  },
  {
    id: 'hamish',
    name: 'Hamish',
    bio: 'Folds to a raise. Folds to a cough.',
    avatar: av('hamish-2', 'b2dfdb'),
    bands: ['low'],
    only: ['bots'],
    delta: { tightness: 0.2, aggression: -0.1 },
    lines: {
      seat: ['Hamish sits down near the door.', 'Hamish guards one chip in particular.'],
      win: ['Hamish wins one and looks alarmed.', '“Nobody else wanted it?” says Hamish.'],
      bust: ['Hamish is almost relieved.', '“That’s what I get for calling,” says Hamish.'],
    },
  },
  {
    id: 'bea',
    name: 'Bea',
    bio: 'Raises when she’s bored. Bores easily.',
    avatar: av('bea', 'ffe0b2'),
    bands: ['low'],
    only: ['bots'],
    delta: { aggression: 0.2, bluff: 0.1 },
    lines: {
      seat: ['Bea has raised. Nobody has dealt yet.', '“Are we playing or what?” says Bea.'],
      win: [
        '“Finally,” says Bea, stacking.',
        'Bea wins it and is already looking at the next one.',
      ],
      bust: ['“Well, that was something,” says Bea.', 'Bea leaves at speed.'],
    },
  },
  {
    id: 'owen',
    name: 'Owen',
    bio: 'Keeps a spreadsheet. It says to fold.',
    avatar: av('owen', 'd1f4d0'),
    bands: ['mid'],
    only: ['bots'],
    delta: { tightness: 0.15 },
    lines: {
      seat: ['Owen opens the laptop. Then the game.', '“Row 4,112,” says Owen, sitting down.'],
      win: ['Owen colours a cell green.', '“As forecast,” says Owen.'],
      bust: ['Owen adds a column.', '“Within tolerance,” says Owen, standing.'],
    },
  },
  {
    id: 'marisol',
    name: 'Marisol',
    bio: 'Plays the player, not the cards. Sometimes the wrong player.',
    avatar: av('marisol-2', 'ffd5dc'),
    bands: ['mid'],
    only: ['bots'],
    delta: { bluff: 0.08 },
    lines: {
      seat: ['Marisol has you worked out. Nearly.', 'Marisol watches you, not the deal.'],
      win: ['“I knew,” says Marisol. Possibly.', 'Marisol taps the felt. “That one was you.”'],
      bust: ['“I’d have sworn,” says Marisol.', 'Marisol blames your face.'],
    },
  },
  {
    id: 'felix',
    name: 'Felix',
    bio: 'Bets first. Works out why later.',
    avatar: av('felix-6', 'ffdfbf'),
    bands: ['mid'],
    only: ['bots'],
    delta: { aggression: 0.18 },
    lines: {
      seat: ['Felix is in. In what, he’ll find out.', '“Let’s see,” says Felix, betting.'],
      win: ['“There’s the reason,” says Felix.', 'Felix wins and thinks of an explanation.'],
      bust: ['Felix knows why now.', '“In hindsight,” says Felix.'],
    },
  },
  {
    id: 'hana',
    name: 'Hana',
    bio: 'Says nothing until the river. Then says it with chips.',
    avatar: av('hana', 'c0aede'),
    bands: ['mid'],
    only: ['bots'],
    delta: { aggression: -0.05, bluff: 0.05 },
    lines: {
      seat: ['Hana nods. That’s the greeting.', 'Hana sits down so quietly you check twice.'],
      win: ['Hana stacks it without a sound.', 'Hana’s chips do the talking.'],
      bust: ['Hana bows out. Silently.', 'Hana leaves. You notice a hand later.'],
    },
  },
  {
    id: 'idris',
    name: 'Idris',
    bio: 'Knows what you’re about to do. Is polite about it.',
    avatar: av('idris-6', 'b6e3f4'),
    bands: ['high'],
    only: ['bots'],
    delta: { tightness: 0.05 },
    lines: {
      seat: [
        '“After you,” says Idris, who knows already.',
        'Idris straightens your chips for you.',
      ],
      win: ['“You weren’t to know,” says Idris.', 'Idris apologises, and stacks it.'],
      bust: [
        '“Very well played,” says Idris, meaning it.',
        'Idris holds the door for the next player.',
      ],
    },
  },
  {
    id: 'margaux',
    name: 'Margaux',
    bio: 'Checks like she has nothing. She has not got nothing.',
    avatar: av('margaux-2', 'f4e7b6'),
    bands: ['high'],
    only: ['bots'],
    habit: 'checkRaiser',
    lines: {
      seat: ['Margaux checks her coat. Then everything else.', '“Go ahead,” says Margaux. “Bet.”'],
      win: ['“I did check,” says Margaux.', 'Margaux raises an eyebrow. After the pot.'],
      bust: ['Margaux checks out.', '“Your turn to be clever,” says Margaux.'],
    },
  },
] as const

/** Band by buy-in, so new venues are covered automatically. */
export function bandFor(venue: Venue): CastBand {
  if (venue.buyIn <= 1_500) return 'low'
  if (venue.buyIn <= 25_000) return 'mid'
  return 'high'
}

/** Who plays this venue: pinned characters if any, else the band's regulars. */
export function rosterFor(venue: Venue): Character[] {
  const pinned = CAST.filter((ch) => ch.only?.includes(venue.id))
  if (pinned.length > 0) return pinned
  const band = bandFor(venue)
  return CAST.filter(
    (ch) => !ch.only && ch.bands.includes(band) && (!ch.home || ch.home.includes(venue.id)),
  )
}

/** Hardest first, so a character's band is read off the top of their list. */
const BAND_ORDER: readonly CastBand[] = ['high', 'mid', 'low']

/**
 * The rung a character brings with them: **the cheapest room they are a regular
 * in**, out of the hardest band they play.
 *
 * Not the dearest room in that band, which would make every high-band regular
 * the Main Event and flatten the cast into one profile. The entry price of the
 * hardest room somebody is a fixture at is the least the claim on their card
 * can mean, and it is a shipped rung — `tests/ai.test.ts` has already banded
 * it, so nothing here invents a profile or blends two.
 *
 * Only guests at a built table are read through this (`profileFor`). Everywhere
 * else the venue owns difficulty outright, exactly as before.
 */
export function homeRungFor(ch: Character): Venue {
  const band = BAND_ORDER.find((b) => ch.bands.includes(b)) ?? 'low'
  return VENUES.find((venue) => bandFor(venue) === band) ?? VENUES[0]
}

/**
 * Which of two profiles is the harder table to sit at.
 *
 * Returns one of them whole rather than the larger field of each, because a
 * profile assembled out of two is one nothing has ever measured — the same rule
 * `rungFor` follows when it refuses to interpolate between rungs.
 */
function harderOf(a: AiProfile, b: AiProfile): AiProfile {
  return (b.skill ?? 1) > (a.skill ?? 1) ? b : a
}

/**
 * Draw tonight's table: a shuffled slice of the venue's roster, topped up from
 * the wider (unpinned) cast if the roster ever runs short. Pass a seeded rng
 * for a reproducible draw (the Daily Deal does).
 *
 * **Guests get their chairs first and are never drawn for.** Somebody the
 * player named is not a candidate — the whole point of naming them is that they
 * turn up — so they are seated whole and only the chairs left over are dealt
 * from the roster. Their seat *order* is still shuffled, because five guests
 * always arriving in the order they were tapped would make the table read as a
 * list rather than a room.
 */
export function draftCast(
  venue: Venue,
  count: number,
  rng: () => number = Math.random,
): Character[] {
  const draw = (pool: Character[], n: number): Character[] => {
    const copy = [...pool]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy.slice(0, n)
  }
  const invited = (venue.guests ?? [])
    .map((id) => characterById(id))
    .filter((ch): ch is Character => Boolean(ch))
    .slice(0, count)
  const taken = new Set(invited.map((ch) => ch.id))
  const picked = [
    ...invited,
    ...draw(
      rosterFor(venue).filter((ch) => !taken.has(ch.id)),
      count - invited.length,
    ),
  ]
  if (picked.length < count) {
    const have = new Set(picked.map((ch) => ch.id))
    const rest = CAST.filter((ch) => !ch.only && !have.has(ch.id))
    picked.push(...draw(rest, count - picked.length))
  }
  return draw(picked, count)
}

/**
 * Tonight's form: how far a character leans into their own nudges, drawn once
 * per seating. It scales the `delta` and nothing else, so it changes how much,
 * never which way: a quiet Frank still bluffs more than the room, a loud Marge
 * is still the tightest chair at it. Skill, iterations and habit never move.
 */
export type Form = 'quiet' | 'usual' | 'loud'

/** How much of the delta each form plays. */
export const FORM_SCALE: Readonly<Record<Form, number>> = { quiet: 0.4, usual: 1, loud: 1.6 }

/**
 * How often each form turns up. The weighted scale is exactly 1, so every
 * rung's regulars average the same profile they always did
 * (`tests/castForm.test.ts` holds it, clamping included).
 */
export const FORM_WEIGHTS: Readonly<Record<Form, number>> = { quiet: 0.25, usual: 0.5, loud: 0.25 }

const FORMS: readonly Form[] = ['quiet', 'usual', 'loud']

/** Draw a form. Pass a seeded rng for a reproducible table (the Daily does). */
export function formFor(rng: () => number = Math.random): Form {
  let roll = rng()
  for (const form of FORMS) {
    roll -= FORM_WEIGHTS[form]
    if (roll < 0) return form
  }
  return 'usual'
}

/**
 * The seat's AiProfile: the table's, with the character's nudges applied,
 * scaled by tonight's form (`usual` plays the delta as written).
 *
 * **The venue still owns difficulty, with one named exception.** A character
 * invited by name to a built table (`venue.guests`) plays their home rung's
 * profile when that is the harder of the two — so you can sit the sharpest
 * regular in the cast down at a 100-chip table and they play like themselves.
 * It only ever moves upward: `harderOf` cannot return the softer profile, so
 * the old failure this guarded against — the Garage's opponents at the Main
 * Event's price — remains impossible. What a guest buys you is a harder game
 * for the same prize, which is the opposite of an edge.
 *
 * Everyone who was drafted rather than invited plays the venue's own profile,
 * so a table you built and invited nobody to is exactly the ladder rung its
 * price bought, to the object.
 */
export function profileFor(venue: Venue, ch: Character, form: Form = 'usual'): AiProfile {
  // At Play Bots everybody plays their own game, the one their rating was
  // measured on (config/bots.ts), so there is no table profile to lean on.
  const own = venue.seatAi?.[ch.id]
  return (
    own ??
    characterProfile(
      venue.guests?.includes(ch.id) ? harderOf(venue.ai, homeRungFor(ch).ai) : venue.ai,
      ch,
      form,
    )
  )
}

/** A profile with a character's nudges and habit on it, leaned as far as `form` says. */
export function characterProfile(base: AiProfile, ch: Character, form: Form = 'usual'): AiProfile {
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
  const scale = FORM_SCALE[form]
  return {
    ...base,
    tightness: clamp01(base.tightness + (ch.delta?.tightness ?? 0) * scale),
    aggression: clamp01(base.aggression + (ch.delta?.aggression ?? 0) * scale),
    bluff: clamp01(base.bluff + (ch.delta?.bluff ?? 0) * scale),
    habit: ch.habit,
  }
}

export function characterById(id: string): Character | undefined {
  return CAST.find((ch) => ch.id === id)
}
