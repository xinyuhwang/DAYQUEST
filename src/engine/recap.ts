/**
 * Monthly recap, v1 (DESIGN.md §12.3): the month's figures, computed from
 * stored data only. Nothing here is estimated or invented; a section with no
 * data comes back empty so the page can hide it.
 */
import { addDays } from "./day";
import { levelFromTotalXp } from "./leveling";
import { daysBetween } from "./punch";
import type { Category, Difficulty, Importance, Rating } from "./types";
import { taskXp } from "./xp";

/** A mission completed in the month, dated by the day it was planned for (like the punch card's stars). */
export interface RecapMission {
  title: string;
  category: Category;
  importance: Importance;
  difficulty: Difficulty;
  estimatedMinutes: number;
  day: string;
}

/** A finished focus session, dated by the day it started (like its XP). */
export interface RecapSession {
  day: string;
  focusedMinutes: number;
  /** The category of the mission it was for. */
  category: Category;
}

/** The first check-in of a day. */
export interface RecapCheckin {
  day: string;
  energy: Rating;
}

export interface RecapInput {
  /** "YYYY-MM" */
  month: string;
  /** First day counted: the 1st, or the signup day in the first month. */
  start: string;
  /** Last day counted: the month's last day, or today while the month is running. */
  end: string;
  missions: RecapMission[];
  sessions: RecapSession[];
  checkins: RecapCheckin[];
  /** Net XP earned before `start`. */
  xpBefore: number;
  /** Net XP earned from `start` to `end` (reversals included). */
  xpEarned: number;
}

export interface RecapWeek {
  /** 1-based: days 1–7 are week 1, 8–14 week 2, … */
  number: number;
  start: string;
  end: string;
  missions: number;
  focusMinutes: number;
}

export interface RecapCategory {
  category: Category;
  missions: number;
  /** Estimated minutes of its completed missions. */
  estimatedMinutes: number;
  /** Measured focus minutes on its missions. */
  focusMinutes: number;
}

export type RecapTone = "quiet" | "small" | "full";

export interface Recap {
  month: string;
  start: string;
  end: string;
  missionsCompleted: number;
  focusMinutes: number;
  xpEarned: number;
  /** Days with a check-in, a completed mission or focus time. */
  daysShowedUp: number;
  daysCounted: number;
  levelStart: number;
  levelEnd: number;
  /** Most consecutive days with a completed mission, within the month. */
  longestRun: number;
  weeks: RecapWeek[];
  /** Categories with any missions or focus time, most missions first. */
  categories: RecapCategory[];
  highlights: {
    /** Highest XP value among completed missions (difficulty × importance, quick tasks halved). */
    hardest: (RecapMission & { xp: number }) | null;
    /** The week with the most missions; only when the month spans 2+ weeks. */
    bestWeek: RecapWeek | null;
    mostFocusedDay: { day: string; minutes: number } | null;
    /** Days that started at Low or Drained energy and still had a completed mission or focus time. */
    lowEnergyDays: number;
  };
  /** For the month's punch card. */
  checkinDays: string[];
  missionDays: string[];
  tone: RecapTone;
}

/** Fewer missions than this reads as a light month: the copy changes, the page doesn't shrink. */
export const RECAP_SMALL_MONTH = 10;
export const LOW_ENERGY_MAX: Rating = 2;

