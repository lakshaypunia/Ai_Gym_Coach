import { describe, expect, it } from "vitest";
import { EXERCISE_CONFIGS, POSE_LANDMARKS as L } from "./configs";
import { FeedbackEngine } from "./feedback";
import { RepCounterFsm } from "./fsm";
import { computePrimaryAngle, isInWorkingPosition, isPrimaryVisible } from "./primary";
import { EXERCISES } from "./list";
import type { ExerciseConfig } from "./types";
import type { Landmark, PoseFrame } from "@/types/pose";

type Points = Record<number, [number, number]>;

function frame(points: Points, timestampMs = 0): PoseFrame {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  for (const [index, [x, y]] of Object.entries(points)) landmarks[Number(index)] = { x, y, z: 0, visibility: 1 };
  return { landmarks, timestampMs };
}

/** Runs frames through the same steps WorkoutSession uses and returns the rep count. */
function countReps(config: ExerciseConfig, poses: Points[]): number {
  const fsm = new RepCounterFsm(config.downThresholdDeg, config.upThresholdDeg);
  let reps = 0;
  poses.forEach((points, i) => {
    const f = frame(points, i * 500);
    const angle = computePrimaryAngle(config, f);
    if (angle === null) return;
    const ok = isPrimaryVisible(config, f) && isInWorkingPosition(config, f);
    if (fsm.update(angle, ok, f.timestampMs).repCompleted) reps++;
  });
  return reps;
}

function violated(config: ExerciseConfig, points: Points): string[] {
  return new FeedbackEngine(config).evaluate(frame(points)).active.map((rule) => rule.id);
}

describe("exercise list", () => {
  it("has a config for every exercise, including the three new ones", () => {
    expect(EXERCISES.map((e) => e.id)).toEqual(
      expect.arrayContaining(["lunge", "shoulder_press", "lateral_raise"]),
    );
    for (const exercise of EXERCISES) expect(EXERCISE_CONFIGS[exercise.id]).toBeDefined();
  });

  it("uses a 40° curl threshold (was 30°)", () => {
    expect(EXERCISE_CONFIGS.bicep_curl.downThresholdDeg).toBe(40);
  });
});

describe("Lunge", () => {
  const lunge = EXERCISE_CONFIGS.lunge;
  const shoulders: Points = { [L.LEFT_SHOULDER]: [0.5, 0.2], [L.RIGHT_SHOULDER]: [0.5, 0.2] };
  const standing: Points = {
    ...shoulders,
    [L.LEFT_HIP]: [0.5, 0.5], [L.RIGHT_HIP]: [0.5, 0.5],
    [L.LEFT_KNEE]: [0.5, 0.65], [L.RIGHT_KNEE]: [0.5, 0.65],
    [L.LEFT_ANKLE]: [0.5, 0.8], [L.RIGHT_ANKLE]: [0.5, 0.8],
    [L.LEFT_FOOT_INDEX]: [0.55, 0.81], [L.RIGHT_FOOT_INDEX]: [0.55, 0.81],
  };
  // Left leg forward (knee ~90°), right leg back (knee ~154°).
  const lungeLeftFront: Points = {
    ...standing,
    [L.LEFT_KNEE]: [0.66, 0.52], [L.LEFT_ANKLE]: [0.62, 0.8], [L.LEFT_FOOT_INDEX]: [0.68, 0.81],
    [L.RIGHT_KNEE]: [0.42, 0.68], [L.RIGHT_ANKLE]: [0.3, 0.78],
  };
  // Mirror image: right leg forward.
  const lungeRightFront: Points = {
    ...standing,
    [L.RIGHT_KNEE]: [0.66, 0.52], [L.RIGHT_ANKLE]: [0.62, 0.8], [L.RIGHT_FOOT_INDEX]: [0.68, 0.81],
    [L.LEFT_KNEE]: [0.42, 0.68], [L.LEFT_ANKLE]: [0.3, 0.78],
  };

  it("drives the FSM with the more bent knee, whichever leg is in front", () => {
    expect(countReps(lunge, [standing, lungeLeftFront, standing, lungeRightFront, standing])).toBe(2);
  });

  it("does not flag good form", () => {
    expect(violated(lunge, lungeLeftFront)).toEqual([]);
  });

  it("flags a torso leaning forward", () => {
    const leaning = { ...lungeLeftFront, [L.LEFT_SHOULDER]: [0.65, 0.25], [L.RIGHT_SHOULDER]: [0.65, 0.25] } as Points;
    expect(violated(lunge, leaning)).toContain("torso_upright");
  });

  it("flags the front knee travelling past the toes", () => {
    const kneeForward = { ...lungeLeftFront, [L.LEFT_KNEE]: [0.75, 0.58] } as Points;
    expect(violated(lunge, kneeForward)).toContain("front_knee_past_toes");
  });
});

