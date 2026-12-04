import "server-only";
import {
  addDays,
  buildRecap,
  dayKey,
  defaultRecapMonth,
  recapMonths,
  recapRange,
  type Category,
  type Rating,
  type Recap,
  type RecapCheckin,
} from "@/engine";
import type { DayContext } from "@/lib/missions/server";

export interface RecapPage {
  recap: Recap;
  /** Every month the user can open, oldest first. */
  months: string[];
  /** The month is still running: figures are "so far". */
  inProgress: boolean;
  /** The month the account was created in: it starts at signup, not the 1st. */
  firstMonth: boolean;
}

/** The day the account was created, in the user's DAYQUEST days. */
async function signupDay(ctx: DayContext): Promise<string> {
  const { data } = await ctx.supabase.from("profiles").select("created_at").eq("id", ctx.userId).single();
  const day = data ? dayKey(new Date(data.created_at), ctx.timezone, ctx.rolloverHour) : ctx.today;
  return day < ctx.today ? day : ctx.today;
}

/**
 * The monthly recap (§12.3) for `requested` ("YYYY-MM"), or the default month
 * when it's missing. Returns null for a month outside signup → now.
 */
export async function getRecap(ctx: DayContext, requested: string | undefined): Promise<RecapPage | null> {
  const signup = await signupDay(ctx);
  const months = recapMonths(signup, ctx.today);
  const month = requested ?? defaultRecapMonth(signup, ctx.today);
  if (!months.includes(month)) return null;
  const { start, end } = recapRange(month, signup, ctx.today);

  const [missions, sessions, checkins, xp] = await Promise.all([
    ctx.supabase
      .from("tasks")
      .select("title, category, importance, difficulty, est_minutes, planned_date")
      .eq("status", "done")
      .is("parent_id", null)
      .gte("planned_date", start)
      .lte("planned_date", end),
    // Any zone's days fall inside this UTC window; dayKey picks the exact ones.
    ctx.supabase
      .from("focus_sessions")
      .select("started_at, ended_at, paused_ms, outcome, tasks(category)")
      .not("ended_at", "is", null)
      .in("outcome", ["completed", "ended_early"])
      .gte("started_at", `${addDays(start, -1)}T00:00:00Z`)
      .lt("started_at", `${addDays(end, 2)}T00:00:00Z`),
    ctx.supabase
      .from("daily_checkins")
      .select("day, energy")
      .gte("day", start)
      .lte("day", end)
      .order("created_at", { ascending: true }),
    ctx.supabase.from("xp_transactions").select("amount, day").lte("day", end),
  ]);
  for (const r of [missions, sessions, checkins, xp]) {
    if (r.error) throw new Error(`Couldn't load your recap: ${r.error.message}`);
  }

  // The day's first check-in says how it started.
  const firstCheckin = new Map<string, RecapCheckin>();
  for (const c of checkins.data ?? []) {
    if (!firstCheckin.has(c.day)) firstCheckin.set(c.day, { day: c.day, energy: c.energy as Rating });
  }

  let xpBefore = 0;
  let xpEarned = 0;
  for (const t of xp.data ?? []) {
    if (t.day < start) xpBefore += t.amount;
    else xpEarned += t.amount;
  }

  const recap = buildRecap({
    month,
    start,
    end,
    missions: (missions.data ?? []).map((m) => ({
      title: m.title,
      category: m.category,
      importance: m.importance,
      difficulty: m.difficulty,
      estimatedMinutes: m.est_minutes,
      day: m.planned_date,
    })),
    sessions: (sessions.data ?? []).map((s) => ({
      day: dayKey(new Date(s.started_at), ctx.timezone, ctx.rolloverHour),
      focusedMinutes: Math.max(0, Date.parse(s.ended_at!) - Date.parse(s.started_at) - Number(s.paused_ms)) / 60000,
      category: (s.tasks?.category ?? "other") as Category,
    })),
    checkins: [...firstCheckin.values()],
    xpBefore,
    xpEarned,
  });

  return { recap, months, inProgress: end === ctx.today && month === ctx.today.slice(0, 7), firstMonth: start === signup && month === signup.slice(0, 7) };
}
