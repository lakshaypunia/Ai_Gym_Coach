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

describe("gym exercise list", () => {
  it("has five gym-equipment exercises, each with a config", () => {
    const gym = EXERCISES.filter((e) => e.requiresGym).map((e) => e.id);
    expect(gym).toEqual(["bench_press", "lat_pulldown", "deadlift", "barbell_row", "tricep_pushdown"]);
    for (const id of gym) expect(EXERCISE_CONFIGS[id]).toBeDefined();
  });

  it("keeps the original six as home exercises", () => {
    const home = EXERCISES.filter((e) => !e.requiresGym).map((e) => e.id);
    expect(home).toEqual(["bicep_curl", "squat", "pushup", "lunge", "shoulder_press", "lateral_raise"]);
  });
});

describe("Barbell Bench Press (side view, lying)", () => {
  const bench = EXERCISE_CONFIGS.bench_press;
  // Lying: shoulder at (0.5, 0.6); the bar is pressed straight up (smaller y).
  const shoulder: Points = { [L.LEFT_SHOULDER]: [0.5, 0.6] };
  const bottom: Points = { ...shoulder, [L.LEFT_ELBOW]: [0.42, 0.6], [L.LEFT_WRIST]: [0.43, 0.48] }; // ≈ 85°
  const lockout: Points = { ...shoulder, [L.LEFT_ELBOW]: [0.5, 0.47], [L.LEFT_WRIST]: [0.5, 0.33] }; // ≈ 180°
  const armsDown: Points = { ...shoulder, [L.LEFT_ELBOW]: [0.4, 0.66], [L.LEFT_WRIST]: [0.3, 0.7] };

  it("counts one rep per press", () => {
    expect(countReps(bench, [lockout, bottom, lockout, bottom, lockout])).toBe(2);
  });

  it("does not count with the arms down by the sides", () => {
    expect(countReps(bench, [bottom, armsDown, bottom, armsDown])).toBe(0);
  });

  it("does not flag stacked wrists, flags a tilted forearm", () => {
    expect(violated(bench, bottom)).toEqual([]);
    expect(violated(bench, { ...shoulder, [L.LEFT_ELBOW]: [0.42, 0.6], [L.LEFT_WRIST]: [0.52, 0.5] })).toContain(
      "wrists_over_elbows",
    );
  });
});

describe("Lat Pulldown (facing camera)", () => {
  const pulldown = EXERCISE_CONFIGS.lat_pulldown;
  const body: Points = { [L.LEFT_SHOULDER]: [0.6, 0.45], [L.RIGHT_SHOULDER]: [0.4, 0.45] };
  const top: Points = { ...body, [L.LEFT_ELBOW]: [0.64, 0.3], [L.LEFT_WRIST]: [0.67, 0.15], [L.RIGHT_WRIST]: [0.33, 0.15] };
  const bottom: Points = { ...body, [L.LEFT_ELBOW]: [0.72, 0.5], [L.LEFT_WRIST]: [0.68, 0.38], [L.RIGHT_WRIST]: [0.32, 0.38] };
  const armsInLap: Points = { ...body, [L.LEFT_ELBOW]: [0.62, 0.6], [L.LEFT_WRIST]: [0.6, 0.75], [L.RIGHT_WRIST]: [0.4, 0.75] };

  it("counts one rep per pull", () => {
    expect(countReps(pulldown, [top, bottom, top, bottom, top])).toBe(2);
  });

  it("does not count when the arms drop to the lap", () => {
    expect(countReps(pulldown, [bottom, armsInLap, bottom, armsInLap])).toBe(0);
  });

  it("flags an uneven pull", () => {
    expect(violated(pulldown, bottom)).toEqual([]);
    expect(violated(pulldown, { ...bottom, [L.RIGHT_WRIST]: [0.32, 0.25] })).toContain("uneven_pull");
  });
});