export function buildRecap(input: RecapInput): Recap {
  const { start, end } = input;
  const inRange = (day: string) => day >= start && day <= end;
  const missions = input.missions.filter((m) => inRange(m.day));
  const sessions = input.sessions.filter((s) => inRange(s.day) && s.focusedMinutes > 0);
  const checkins = input.checkins.filter((c) => inRange(c.day));

  const missionDays = new Set(missions.map((m) => m.day));
  const focusDays = new Set(sessions.map((s) => s.day));
  const checkinDays = new Set(checkins.map((c) => c.day));
  const active = new Set([...missionDays, ...focusDays, ...checkinDays]);
  const focusMinutes = Math.round(sessions.reduce((sum, s) => sum + s.focusedMinutes, 0));

  // Weeks of the month (1–7, 8–14, …), clipped to the counted range.
  const weeks: RecapWeek[] = [];
  for (const day of daysBetween(start, end)) {
    const number = Math.floor((Number(day.slice(8)) - 1) / 7) + 1;
    let week = weeks.at(-1);
    if (!week || week.number !== number) {
      week = { number, start: day, end: day, missions: 0, focusMinutes: 0 };
      weeks.push(week);
    }
    week.end = day;
  }
  const weekOf = (day: string) => weeks.find((w) => day >= w.start && day <= w.end)!;
  for (const m of missions) weekOf(m.day).missions++;
  for (const s of sessions) weekOf(s.day).focusMinutes += s.focusedMinutes;
  for (const w of weeks) w.focusMinutes = Math.round(w.focusMinutes);

  const byCategory = new Map<Category, RecapCategory>();
  const categoryOf = (category: Category) => {
    let c = byCategory.get(category);
    if (!c) byCategory.set(category, (c = { category, missions: 0, estimatedMinutes: 0, focusMinutes: 0 }));
    return c;
  };
  for (const m of missions) {
    const c = categoryOf(m.category);
    c.missions++;
    c.estimatedMinutes += m.estimatedMinutes;
  }
  for (const s of sessions) categoryOf(s.category).focusMinutes += s.focusedMinutes;
  const categories = [...byCategory.values()]
    .map((c) => ({ ...c, focusMinutes: Math.round(c.focusMinutes) }))
    .sort((a, b) => b.missions - a.missions || b.focusMinutes - a.focusMinutes);

  // Ties go to the longer mission, then the earlier one.
  let hardest: (RecapMission & { xp: number }) | null = null;
  for (const m of missions) {
    const xp = taskXp(m, "completed");
    if (
      !hardest ||
      xp > hardest.xp ||
      (xp === hardest.xp && (m.estimatedMinutes > hardest.estimatedMinutes ||
        (m.estimatedMinutes === hardest.estimatedMinutes && m.day < hardest.day)))
    ) {
      hardest = { ...m, xp };
    }
  }

  let bestWeek: RecapWeek | null = null;
  if (weeks.length > 1) {
    for (const w of weeks) if (w.missions > 0 && (!bestWeek || w.missions > bestWeek.missions)) bestWeek = w;
  }

  const focusByDay = new Map<string, number>();
  for (const s of sessions) focusByDay.set(s.day, (focusByDay.get(s.day) ?? 0) + s.focusedMinutes);
  let mostFocusedDay: { day: string; minutes: number } | null = null;
  for (const [day, minutes] of [...focusByDay].sort(([a], [b]) => a.localeCompare(b))) {
    if (!mostFocusedDay || minutes > mostFocusedDay.minutes) mostFocusedDay = { day, minutes: Math.round(minutes) };
  }

  const lowEnergyDays = checkins.filter(
    (c) => c.energy <= LOW_ENERGY_MAX && (missionDays.has(c.day) || focusDays.has(c.day)),
  ).length;

  let longestRun = 0;
  for (const day of missionDays) {
    if (missionDays.has(addDays(day, -1))) continue; // not the start of a run
    let run = 0;
    for (let d = day; missionDays.has(d); d = addDays(d, 1)) run++;
    longestRun = Math.max(longestRun, run);
  }

  return {
    month: input.month,
    start,
    end,
    missionsCompleted: missions.length,
    focusMinutes,
    xpEarned: input.xpEarned,
    daysShowedUp: active.size,
    daysCounted: weeks.reduce((n, w) => n + daysBetween(w.start, w.end).length, 0),
    levelStart: levelFromTotalXp(input.xpBefore).level,
    levelEnd: levelFromTotalXp(input.xpBefore + input.xpEarned).level,
    longestRun,
    weeks,
    categories,
    highlights: { hardest, bestWeek, mostFocusedDay, lowEnergyDays },
    checkinDays: [...checkinDays].sort(),
    missionDays: [...missionDays].sort(),
    tone: missions.length === 0 && focusMinutes === 0 ? "quiet" : missions.length < RECAP_SMALL_MONTH ? "small" : "full",
  };
}

/** The months a user can open: from the signup month to the current month ("YYYY-MM"). */
export function recapMonths(signupDay: string, today: string): string[] {
  const out: string[] = [];
  for (let m = signupDay.slice(0, 7); m <= today.slice(0, 7); m = shiftMonth(m, 1)) out.push(m);
  return out;
}

/** The month /recap opens by default: last month once it's over (if the user had joined), else this month. */
export function defaultRecapMonth(signupDay: string, today: string): string {
  const previous = shiftMonth(today.slice(0, 7), -1);
  return previous >= signupDay.slice(0, 7) ? previous : today.slice(0, 7);
}

/** The counted range of a month: from the 1st (or signup) to the last day (or today). */
export function recapRange(month: string, signupDay: string, today: string): { start: string; end: string } {
  const first = `${month}-01`;
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  return { start: first > signupDay ? first : signupDay, end: last < today ? last : today };
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}
