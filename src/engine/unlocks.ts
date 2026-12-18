/**
 * Unlockable theme variants (docs/DESIGN.md §11.3). Each variant unlocks at a
 * level; level 1 means it's the free default. Unlocks are kept once reached, so
 * a reversal that lowers the level never takes one away (the server records
 * them in `user_unlocks`).
 */

export type VariantKind = "accent" | "timer";

/** `color` is the Minimal theme's --accent for the swatch; globals.css must match (contrast test checks). */
export const ACCENTS = [
  { id: "indigo", name: "Indigo", level: 1, color: "#4f46e5" },
  { id: "sunlight", name: "Sunlight", level: 3, color: "#e8c869" },
  { id: "ocean", name: "Ocean", level: 6, color: "#0b6a94" },
  { id: "rose", name: "Rose", level: 9, color: "#be2f62" },
  { id: "amber", name: "Amber", level: 12, color: "#a85208" },
] as const;

export const TIMER_SKINS = [
  { id: "ring", name: "Ring", level: 1 },
  { id: "bar", name: "Minimal bar", level: 4 },
  { id: "flip", name: "Flip clock", level: 8 },
  { id: "hourglass", name: "Hourglass", level: 13 },
] as const;

export type AccentId = (typeof ACCENTS)[number]["id"];
export type TimerSkinId = (typeof TIMER_SKINS)[number]["id"];

export interface Variant {
  kind: VariantKind;
  id: string;
  name: string;
  level: number;
}

export const VARIANTS: readonly Variant[] = [
  ...ACCENTS.map(({ id, name, level }) => ({ kind: "accent" as const, id, name, level })),
  ...TIMER_SKINS.map((v) => ({ kind: "timer" as const, ...v })),
];

/** The code stored in `user_unlocks.unlock_code`, e.g. "accent:sunlight". */
export const unlockCode = (v: Pick<Variant, "kind" | "id">) => `${v.kind}:${v.id}`;

export function findVariant(kind: string, id: string): Variant | undefined {
  return VARIANTS.find((v) => v.kind === kind && v.id === id);
}

export const isDefaultVariant = (v: Variant) => v.level <= 1;

/** Non-default variants a user at `level` has reached. */
export function unlocksUpTo(level: number): Variant[] {
  return VARIANTS.filter((v) => !isDefaultVariant(v) && v.level <= level);
}

/** Variants first reached when going from level `from` to level `to`. */
export function unlocksBetween(from: number, to: number): Variant[] {
  return VARIANTS.filter((v) => !isDefaultVariant(v) && v.level > from && v.level <= to);
}

/** "Sunlight accent", "Flip clock timer". */
export function variantLabel(v: Variant): string {
  return `${v.name} ${v.kind === "accent" ? "accent" : "timer"}`;
}

export interface Appearance {
  accent: AccentId;
  timer: TimerSkinId;
}

export const DEFAULT_APPEARANCE: Appearance = { accent: "indigo", timer: "ring" };

/** Reads `profiles.theme_variants`, falling back to the default for anything unknown. */
export function readAppearance(stored: unknown): Appearance {
  const s = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
  const accent = ACCENTS.find((a) => a.id === s.accent)?.id ?? DEFAULT_APPEARANCE.accent;
  const timer = TIMER_SKINS.find((t) => t.id === s.timer)?.id ?? DEFAULT_APPEARANCE.timer;
  return { accent, timer };
}