describe("Shoulder Press", () => {
  const press = EXERCISE_CONFIGS.shoulder_press;
  const body: Points = {
    [L.LEFT_SHOULDER]: [0.6, 0.4], [L.RIGHT_SHOULDER]: [0.4, 0.4],
    [L.LEFT_HIP]: [0.6, 0.7], [L.LEFT_KNEE]: [0.6, 0.9],
  };
  const bottom: Points = { ...body, [L.LEFT_ELBOW]: [0.68, 0.45], [L.LEFT_WRIST]: [0.68, 0.33], [L.RIGHT_WRIST]: [0.32, 0.33] };
  const lockout: Points = { ...body, [L.LEFT_ELBOW]: [0.62, 0.28], [L.LEFT_WRIST]: [0.63, 0.15], [L.RIGHT_WRIST]: [0.37, 0.15] };
  const armsDown: Points = { ...body, [L.LEFT_ELBOW]: [0.62, 0.55], [L.LEFT_WRIST]: [0.62, 0.7], [L.RIGHT_WRIST]: [0.38, 0.7] };

  it("counts one rep per press", () => {
    expect(countReps(press, [bottom, lockout, bottom, lockout])).toBe(2);
  });

  it("does not count a rep when the arms drop to the sides", () => {
    // Straight elbows with the hands down would look like a lockout without
    // the isInPosition check.
    expect(countReps(press, [bottom, armsDown, bottom, armsDown])).toBe(0);
  });

  it("skips form rules while out of position", () => {
    expect(violated(press, { ...armsDown, [L.RIGHT_WRIST]: [0.38, 0.4] })).toEqual([]);
  });

  it("does not flag good form", () => {
    expect(violated(press, lockout)).toEqual([]);
  });

  it("flags leaning back", () => {
    expect(violated(press, { ...lockout, [L.LEFT_HIP]: [0.66, 0.7] })).toContain("lean_back");
  });

  it("flags an uneven press", () => {
    expect(violated(press, { ...lockout, [L.RIGHT_WRIST]: [0.37, 0.3] })).toContain("uneven_press");
  });
});

describe("Lateral Raise", () => {
  const raise = EXERCISE_CONFIGS.lateral_raise;
  const body: Points = { [L.LEFT_HIP]: [0.6, 0.7], [L.LEFT_SHOULDER]: [0.6, 0.4] };
  const rest: Points = { ...body, [L.LEFT_ELBOW]: [0.62, 0.55], [L.LEFT_WRIST]: [0.63, 0.68] };
  const top: Points = { ...body, [L.LEFT_ELBOW]: [0.75, 0.4], [L.LEFT_WRIST]: [0.88, 0.4] };

  it("counts one rep per raise", () => {
    expect(countReps(raise, [rest, top, rest, top, rest])).toBe(2);
  });

  it("does not flag good form", () => {
    expect(violated(raise, top)).toEqual([]);
    expect(violated(raise, rest)).toEqual([]);
  });

  it("flags raising above shoulder height", () => {
    expect(violated(raise, { ...body, [L.LEFT_ELBOW]: [0.72, 0.28], [L.LEFT_WRIST]: [0.84, 0.16] })).toContain(
      "too_high",
    );
  });

  it("flags bent elbows once the arm is raised", () => {
    expect(violated(raise, { ...top, [L.LEFT_WRIST]: [0.75, 0.3] })).toContain("bent_elbows");
  });
});
