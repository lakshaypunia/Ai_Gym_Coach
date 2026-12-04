import { describe, expect, it } from "vitest";
import { fallbackPlan, fallbackSummary } from "./fallbacks";
import { buildPlanPrompt } from "./buildPlanPrompt";
import type { SessionStats } from "./types";

const session = (exerciseName: string, totalReps: number, violations = 0): SessionStats => ({
  exerciseId: exerciseName.toLowerCase(),
  exerciseName,
  totalReps,
  durationSec: 60,
  formViolations: violations ? [{ ruleId: "r", message: "Push your knees out", count: violations }] : [],
});

describe("fallbackPlan", () => {
  it("suggests a starter session with no history", () => {
    expect(fallbackPlan([])).toMatch(/starter session/);
  });

  it("uses the most recent session (history is newest first)", () => {
    const plan = fallbackPlan([session("Squat", 14), session("Push-up", 6)]);
    expect(plan).toContain("Squat");
    expect(plan).toContain("14");
    expect(plan).not.toContain("Push-up");
  });
});

describe("fallbackSummary", () => {
  it("praises clean form", () => {
    expect(fallbackSummary(session("Squat", 10))).toMatch(/clean form/);
  });

  it("names the most frequent fault", () => {
    expect(fallbackSummary(session("Squat", 10, 3))).toMatch(/push your knees out/);
  });
});

describe("buildPlanPrompt", () => {
  it("lists every exercise, including the new ones", () => {
    const prompt = buildPlanPrompt([]);
    for (const name of ["bicep curl", "squat", "push-up", "lunge", "shoulder press", "lateral raise", "barbell deadlift (gym)", "tricep pushdown (gym)"]) {
      expect(prompt).toContain(name);
    }
  });
});
