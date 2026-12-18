import { io } from "next/cache";
import { readAppearance } from "@/engine";
import { createClient } from "@/lib/supabase/server";
import { AccentApply } from "./AccentApply";

/**
 * Keeps <html data-accent> and its cookie in step with the account (§11.2), e.g.
 * on a new device or after a change in another tab. The script in <head> does
 * the first paint from the cookie; this corrects it once the account is read.
 */
export async function AccentSync() {
  // Session checks read the clock: keep this out of the prerendered shell.
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return <AccentApply accent={null} />;
  const { data } = await supabase.from("profiles").select("theme_variants").eq("id", userId).maybeSingle();
  return <AccentApply accent={data ? readAppearance(data.theme_variants).accent : null} />;
}
