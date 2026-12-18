/**
 * WCAG AA contrast check for every theme's text/background pairs
 * (docs/DESIGN.md §11.2). Reads the tokens straight from globals.css so the
 * check can't drift from what ships.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACCENTS } from "@/engine/unlocks";

const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

function tokensIn(selector: string): Record<string, string> {
  const escaped = selector.replace(/[[\]]/g, "\\$&");
  const block = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!block) throw new Error(`${selector} not found in globals.css`);
  return Object.fromEntries(
    [...block[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]),
  );
}

const themeTokens = (theme: string) => tokensIn(`:root[data-theme="${theme}"]`);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** [text token, background token] pairs that appear in the UI. */
const TEXT_PAIRS: [string, string][] = [
  ["ink", "canvas"],
  ["ink", "surface"],
  ["ink", "surface-2"],
  ["ink-muted", "canvas"],
  ["ink-muted", "surface"],
  ["ink-muted", "surface-2"],
  ["accent-ink", "canvas"],
  ["accent-ink", "surface"],
  ["accent-ink", "accent-soft"],
  ["on-accent", "accent"],
  ["xp", "surface"],
  ["xp", "xp-soft"],
  ["warn", "warn-soft"],
];

const THEMES = ["minimal"];

describe.each(THEMES)("theme %s", (theme) => {
  const tokens = themeTokens(theme);

  it.each(TEXT_PAIRS)("%s on %s meets WCAG AA (4.5:1)", (fg, bg) => {
    expect(tokens[fg], `missing --${fg}`).toBeDefined();
    expect(tokens[bg], `missing --${bg}`).toBeDefined();
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

/** Accent variants (§11.3) replace only the accent tokens; every pair that uses them must still pass. */
const ACCENT_VARIANTS = ACCENTS.filter((a) => a.level > 1).map((a) => a.id);
const ACCENT_PAIRS = TEXT_PAIRS.filter(([fg, bg]) => fg.includes("accent") || bg.includes("accent"));

describe.each(THEMES)("theme %s accent variants", (theme) => {
  describe.each(ACCENT_VARIANTS)("%s", (accent) => {
    const tokens = { ...themeTokens(theme), ...tokensIn(`:root[data-theme="${theme}"][data-accent="${accent}"]`) };

    it.each(ACCENT_PAIRS)("%s on %s meets WCAG AA (4.5:1)", (fg, bg) => {
      expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
    });
  });
});

describe("accent swatches", () => {
  it.each(ACCENTS.map((a) => [a.id, a.color] as const))("%s swatch matches --accent in globals.css", (id, color) => {
    const tokens = id === "indigo" ? themeTokens("minimal") : tokensIn(`:root[data-theme="minimal"][data-accent="${id}"]`);
    expect(tokens.accent.toLowerCase()).toBe(color);
  });
});
