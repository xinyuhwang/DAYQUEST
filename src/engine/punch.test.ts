import { describe, expect, it } from "vitest";
import { daysBetween, daysToNextRunBonus, runEndingAt } from "./punch";
import { qualifyingDailyBonuses, type DayProgress } from "./xp";

describe("runEndingAt", () => {
  const days = new Set(["2026-11-17", "2026-11-18", "2026-11-19", "2026-11-21", "2026-11-22"]);

  it("counts consecutive days back from the end", () => {
    expect(runEndingAt(days, "2026-11-19")).toBe(3);
    expect(runEndingAt(days, "2026-11-22")).toBe(2);
  });

  it("is 0 when the end day has nothing", () => {
    expect(runEndingAt(days, "2026-11-20")).toBe(0);
  });

  it("runs across a month boundary", () => {
    expect(runEndingAt(new Set(["2026-11-30", "2026-12-01"]), "2026-12-01")).toBe(2);
  });
});

describe("daysToNextRunBonus", () => {
  it("counts down to the next multiple of 5", () => {
    expect(daysToNextRunBonus(0)).toBe(5);
    expect(daysToNextRunBonus(3)).toBe(2);
    expect(daysToNextRunBonus(5)).toBe(5);
    expect(daysToNextRunBonus(7)).toBe(3);
  });
});

describe("daysBetween", () => {
  it("lists every day inclusive", () => {
    expect(daysBetween("2026-11-29", "2026-12-02")).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(daysBetween("2026-11-22", "2026-11-21")).toEqual([]);
  });
});

describe("five-day run bonus", () => {
  const day: DayProgress = {
    criticalPlanned: 0,
    criticalCompleted: 0,
    earnedXp: 0,
    xpTarget: 0,
    completedFocusSessions: 0,
    reflectionDone: false,
  };
  const qualifies = (missionRun: number) => qualifyingDailyBonuses({ ...day, missionRun }).includes("five_day_run");

  it("is earned on the 5th, 10th, 15th… day of a run", () => {
    expect([1, 2, 3, 4].map(qualifies)).toEqual([false, false, false, false]);
    expect(qualifies(5)).toBe(true);
    expect(qualifies(6)).toBe(false);
    expect(qualifies(10)).toBe(true);
  });

  it("isn't earned without a completed mission today", () => {
    expect(qualifies(0)).toBe(false);
  });
});
