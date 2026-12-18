import "server-only";
import { levelFromTotalXp, readAppearance, unlockCode, unlocksUpTo, type Appearance } from "@/engine";
import { getTotalXp, type DayContext } from "@/lib/missions/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Records every variant the user's current level has reached (§11.3). Rows are
 * only ever added, so a level that later drops keeps its unlocks. Safe to call
 * any number of times.
 */
export async function syncUnlocks(ctx: DayContext): Promise<void> {
  const reached = unlocksUpTo(levelFromTotalXp(await getTotalXp(ctx)).level).map(unlockCode);
  if (reached.length === 0) return;
  const admin = createAdminClient();
  const { data, error } = await admin.from("user_unlocks").select("unlock_code").eq("user_id", ctx.userId);
  if (error) throw new Error(`Couldn't read unlocks: ${error.message}`);
  const have = new Set(data.map((r) => r.unlock_code));
  const missing = reached.filter((code) => !have.has(code));
  if (missing.length === 0) return;
  const { error: insertError } = await admin
    .from("user_unlocks")
    .upsert(
      missing.map((unlock_code) => ({ user_id: ctx.userId, unlock_code })),
      { onConflict: "user_id,unlock_code", ignoreDuplicates: true },
    );
  if (insertError) throw new Error(`Couldn't save unlocks: ${insertError.message}`);
}

export interface UnlockState {
  appearance: Appearance;
  /** Unlock codes the user has (defaults not included). */
  unlocked: string[];
  /** Unlocks the user hasn't seen in Settings yet. */
  fresh: string[];
}

/** The user's chosen variants and unlocks, recording any newly reached ones first. */
export async function getUnlockState(ctx: DayContext): Promise<UnlockState> {
  await syncUnlocks(ctx);
  const [{ data: profile }, { data: rows }] = await Promise.all([
    ctx.supabase.from("profiles").select("theme_variants, unlocks_seen_at").eq("id", ctx.userId).single(),
    ctx.supabase.from("user_unlocks").select("unlock_code, unlocked_at"),
  ]);
  const seen = profile?.unlocks_seen_at ? Date.parse(profile.unlocks_seen_at) : -Infinity;
  const unlocks = rows ?? [];
  return {
    appearance: readAppearance(profile?.theme_variants),
    unlocked: unlocks.map((r) => r.unlock_code),
    fresh: unlocks.filter((r) => Date.parse(r.unlocked_at) > seen).map((r) => r.unlock_code),
  };
}

/** Just the chosen variants, for pages that only apply them. */
export async function getAppearance(ctx: DayContext): Promise<Appearance> {
  const { data } = await ctx.supabase.from("profiles").select("theme_variants").eq("id", ctx.userId).single();
  return readAppearance(data?.theme_variants);
}