describe("Barbell Deadlift (side view)", () => {
  const deadlift = EXERCISE_CONFIGS.deadlift;
  const legs: Points = { [L.LEFT_ANKLE]: [0.5, 0.9] };
  const lockout: Points = { ...legs, [L.LEFT_SHOULDER]: [0.5, 0.25], [L.LEFT_HIP]: [0.5, 0.5], [L.LEFT_KNEE]: [0.5, 0.7], [L.LEFT_WRIST]: [0.5, 0.52] };
  // Hinged: torso forward, knees soft (≈ 140°), bar over the mid-foot.
  const bottom: Points = { ...legs, [L.LEFT_SHOULDER]: [0.68, 0.5], [L.LEFT_HIP]: [0.42, 0.55], [L.LEFT_KNEE]: [0.54, 0.7], [L.LEFT_WRIST]: [0.55, 0.8] };

  it("counts one rep per lift", () => {
    expect(countReps(deadlift, [lockout, bottom, lockout, bottom, lockout])).toBe(2);
  });

  it("does not flag a good hinge", () => {
    expect(violated(deadlift, bottom)).toEqual([]);
  });

  it("flags squatting the lift", () => {
    const squatty = { ...bottom, [L.LEFT_HIP]: [0.38, 0.72], [L.LEFT_KNEE]: [0.6, 0.72], [L.LEFT_SHOULDER]: [0.6, 0.5] } as Points;
    expect(violated(deadlift, squatty)).toContain("squatting_the_lift");
  });

  it("flags the bar drifting away from the legs", () => {
    expect(violated(deadlift, { ...bottom, [L.LEFT_WRIST]: [0.68, 0.78] })).toContain("bar_drifting");
  });
});

describe("Barbell Row (side view, hinged)", () => {
  const row = EXERCISE_CONFIGS.barbell_row;
  const hinged: Points = { [L.LEFT_HIP]: [0.4, 0.5], [L.LEFT_SHOULDER]: [0.65, 0.4] }; // ≈ 68° from upright
  const hang: Points = { ...hinged, [L.LEFT_ELBOW]: [0.65, 0.55], [L.LEFT_WRIST]: [0.65, 0.7] };
  const pulled: Points = { ...hinged, [L.LEFT_ELBOW]: [0.55, 0.32], [L.LEFT_WRIST]: [0.55, 0.47] };
  const standing: Points = { [L.LEFT_HIP]: [0.5, 0.5], [L.LEFT_SHOULDER]: [0.5, 0.25], [L.LEFT_ELBOW]: [0.5, 0.38], [L.LEFT_WRIST]: [0.5, 0.5] };

  it("counts one rep per row while hinged", () => {
    expect(countReps(row, [hang, pulled, hang, pulled, hang])).toBe(2);
  });

  it("does not count while standing upright", () => {
    expect(countReps(row, [pulled, standing, pulled, standing])).toBe(0);
  });

  it("flags a shallow hinge", () => {
    expect(violated(row, pulled)).toEqual([]);
    const shallow = { ...pulled, [L.LEFT_SHOULDER]: [0.55, 0.3], [L.LEFT_HIP]: [0.4, 0.5] } as Points; // ≈ 37°
    expect(violated(row, shallow)).toContain("hinge_deeper");
  });
});

describe("Tricep Pushdown (side view)", () => {
  const pushdown = EXERCISE_CONFIGS.tricep_pushdown;
  const body: Points = { [L.LEFT_SHOULDER]: [0.5, 0.3], [L.LEFT_HIP]: [0.5, 0.6] };
  const start: Points = { ...body, [L.LEFT_ELBOW]: [0.52, 0.47], [L.LEFT_WRIST]: [0.66, 0.42] }; // ≈ 80°
  const extended: Points = { ...body, [L.LEFT_ELBOW]: [0.52, 0.47], [L.LEFT_WRIST]: [0.54, 0.64] }; // ≈ 175°

  it("counts one rep per pushdown", () => {
    expect(countReps(pushdown, [start, extended, start, extended])).toBe(2);
  });

  it("does not flag good form", () => {
    expect(violated(pushdown, extended)).toEqual([]);
  });

  it("flags elbows drifting forward", () => {
    expect(violated(pushdown, { ...body, [L.LEFT_ELBOW]: [0.62, 0.43], [L.LEFT_WRIST]: [0.7, 0.58] })).toContain(
      "elbows_pinned",
    );
  });

  it("flags leaning over the bar", () => {
    expect(violated(pushdown, { ...extended, [L.LEFT_SHOULDER]: [0.65, 0.33] })).toContain("stand_tall");
  });
});
