// The Roll the day started with, for "+300 today" beside it on Home.
//
// Kept on its own rather than read off `rollHistory`. That is one point per
// result, so a slow game's buy-in, a Chip Shop purchase and a daily reward are
// not on it until the next game ends, and one made late in the evening used to
// be counted on the next day. Adding a point for each would put them in the
// graph and in the report's "last 40 games".
//
// The day is the player's own, midnight to midnight, not the UTC one the Daily
// and the streak use: it is a caption about today, and nothing is paid by it.
//
// Pure: every function takes the day key it is asked about.

export interface RollDay {
  /** The local day, YYYY-MM-DD. */
  date: string
  /** The Roll before anything moved it that day. */
  start: number
}

/** The local day as YYYY-MM-DD. */
export function localDayKey(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** The record once the Roll moves off `before`: the day's first move opens it. */
export function openRollDay(
  day: RollDay | null | undefined,
  before: number,
  today: string,
): RollDay {
  return day?.date === today ? day : { date: today, start: before }
}

/** Net change in the Roll today, or 0 if nothing has moved it. */
export function rollToday(day: RollDay | null | undefined, roll: number, today: string): number {
  return day?.date === today ? roll - day.start : 0
}
