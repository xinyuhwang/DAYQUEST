"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { findVariant, isDefaultVariant, readAppearance, unlockCode } from "@/engine";
import { ACCENT_COOKIE, ACCENT_COOKIE_OPTIONS } from "@/lib/appearance";
import { getDayContext } from "@/lib/missions/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncUnlocks } from "@/lib/unlocks/server";

/** Picks an accent or timer skin (§11.3). Only unlocked variants are accepted. */
export async function chooseVariant(kind: string, id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const variant = findVariant(kind, id);
  if (!variant) return { ok: false, error: "That option doesn't exist." };

  const ctx = await getDayContext();
  if (!isDefaultVariant(variant)) {
    await syncUnlocks(ctx);
    const { data } = await ctx.supabase
      .from("user_unlocks")
      .select("unlock_code")
      .eq("unlock_code", unlockCode(variant))
      .maybeSingle();
    if (!data) return { ok: false, error: `${variant.name} unlocks at level ${variant.level}.` };
  }

  const { data: profile } = await ctx.supabase.from("profiles").select("theme_variants").eq("id", ctx.userId).single();
  const next = { ...readAppearance(profile?.theme_variants), [variant.kind]: variant.id };
  const { error } = await createAdminClient().from("profiles").update({ theme_variants: next }).eq("id", ctx.userId);
  if (error) {
    console.error(`Appearance write failed: ${error.message}`);
    return { ok: false, error: "Couldn't save that. Please try again." };
  }
  if (variant.kind === "accent") (await cookies()).set(ACCENT_COOKIE, variant.id, ACCENT_COOKIE_OPTIONS);
  refresh();
  return { ok: true };
}

/** Opening Settings clears the "new unlocks" dot. */
export async function markUnlocksSeen(): Promise<void> {
  const ctx = await getDayContext();
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ unlocks_seen_at: new Date().toISOString() })
    .eq("id", ctx.userId);
  if (error) console.error(`Couldn't mark unlocks seen: ${error.message}`);
}
