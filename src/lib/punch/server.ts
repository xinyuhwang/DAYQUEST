import "server-only";
import { addDays, dayKey, runEndingAt } from "@/engine";
import type { DayContext } from "@/lib/missions/server";
import { missionDays } from "@/lib/xp/sync";

export interface PunchCard {
  /** The day the account was created: the card starts here. */
  start: string;
  today: string;
  /** Days with a morning check-in (blue circle). */
  checkins: string[];
  /** Days with at least one completed mission (star). */
  stars: string[];
  /** Consecutive starred days ending today, or ending yesterday if today has no star yet. */
  run: number;
  /** Whether today already has a star (so the run is "live" today). */
  starredToday: boolean;
}

/** The user's punch card from signup to today (§12.1). */
export async function getPunchCard(ctx: DayContext): Promise<PunchCard> {
  const [{ data: profile }, { data: checkins }, allStars] = await Promise.all([
    ctx.supabase.from("profiles").select("created_at").eq("id", ctx.userId).single(),
    ctx.supabase.from("daily_checkins").select("day").lte("day", ctx.today),
    missionDays(ctx, ctx.today),
  ]);
  const signup = profile ? dayKey(new Date(profile.created_at), ctx.timezone, ctx.rolloverHour) : ctx.today;
  const start = signup < ctx.today ? signup : ctx.today;
  // The card starts at signup; nothing before it counts.
  const stars = new Set([...allStars].filter((d) => d >= start));
  const starredToday = stars.has(ctx.today);
  // Before today's first mission, show the run still going from yesterday.
  const yesterdayRun = runEndingAt(stars, addDays(ctx.today, -1));
  return {
    start,
    today: ctx.today,
    checkins: [...new Set((checkins ?? []).map((c) => c.day).filter((d) => d >= start))],
    stars: [...stars],
    run: starredToday ? runEndingAt(stars, ctx.today) : yesterdayRun,
    starredToday,
  };
}

