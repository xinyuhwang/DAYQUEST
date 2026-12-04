import { describe, expect, it } from "vitest";
import { buildRecap, defaultRecapMonth, recapMonths, recapRange, type RecapInput, type RecapMission } from "./recap";

const mission = (day: string, over: Partial<RecapMission> = {}): RecapMission => ({
  title: `Mission ${day}`,
  category: "research",
  importance: "normal",
  difficulty: "medium",
  estimatedMinutes: 30,
  day,
  ...over,
});

const base: RecapInput = {
  month: "2026-11",
  start: "2026-11-01",
  end: "2026-11-30",
  missions: [],
  sessions: [],
  checkins: [],
  xpBefore: 0,
  xpEarned: 0,
};

describe("buildRecap", () => {
  it("an empty month is quiet, with no highlights", () => {
    const r = buildRecap(base);
    expect(r).toMatchObject({ missionsCompleted: 0, focusMinutes: 0, daysShowedUp: 0, daysCounted: 30, tone: "quiet", longestRun: 0 });
    expect(r.highlights).toEqual({ hardest: null, bestWeek: null, mostFocusedDay: null, lowEnergyDays: 0 });
    expect(r.categories).toEqual([]);
  });

  it("counts missions, focus, XP and levels", () => {
    const r = buildRecap({
      ...base,
      missions: [mission("2026-11-02"), mission("2026-11-03", { category: "wellness" })],
      sessions: [{ day: "2026-11-02", focusedMinutes: 25.4, category: "research" }],
      xpBefore: 90,
      xpEarned: 40,
    });
    expect(r).toMatchObject({ missionsCompleted: 2, focusMinutes: 25, xpEarned: 40, levelStart: 1, levelEnd: 2, tone: "small" });
  });

  it("ignores data outside the counted range", () => {
    const r = buildRecap({
      ...base,
      start: "2026-11-10",
      missions: [mission("2026-11-09"), mission("2026-12-01"), mission("2026-11-10")],
      checkins: [{ day: "2026-11-05", energy: 3 }],
    });
    expect(r.missionsCompleted).toBe(1);
    expect(r.daysShowedUp).toBe(1);
    expect(r.daysCounted).toBe(21);
  });

  it("days showed up count check-ins, missions and focus once per day", () => {
    const r = buildRecap({
      ...base,
      missions: [mission("2026-11-02"), mission("2026-11-02")],
      sessions: [{ day: "2026-11-03", focusedMinutes: 25, category: "research" }, { day: "2026-11-05", focusedMinutes: 0, category: "research" }],
      checkins: [{ day: "2026-11-02", energy: 3 }, { day: "2026-11-04", energy: 3 }],
    });
    expect(r.daysShowedUp).toBe(3);
  });

  it("splits the month into weeks of 1–7, 8–14, … and picks the best one", () => {
    const r = buildRecap({
      ...base,
      missions: [mission("2026-11-01"), mission("2026-11-09"), mission("2026-11-10"), mission("2026-11-30")],
      sessions: [{ day: "2026-11-09", focusedMinutes: 50, category: "research" }],
    });
    expect(r.weeks.map((w) => [w.number, w.start, w.end, w.missions, w.focusMinutes])).toEqual([
      [1, "2026-11-01", "2026-11-07", 1, 0],
      [2, "2026-11-08", "2026-11-14", 2, 50],
      [3, "2026-11-15", "2026-11-21", 0, 0],
      [4, "2026-11-22", "2026-11-28", 0, 0],
      [5, "2026-11-29", "2026-11-30", 1, 0],
    ]);
    expect(r.highlights.bestWeek?.number).toBe(2);
  });

  it("no best week when only one week is counted", () => {
    const r = buildRecap({ ...base, start: "2026-11-29", missions: [mission("2026-11-29")] });
    expect(r.weeks).toHaveLength(1);
    expect(r.highlights.bestWeek).toBeNull();
  });

  it("the hardest mission is the one worth the most XP, ties to the longer one", () => {
    const r = buildRecap({
      ...base,
      missions: [
        mission("2026-11-02", { title: "Hard normal", difficulty: "hard" }),
        mission("2026-11-03", { title: "Hard critical", difficulty: "hard", importance: "critical", estimatedMinutes: 30 }),
        mission("2026-11-04", { title: "Hard critical, longer", difficulty: "hard", importance: "critical", estimatedMinutes: 90 }),
        mission("2026-11-05", { title: "Quick", difficulty: "hard", importance: "critical", estimatedMinutes: 10 }),
      ],
    });
    expect(r.highlights.hardest).toMatchObject({ title: "Hard critical, longer", xp: 52 });
  });

  it("most focused day and low-energy days that still had progress", () => {
    const r = buildRecap({
      ...base,
      missions: [mission("2026-11-02")],
      sessions: [
        { day: "2026-11-03", focusedMinutes: 30, category: "research" },
        { day: "2026-11-03", focusedMinutes: 30, category: "learning" },
        { day: "2026-11-04", focusedMinutes: 50, category: "research" },
      ],
      checkins: [
        { day: "2026-11-02", energy: 2 },
        { day: "2026-11-03", energy: 1 },
        { day: "2026-11-06", energy: 1 }, // checked in, but nothing done
        { day: "2026-11-04", energy: 4 },
      ],
    });
    expect(r.highlights.mostFocusedDay).toEqual({ day: "2026-11-03", minutes: 60 });
    expect(r.highlights.lowEnergyDays).toBe(2);
  });

  it("categories list missions, estimates and measured focus, most missions first", () => {
    const r = buildRecap({
      ...base,
      missions: [mission("2026-11-02", { category: "learning" }), mission("2026-11-03"), mission("2026-11-04", { estimatedMinutes: 60 })],
      sessions: [{ day: "2026-11-02", focusedMinutes: 20, category: "wellness" }],
    });
    expect(r.categories).toEqual([
      { category: "research", missions: 2, estimatedMinutes: 90, focusMinutes: 0 },
      { category: "learning", missions: 1, estimatedMinutes: 30, focusMinutes: 0 },
      { category: "wellness", missions: 0, estimatedMinutes: 0, focusMinutes: 20 },
    ]);
  });

  it("longest run of mission days", () => {
    const days = ["2026-11-01", "2026-11-02", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-08"];
    expect(buildRecap({ ...base, missions: days.map((d) => mission(d)) }).longestRun).toBe(3);
  });

  it("ten or more missions is a full month", () => {
    const missions = Array.from({ length: 10 }, (_, i) => mission(`2026-11-${String(i + 1).padStart(2, "0")}`));
    expect(buildRecap({ ...base, missions }).tone).toBe("full");
  });
});

describe("recap months", () => {
  it("lists months from signup to now", () => {
    expect(recapMonths("2026-10-20", "2027-01-03")).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"]);
  });
  it("opens last month once it's over, if the user had joined", () => {
    expect(defaultRecapMonth("2026-11-17", "2026-12-04")).toBe("2026-11");
    expect(defaultRecapMonth("2026-12-02", "2026-12-04")).toBe("2026-12");
    expect(defaultRecapMonth("2026-12-02", "2027-01-01")).toBe("2026-12");
  });
  it("clips the range to signup and today", () => {
    expect(recapRange("2026-11", "2026-11-17", "2026-12-04")).toEqual({ start: "2026-11-17", end: "2026-11-30" });
    expect(recapRange("2026-12", "2026-11-17", "2026-12-04")).toEqual({ start: "2026-12-01", end: "2026-12-04" });
    expect(recapRange("2027-02", "2026-11-17", "2027-03-01")).toEqual({ start: "2027-02-01", end: "2027-02-28" });
  });
});
