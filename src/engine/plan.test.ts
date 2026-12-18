import { describe, expect, it } from "vitest";
import { adaptSplit, planSessions, workKind } from "./plan";

describe("workKind", () => {
  it("Deep Work missions are deep work", () => {
    expect(workKind({ category: "deep_work", difficulty: "easy" })).toBe("deep");
  });
  it("Hard Research, Learning and Writing missions are deep work", () => {
    expect(workKind({ category: "research", difficulty: "hard" })).toBe("deep");
    expect(workKind({ category: "learning", difficulty: "hard" })).toBe("deep");
    expect(workKind({ category: "writing", difficulty: "hard" })).toBe("deep");
  });
  it("everything else is light work", () => {
    expect(workKind({ category: "research", difficulty: "medium" })).toBe("light");
    expect(workKind({ category: "admin", difficulty: "hard" })).toBe("light");
    expect(workKind({ category: "wellness", difficulty: "hard" })).toBe("light");
  });
});

describe("adaptSplit", () => {
  const share = { deep: 134, light: 58 };
  it("keeps the suggested split before anything is planned", () => {
    expect(adaptSplit(share, { deep: 0, light: 0 })).toEqual({
      deep: 134,
      light: 58,
      toLight: 0,
      deepOver: 0,
    });
  });
  it("with no deep work planned, all of it becomes light work", () => {
    expect(adaptSplit(share, { deep: 0, light: 90 })).toEqual({
      deep: 0,
      light: 192,
      toLight: 134,
      deepOver: 0,
    });
  });
  it("planned deep work below the ceiling frees the rest", () => {
    expect(adaptSplit(share, { deep: 60, light: 30 })).toEqual({
      deep: 60,
      light: 132,
      toLight: 74,
      deepOver: 0,
    });
  });
  it("deep work past the ceiling is flagged, never taken from light work", () => {
    expect(adaptSplit(share, { deep: 180, light: 0 })).toEqual({
      deep: 134,
      light: 58,
      toLight: 0,
      deepOver: 46,
    });
  });
});

describe("planSessions", () => {
  it("counts 25-minute sessions and how many are deep", () => {
    expect(planSessions({ deep: 134, light: 58 })).toEqual({
      total: 7,
      deep: 5,
      light: 2,
    });
    expect(planSessions({ deep: 0, light: 163 })).toEqual({
      total: 6,
      deep: 0,
      light: 6,
    });
    expect(planSessions({ deep: 20, light: 0 })).toEqual({
      total: 0,
      deep: 0,
      light: 0,
    });
  });
});
