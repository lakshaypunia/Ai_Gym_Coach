import { describe, expect, it } from "vitest";
import { parseSuggestion } from "./parseSuggestion";
import { EXERCISES } from "@/lib/exercises/list";

describe("parseSuggestion", () => {
  const valid = { exerciseId: "squat", targetReps: 12, reason: "Switch to legs." };

  it("accepts a valid reply, as JSON text or object", () => {
    expect(parseSuggestion(JSON.stringify(valid), EXERCISES)).toEqual({
      exerciseId: "squat",
      exerciseName: "Squat",
      targetReps: 12,
      reason: "Switch to legs.",
      source: "ai",
    });
    expect(parseSuggestion(valid, EXERCISES)?.exerciseId).toBe("squat");
  });

  it("rejects unknown or excluded exercise ids", () => {
    expect(parseSuggestion({ ...valid, exerciseId: "burpee" }, EXERCISES)).toBeNull();
    expect(parseSuggestion(valid, EXERCISES, "squat")).toBeNull();
  });

  it("rejects out-of-range or non-integer reps", () => {
    expect(parseSuggestion({ ...valid, targetReps: 2 }, EXERCISES)).toBeNull();
    expect(parseSuggestion({ ...valid, targetReps: 31 }, EXERCISES)).toBeNull();
    expect(parseSuggestion({ ...valid, targetReps: 10.5 }, EXERCISES)).toBeNull();
    expect(parseSuggestion({ ...valid, targetReps: "12" }, EXERCISES)).toBeNull();
  });

  it("rejects missing, empty or overlong reasons", () => {
    expect(parseSuggestion({ exerciseId: "squat", targetReps: 12 }, EXERCISES)).toBeNull();
    expect(parseSuggestion({ ...valid, reason: "   " }, EXERCISES)).toBeNull();
    expect(parseSuggestion({ ...valid, reason: "x".repeat(201) }, EXERCISES)).toBeNull();
  });

  it("rejects invalid JSON and non-objects", () => {
    expect(parseSuggestion("not json", EXERCISES)).toBeNull();
    expect(parseSuggestion(null, EXERCISES)).toBeNull();
    expect(parseSuggestion(42, EXERCISES)).toBeNull();
  });
});

describe("parseSuggestion with the allowed list", () => {
  it("rejects a gym exercise when only home exercises are allowed", async () => {
    const { allowedNextExercises } = await import("./nextExercise");
    const allowed = allowedNextExercises("squat");
    expect(parseSuggestion({ exerciseId: "bench_press", targetReps: 8, reason: "Chest day." }, allowed)).toBeNull();
    expect(parseSuggestion({ exerciseId: "pushup", targetReps: 10, reason: "Chest next." }, allowed)?.exerciseId).toBe("pushup");
  });
});
