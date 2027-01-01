// Which AI sits at a table. One rule, read in every place the tables' players
// decide (the game store, a multiplayer room's bots): a table whose skill is
// `RANGED_AI_FROM_SKILL` or more plays with `RANGED_AI`'s switches on, and
// every other table plays the AI it always has, decision for decision.
//
// The Daily is the exception at any skill. It replays its opponents off a
// seed, and a result line has to mean the same thing to everybody who played
// that day's deal, so it keeps the AI it shipped with.

import { RANGED_AI_FROM_SKILL } from '@/config/aiGates'
import type { AiExperiment, AiProfile } from './policy'

/**
 * `wpf3`, what the ranged tables played until 2026-12-07: weighted opponent
 * ranges with the second round of tuning, and re-raises before the flop read
 * and made from percentile ranges, an opponent's re-raise scaled by their own
 * 3-bet rate. Every one acts at Hold'em only.
 */
export const WPF3: AiExperiment = {
  fastShowdown: true,
  weightedRanges: true,
  rangeTuning: true,
  preflopRanges: true,
  threeBetReads: true,
}

/**
 * `wpf4`, what the ranged tables played from 2026-12-07 to 2026-12-21: `wpf3`,
 * and a hand that is well ahead is bet nearly every time (`SURE_VALUE` in
 * config/aiGates). Against `wpf3` on the same cards it wins 1.2 to 1.9 big
 * blinds per 100 hands a chair at The Main Event and Downtown Casino (20,000
 * deals, two seeds, both clear of zero).
 */
export const WPF4: AiExperiment = { ...WPF3, sureValue: true }

/**
 * `wpf5`, what the ranged tables played from 2026-12-21 to 2026-12-22: `wpf4`, and first in and deep a seat opens by the chart the guides
 * teach, more often the higher its skill (`CHART_OPENS` in config/aiGates):
 * never at 0.7 or below, always at The Main Event. It changes nothing below
 * The Riverboat.
 *
 * Measured 2026-12-21. Against `wpf4` on the same cards (20,000 cash deals,
 * and 1,500 sit-and-gos at the top two rungs) it wins 4.3 big blinds per 100
 * hands a chair at The Main Event (95% 0.8 to 7.8) and nothing can be told
 * apart at Vegas, Monte Carlo, The Penthouse or the High Ring. On the Pip
 * Rating it moves The Main Event's regulars from 1530-1670 to 1870-1930 and
 * Vegas's from 1380-1510 to about 1710 (docs/rating.md).
 */
export const WPF5: AiExperiment = { ...WPF4, chartOpens: true }

/**
 * `wpf6`, what the ranged tables played from 2026-12-22 to 2026-12-31: `wpf5`,
 * and a river bet is read without the junk holdings the range's
 * floor kept, and with more bluffs in it (`RangeReads.riverReads`).
 *
 * Measured 2026-12-22. Against `wpf5` on the same cards (10,000 cash deals, the
 * seed not used to choose it) it wins 2.3 big blinds per 100 hands a chair at
 * The Main Event (95% 0.8 to 3.7) and 1.6 at Downtown Casino (0.5 to 2.7). A
 * pot-sized river bluff earns no more against it than before, and it folds to
 * one 59% of the time, not 67%.
 */
export const WPF6: AiExperiment = { ...WPF5, riverReads: true }

/**
 * The switches ranged tables play with, the version `pnpm bot-duel` calls
 * `wpf7`: `wpf6`, and a raised pot before the flop is played by which seat
 * opened it, more often the higher the skill (`RAISED_POTS` in config/aiGates).
 * It changes nothing below The Riverboat.
 *
 * Measured 2026-12-31. Against `wpf6` on the same cards (300,000 cash deals, a
 * seed not used to choose it) it wins 4.1 big blinds per 100 hands a chair at
 * The Main Event (95% 2.8 to 5.4). Played at Downtown Casino without the skill
 * gate it won nothing (0.0, -0.9 to 1.0), which is why there is one. The price:
 * a player who steals with any two cards loses about 50 less per 100 hands to
 * it than to `wpf6` (`pnpm exploit-sim --hero stealer`), and still loses 196.
 */
export const RANGED_AI: AiExperiment = { ...WPF6, raisedPots: true }

/**
 * The profile a seat plays at this table: its own, with `RANGED_AI` on when the
 * table's skill reaches `RANGED_AI_FROM_SKILL`. The table's skill, not the
 * seat's, so everybody at one table plays the same AI. Unchanged, the very
 * object passed in, below the line and at the Daily.
 *
 * Play Bots is the one table read by the seat (`seatAi`): a bot's rating was
 * measured on its own game, and it cannot play a different one because of who
 * else was picked.
 */
export function tableAi(
  profile: AiProfile,
  table: { ai: AiProfile; daily?: boolean; seatAi?: unknown },
): AiProfile {
  const skill = (table.seatAi ? profile : table.ai).skill ?? 1
  if (table.daily || skill < RANGED_AI_FROM_SKILL) return profile
  return { ...profile, experiment: { ...RANGED_AI, ...profile.experiment } }
}
