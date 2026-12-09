/**
 * The punch card (DESIGN.md §12.1): which days the user checked in on and
 * which days they completed a mission, and the run of completed days that
 * earns the 5-day bonus.
 */
import { addDays } from "./day";

/** Consecutive days in `days`, counting back from `end` (0 if `end` isn't in it). */
export function runEndingAt(days: ReadonlySet<string>, end: string): number {
  let run = 0;
  for (let d = end; days.has(d); d = addDays(d, -1)) run++;
  return run;
}

/** Days left until the next run bonus, for a run of `run` days ending today (5 when the run is 0). */
export function daysToNextRunBonus(run: number, every = 5): number {
  return every - (run % every);
}

/** Every day from `start` to `end`, inclusive ("YYYY-MM-DD" keys). */
export function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}
