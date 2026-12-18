"use client";

import { useEffect } from "react";
import type { AccentId } from "@/engine";
import { ACCENT_COOKIE, ACCENT_COOKIE_OPTIONS } from "@/lib/appearance";

/** Applies the account's accent to <html>; null (signed out) goes back to the default. */
export function AccentApply({ accent }: { accent: AccentId | null }) {
  useEffect(() => {
    const root = document.documentElement;
    if (accent === null) {
      delete root.dataset.accent;
      document.cookie = `${ACCENT_COOKIE}=; path=/; max-age=0; samesite=lax`;
      return;
    }
    if (root.dataset.accent !== accent) root.dataset.accent = accent;
    if (!document.cookie.split("; ").includes(`${ACCENT_COOKIE}=${accent}`)) {
      document.cookie = `${ACCENT_COOKIE}=${accent}; path=/; max-age=${ACCENT_COOKIE_OPTIONS.maxAge}; samesite=lax`;
    }
  }, [accent]);
  return null;
}
