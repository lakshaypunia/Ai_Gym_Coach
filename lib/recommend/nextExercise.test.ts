import { describe, expect, it } from "vitest";
import { recommendNextExercise, targetRepsFor } from "./nextExercise";
import { EXERCISES, getExerciseById } from "@/lib/exercises/list";

const done = (exerciseId: string) => ({ exerciseId });

describe("recommendNextExercise", () => {
  it("never suggests the exercise just completed", () => {
    for (const exercise of EXERCISES) {
      const suggestion = recommendNextExercise({ justCompleted: done(exercise.id), history: [] });
      expect(suggestion.exerciseId).not.toBe(exercise.id);
    }
  });

  it("switches body region: after squats it suggests an upper-body exercise", () => {
    const suggestion = recommendNextExercise({ justCompleted: done("squat"), history: [] });
    expect(getExerciseById(suggestion.exerciseId)?.region).toBe("upper");
    expect(suggestion.exerciseId).toBe("bicep_curl"); // first upper exercise in list order
  });

  it("after an upper-body exercise it suggests a lower-body one", () => {
    const suggestion = recommendNextExercise({ justCompleted: done("bicep_curl"), history: [] });
    expect(getExerciseById(suggestion.exerciseId)?.region).toBe("lower");
  });

  it("prefers the least recently done exercise among equal candidates", () => {
    // After curls, both squat and lunge are lower body. Squat was done
    // recently, lunge never, so lunge wins.
    const history = [
      { exerciseId: "bicep_curl", totalReps: 12 },
      { exerciseId: "squat", totalReps: 10 },
    ];
    const suggestion = recommendNextExercise({ justCompleted: done("bicep_curl"), history });
    expect(suggestion.exerciseId).toBe("lunge");
  });

  it("prefers a different muscle group within the same region", () => {
    // Shoulder press -> lower body first; make both lower-body exercises
    // unavailable by passing a small custom list.
    const exercises = EXERCISES.filter((e) => e.region === "upper");
    const suggestion = recommendNextExercise({ justCompleted: done("shoulder_press"), history: [], exercises });
    expect(suggestion.exerciseId).not.toBe("lateral_raise"); // same muscle group (shoulders)
  });

  it("explains the choice", () => {
    const suggestion = recommendNextExercise({ justCompleted: done("squat"), history: [] });
    expect(suggestion.reason).toMatch(/legs/);
    expect(suggestion.source).toBe("rules");
  });
});

describe("targetRepsFor", () => {
  const squat = getExerciseById("squat")!;

  it("uses the default when the exercise was never done", () => {
    expect(targetRepsFor(squat, [])).toBe(squat.defaultTargetReps);
  });

  it("adds about 10% to the latest attempt, rounded", () => {
    expect(targetRepsFor(squat, [{ exerciseId: "squat", totalReps: 11 }])).toBe(12);
  });

  it("uses the most recent attempt (history is newest first)", () => {
    const history = [
      { exerciseId: "squat", totalReps: 20 },
      { exerciseId: "squat", totalReps: 8 },
    ];
    expect(targetRepsFor(squat, history)).toBe(22);
  });

  it("clamps to 5–25", () => {
    expect(targetRepsFor(squat, [{ exerciseId: "squat", totalReps: 2 }])).toBe(5);
    expect(targetRepsFor(squat, [{ exerciseId: "squat", totalReps: 40 }])).toBe(25);
  });
});

describe("gym equipment rule", () => {
  it("never suggests a gym exercise after a home exercise", () => {
    for (const exercise of EXERCISES.filter((e) => !e.requiresGym)) {
      const suggestion = recommendNextExercise({ justCompleted: done(exercise.id), history: [] });
      expect(getExerciseById(suggestion.exerciseId)?.requiresGym).toBe(false);
    }
  });

  it("can suggest gym exercises after a gym exercise", async () => {
    const { allowedNextExercises } = await import("./nextExercise");
    const allowed = allowedNextExercises("bench_press").map((e) => e.id);
    expect(allowed).toContain("deadlift");
    expect(allowed).toContain("squat");
    expect(allowed).not.toContain("bench_press");
    // After bench press (chest, upper) the first lower-body option is squat.
    expect(recommendNextExercise({ justCompleted: done("bench_press"), history: [] }).exerciseId).toBe("squat");
  });
});
