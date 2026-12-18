import { describe, expect, it } from "vitest";
import { setupStepFor } from "./steps";

const base = { requested: undefined, checkedIn: false, hasUnfinished: false };

describe("setupStepFor", () => {
  it("starts with review when something is unfinished, else plan", () => {
    expect(setupStepFor({ ...base, hasUnfinished: true })).toBe("review");
    expect(setupStepFor(base)).toBe("plan");
  });
  it("shows the normal page only once checked in", () => {
    expect(setupStepFor({ ...base, checkedIn: true })).toBeNull();
  });
  it("an explicit step wins", () => {
    expect(setupStepFor({ ...base, requested: "checkin" })).toBe("checkin");
    expect(setupStepFor({ ...base, checkedIn: true, requested: "suggest" })).toBe("suggest");
  });
  it("falls forward when a step doesn't apply", () => {
    expect(setupStepFor({ ...base, requested: "review" })).toBe("plan");
    expect(setupStepFor({ ...base, requested: "suggest" })).toBe("checkin");
  });
  it("ignores unknown steps", () => {
    expect(setupStepFor({ ...base, requested: "nope", checkedIn: true })).toBeNull();
    expect(setupStepFor({ ...base, requested: "nope" })).toBe("plan");
  });
});
