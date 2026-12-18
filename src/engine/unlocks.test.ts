import { describe, expect, it } from "vitest";
import { findVariant, readAppearance, unlockCode, unlocksBetween, unlocksUpTo, variantLabel, VARIANTS } from "./unlocks";

describe("unlock catalog (§11.3)", () => {
  it("unlocks accents at 3, 6, 9, 12 and timer skins at 4, 8, 13", () => {
    const levels = (kind: string) => VARIANTS.filter((v) => v.kind === kind && v.level > 1).map((v) => v.level);
    expect(levels("accent")).toEqual([3, 6, 9, 12]);
    expect(levels("timer")).toEqual([4, 8, 13]);
  });

  it("has exactly one default per kind", () => {
    expect(VARIANTS.filter((v) => v.level === 1).map(unlockCode)).toEqual(["accent:indigo", "timer:ring"]);
  });
});

describe("unlocksUpTo", () => {
  it("returns nothing at level 1 and leaves out defaults", () => {
    expect(unlocksUpTo(1)).toEqual([]);
    expect(unlocksUpTo(4).map(unlockCode)).toEqual(["accent:sunlight", "timer:bar"]);
  });

  it("returns everything from level 13 on", () => {
    expect(unlocksUpTo(13)).toHaveLength(7);
    expect(unlocksUpTo(40)).toHaveLength(7);
  });
});

describe("unlocksBetween", () => {
  it("returns what a level-up newly reaches", () => {
    expect(unlocksBetween(2, 3).map(variantLabel)).toEqual(["Sunlight accent"]);
    expect(unlocksBetween(3, 4).map(variantLabel)).toEqual(["Minimal bar timer"]);
    expect(unlocksBetween(4, 5)).toEqual([]);
  });

  it("covers a jump over several levels", () => {
    expect(unlocksBetween(1, 8).map(unlockCode)).toEqual(["accent:sunlight", "accent:ocean", "timer:bar", "timer:flip"]);
  });

  it("returns nothing when the level goes down", () => {
    expect(unlocksBetween(6, 2)).toEqual([]);
  });
});

describe("readAppearance", () => {
  it("falls back to the defaults", () => {
    expect(readAppearance(null)).toEqual({ accent: "indigo", timer: "ring" });
    expect(readAppearance({})).toEqual({ accent: "indigo", timer: "ring" });
    expect(readAppearance({ accent: "neon", timer: 3 })).toEqual({ accent: "indigo", timer: "ring" });
  });

  it("keeps known choices", () => {
    expect(readAppearance({ accent: "ocean", timer: "flip" })).toEqual({ accent: "ocean", timer: "flip" });
  });
});

describe("findVariant", () => {
  it("finds by kind and id only", () => {
    expect(findVariant("accent", "rose")?.level).toBe(9);
    expect(findVariant("timer", "rose")).toBeUndefined();
  });
});
