/** The morning setup (DESIGN.md §3): review → plan → check in → your plan. */
export const SETUP_STEPS = ["review", "plan", "checkin", "suggest"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

export const SETUP_STEP_LABEL: Record<SetupStep, string> = {
  review: "Review",
  plan: "Plan",
  checkin: "Check in",
  suggest: "Your plan",
};

export const isSetupStep = (v: unknown): v is SetupStep =>
  typeof v === "string" && (SETUP_STEPS as readonly string[]).includes(v);

/**
 * Which setup step Today shows, or null for the normal Today page. The setup
 * is required: until today's check-in, Today is the setup.
 * - An explicit `?step=` wins (that's how the flow moves).
 * - Otherwise, before the check-in: review if anything is unfinished, else plan.
 */
export function setupStepFor({
  requested,
  checkedIn,
  hasUnfinished,
}: {
  requested: unknown;
  checkedIn: boolean;
  hasUnfinished: boolean;
}): SetupStep | null {
  if (isSetupStep(requested)) {
    if (requested === "suggest") return checkedIn ? "suggest" : "checkin";
    if (requested === "review" && !hasUnfinished) return "plan";
    return requested;
  }
  if (checkedIn) return null;
  return hasUnfinished ? "review" : "plan";
}
