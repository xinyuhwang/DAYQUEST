/**
 * The plan after the morning check-in (DESIGN.md §7.5): which work is deep,
 * how the recommendation splits for the missions actually planned, and how
 * many focus sessions it takes. What to move and in which order is the
 * user's call; nothing here decides it.
 */
import { SESSION_MINUTES } from "./capacity";
import type { Category, Difficulty } from "./types";

export type WorkKind = "deep" | "light";

/** Categories where a Hard mission counts as deep work. */
export const HARD_DEEP_CATEGORIES: readonly Category[] = ["research", "learning", "writing"];

/** Deep work: Deep Work missions, and Hard missions in Research, Learning or Writing. The rest is light work. */
export function workKind(m: { category: Category; difficulty: Difficulty }): WorkKind {
  return m.category === "deep_work" || (m.difficulty === "hard" && HARD_DEEP_CATEGORIES.includes(m.category))
    ? "deep"
    : "light";
}

export interface PlanSplit {
  /** Deep work minutes to show: the planned deep work, up to what focus supports. */
  deep: number;
  light: number;
  /** Deep-work minutes nobody planned, counted as light work instead. */
  toLight: number;
  /** Planned deep work beyond what focus supports. */
  deepOver: number;
}

/**
 * The deep-work share is a ceiling, not a quota (§7.3): low focus limits deep
 * work, not light work. Planned deep work below the ceiling frees the rest for
 * light work; light work never turns into deep work. With nothing planned
 * yet, the suggested split stands.
 */
export function adaptSplit(
  share: { deep: number; light: number },
  planned: { deep: number; light: number },
): PlanSplit {
  if (planned.deep + planned.light === 0) return { ...share, toLight: 0, deepOver: 0 };
  const deep = Math.min(share.deep, planned.deep);
  return {
    deep,
    light: share.light + (share.deep - deep),
    toLight: share.deep - deep,
    deepOver: Math.max(0, planned.deep - share.deep),
  };
}

/** 25-minute sessions in the recommendation, and how many of them are deep work. */
export function planSessions(split: { deep: number; light: number }) {
  const total = Math.floor((split.deep + split.light) / SESSION_MINUTES);
  const deep = Math.min(total, Math.round(split.deep / SESSION_MINUTES));
  return { total, deep, light: total - deep };
}
