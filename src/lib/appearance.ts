import { ACCENTS, type AccentId } from "@/engine";

/**
 * The accent is applied as `data-accent` on <html> (§11.2). The account holds
 * the choice; this cookie mirrors it so a tiny script in <head> can set the
 * attribute before the first paint, without making every page wait on the
 * database. It holds only an accent id, so it isn't httpOnly.
 */
export const ACCENT_COOKIE = "dq-accent";

export const ACCENT_COOKIE_OPTIONS = { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365, httpOnly: false } as const;

const ACCENT_IDS = ACCENTS.map((a) => a.id);

export const isAccentId = (v: unknown): v is AccentId => typeof v === "string" && (ACCENT_IDS as string[]).includes(v);

/** Runs before paint: copies a known accent id from the cookie onto <html>. */
export const ACCENT_BOOT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${ACCENT_COOKIE}=([a-z]+)/);if(m&&${JSON.stringify(ACCENT_IDS)}.indexOf(m[1])>-1)document.documentElement.dataset.accent=m[1];}catch(e){}})();`;
