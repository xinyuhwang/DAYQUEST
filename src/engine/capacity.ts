/**
 * Daily capacity (docs/DESIGN.md §7). Energy and focus change how much work is
 * recommended, never how much XP finished work earns.
 *
 * The multipliers are product heuristics, to be calibrated with real data.
 */
import type { Category, Rating } from "./types";

export const ENERGY_MULTIPLIER: Record<Rating, number> = {
  1: 0.55,
  2: 0.7,
  3: 0.85,
  4: 1.0,
  5: 1.1,
};

export const FOCUS_MULTIPLIER: Record<Rating, number> = {
  1: 0.8,
  2: 0.9,
  3: 1.0,
  4: 1.05,
  5: 1.1,
};

/** Share of the recommended workload suited to deep work, by focus rating. */
export const DEEP_WORK_SHARE: Record<Rating, number> = {
  1: 0.4,
  2: 0.55,
  3: 0.7,
  4: 0.75,
  5: 0.8,
};

/** Recommended workload is this fraction of capacity; the rest is buffer. */
export const RECOMMENDED_FRACTION = 0.8;

/** Standard focus-session length used to express workload in sessions. */
export const SESSION_MINUTES = 25;

export interface CapacityInput {
  /** Focus minutes the user says they have available. */
  availableMinutes: number;
  energy: Rating;
  focus: Rating;
}

export interface CapacityResult {
  /** min(T, T × E × F) */
  capacityMinutes: number;
  /** capacity × 0.8 */
  recommendedMinutes: number;
  deepWorkMinutes: number;
  lightWorkMinutes: number;
  bufferMinutes: number;
  /**
   * Available time not counted as capacity because energy or focus is below
   * par (available − capacity). With it, deep + light + buffer + set aside = available.
   */
  setAsideMinutes: number;
  /** Whole 25-minute sessions that fit in the recommended workload. */
  focusSessions: number;
}

export function calculateCapacity({ availableMinutes, energy, focus }: CapacityInput): CapacityResult {
  const t = Math.max(0, availableMinutes);
  const capacityMinutes = Math.round(
    Math.min(t, t * ENERGY_MULTIPLIER[energy] * FOCUS_MULTIPLIER[focus]),
  );
  const recommendedMinutes = Math.round(capacityMinutes * RECOMMENDED_FRACTION);
  const deepWorkMinutes = Math.round(recommendedMinutes * DEEP_WORK_SHARE[focus]);
  return {
    capacityMinutes,
    recommendedMinutes,
    deepWorkMinutes,
    lightWorkMinutes: recommendedMinutes - deepWorkMinutes,
    bufferMinutes: capacityMinutes - recommendedMinutes,
    setAsideMinutes: t - capacityMinutes,
    focusSessions: Math.floor(recommendedMinutes / SESSION_MINUTES),
  };
}

/** The ratings that lower capacity below the time available (multiplier under 1). */
export function capacityLimiters(energy: Rating, focus: Rating): ("energy" | "focus")[] {
  const limits: ("energy" | "focus")[] = [];
  if (ENERGY_MULTIPLIER[energy] < 1) limits.push("energy");
  if (FOCUS_MULTIPLIER[focus] < 1) limits.push("focus");
  return limits;
}

export interface LoadCheck {
  overloaded: boolean;
  /** Planned minutes beyond the recommendation (0 when not overloaded). */
  overByMinutes: number;
}

export function checkLoad(plannedMinutes: number, recommendedMinutes: number): LoadCheck {
  const over = Math.max(0, plannedMinutes - recommendedMinutes);
  return { overloaded: over > 0, overByMinutes: over };
}

/** Which part of the plan a mission's time comes out of: Deep Work missions are deep work, the rest light work. */
export type WorkKind = "deep" | "light";
export const workKind = (category: Category): WorkKind => (category === "deep_work" ? "deep" : "light");

export interface SegmentUsage {
  size: number;
  used: number;
  left: number;
}

export interface CapacitySplit {
  deep: SegmentUsage;
  light: SegmentUsage;
  buffer: SegmentUsage;
  /** Deep work beyond its share, taken from light work's free time (and the reverse). */
  deepIntoLight: number;
  lightIntoDeep: number;
  /** Used minutes beyond deep + light + buffer. */
  pastCapacity: number;
}

/**
 * Takes each kind's used minutes out of its own segment first. When one runs
 * out, the rest comes from the other kind's free time, then from the buffer:
 * the recommendation is one pool of time, split into suggested shares.
 */
export function splitUsage(
  sizes: { deep: number; light: number; buffer: number },
  used: { deep: number; light: number },
): CapacitySplit {
  let deepOver = Math.max(0, used.deep - sizes.deep);
  let lightOver = Math.max(0, used.light - sizes.light);
  let deepUsed = Math.min(sizes.deep, Math.max(0, used.deep));
  let lightUsed = Math.min(sizes.light, Math.max(0, used.light));
  const deepIntoLight = Math.min(sizes.light - lightUsed, deepOver);
  const lightIntoDeep = Math.min(sizes.deep - deepUsed, lightOver);
  deepOver -= deepIntoLight;
  lightOver -= lightIntoDeep;
  lightUsed += deepIntoLight;
  deepUsed += lightIntoDeep;
  const rest = deepOver + lightOver;
  const bufferUsed = Math.min(sizes.buffer, rest);
  const seg = (size: number, u: number): SegmentUsage => ({ size, used: u, left: size - u });
  return {
    deep: seg(sizes.deep, deepUsed),
    light: seg(sizes.light, lightUsed),
    buffer: seg(sizes.buffer, bufferUsed),
    deepIntoLight,
    lightIntoDeep,
    pastCapacity: rest - bufferUsed,
  };
}

/** Missions done since the latest check-in, against what that check-in recommended. */
export function capacityUsage(usedMinutes: number, recommendedMinutes: number) {
  const used = Math.max(0, usedMinutes);
  return {
    usedMinutes: used,
    /** Recommended minutes not used yet: what the rest of today's missions should fit in. */
    leftMinutes: Math.max(0, recommendedMinutes - used),
    overMinutes: Math.max(0, used - recommendedMinutes),
  };
}
