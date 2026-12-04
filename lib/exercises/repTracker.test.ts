import { describe, expect, it } from "vitest";
import { EXERCISE_CONFIGS, POSE_LANDMARKS as L } from "./configs";
import { RepTracker } from "./repTracker";
import { FeedbackEngine } from "./feedback";
import { resolveSide, sideJoint } from "./primary";
import type { Side } from "./types";
import type { Landmark, PoseFrame } from "@/types/pose";

type Points = Record<number, [number, number] | [number, number, number]>; // [x, y, visibility?]

function frame(points: Points, timestampMs = 0): PoseFrame {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  for (const [index, [x, y, v]] of Object.entries(points)) {
    landmarks[Number(index)] = { x, y, z: 0, visibility: v ?? 1 };
  }
  return { landmarks, timestampMs };
}

/** Feeds poses 500 ms apart and returns the side of every counted rep. */
function run(id: string, poses: Points[]): (Side | null)[] {
  const tracker = new RepTracker(EXERCISE_CONFIGS[id]);
  return poses.flatMap((points, i) => tracker.update(frame(points, i * 500)).reps);
}

// ---- Bicep curl arm poses (front view) ----
const shoulders: Points = { [L.LEFT_SHOULDER]: [0.6, 0.3], [L.RIGHT_SHOULDER]: [0.4, 0.3] };
const leftDown: Points = { [L.LEFT_ELBOW]: [0.6, 0.5], [L.LEFT_WRIST]: [0.6, 0.7] }; // ≈ 180°
const leftUp: Points = { [L.LEFT_ELBOW]: [0.6, 0.5], [L.LEFT_WRIST]: [0.63, 0.33] }; // ≈ 10°
const rightDown: Points = { [L.RIGHT_ELBOW]: [0.4, 0.5], [L.RIGHT_WRIST]: [0.4, 0.7] };
const rightUp: Points = { [L.RIGHT_ELBOW]: [0.4, 0.5], [L.RIGHT_WRIST]: [0.37, 0.33] };
const curl = (...parts: Points[]): Points => Object.assign({}, shoulders, ...parts);

describe("RepTracker — bicep curl counts each arm", () => {
  it("counts alternating curls per arm", () => {
    const poses = [
      curl(leftDown, rightDown),
      curl(leftUp, rightDown), curl(leftDown, rightDown), // left rep
      curl(leftDown, rightUp), curl(leftDown, rightDown), // right rep
      curl(leftUp, rightDown), curl(leftDown, rightDown), // left rep
    ];
    expect(run("bicep_curl", poses)).toEqual(["left", "right", "left"]);
  });

  it("counts one rep for each arm when both curl together", () => {
    const poses = [curl(leftDown, rightDown), curl(leftUp, rightUp), curl(leftDown, rightDown)];
    expect(run("bicep_curl", poses).sort()).toEqual(["left", "right"]);
  });

  it("freezes the counter of a hidden arm", () => {
    const hiddenRight = (p: Points): Points =>
      Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k, [x, y, 0.1]])) as Points;
    const poses = [
      curl(leftDown, hiddenRight(rightDown)),
      curl(leftUp, hiddenRight(rightUp)),
      curl(leftDown, hiddenRight(rightDown)),
    ];
    expect(run("bicep_curl", poses)).toEqual(["left"]);
  });

  it("shows the more bent arm on the HUD", () => {
    const tracker = new RepTracker(EXERCISE_CONFIGS.bicep_curl);
    const update = tracker.update(frame(curl(leftDown, rightUp)));
    expect(update.angleLabel).toBe("right_elbow");
    expect(update.angle!).toBeLessThan(40);
  });

  it("checks elbow drift on the right arm too", () => {
    const f = frame({
      ...shoulders,
      [L.LEFT_HIP]: [0.6, 0.8], [L.LEFT_ELBOW]: [0.6, 0.5],
      [L.RIGHT_HIP]: [0.4, 0.8], [L.RIGHT_ELBOW]: [0.1, 0.35], // right elbow flared out
    });
    expect(new FeedbackEngine(EXERCISE_CONFIGS.bicep_curl).evaluate(f).active.map((r) => r.id)).toContain("elbow_drift");
  });
});

describe("RepTracker — lunge credits the front leg", () => {
  const standing: Points = {
    [L.LEFT_SHOULDER]: [0.5, 0.2], [L.RIGHT_SHOULDER]: [0.5, 0.2],
    [L.LEFT_HIP]: [0.5, 0.5], [L.RIGHT_HIP]: [0.5, 0.5],
    [L.LEFT_KNEE]: [0.5, 0.65], [L.RIGHT_KNEE]: [0.5, 0.65],
    [L.LEFT_ANKLE]: [0.5, 0.8], [L.RIGHT_ANKLE]: [0.5, 0.8],
    [L.LEFT_FOOT_INDEX]: [0.55, 0.81], [L.RIGHT_FOOT_INDEX]: [0.55, 0.81],
  };
  // Deep lunge where the BACK knee (≈ 74°) is bent more than the front knee
  // (≈ 90°): knee angle alone would pick the wrong leg, foot position doesn't.
  const leftFront: Points = {
    ...standing,
    [L.LEFT_KNEE]: [0.66, 0.52], [L.LEFT_ANKLE]: [0.62, 0.8], [L.LEFT_FOOT_INDEX]: [0.68, 0.81],
    [L.RIGHT_KNEE]: [0.4, 0.76], [L.RIGHT_ANKLE]: [0.27, 0.66], [L.RIGHT_FOOT_INDEX]: [0.31, 0.7],
  };
  const rightFront: Points = {
    ...standing,
    [L.RIGHT_KNEE]: [0.66, 0.52], [L.RIGHT_ANKLE]: [0.62, 0.8], [L.RIGHT_FOOT_INDEX]: [0.68, 0.81],
    [L.LEFT_KNEE]: [0.4, 0.76], [L.LEFT_ANKLE]: [0.27, 0.66], [L.LEFT_FOOT_INDEX]: [0.31, 0.7],
  };

  it("back knee really is more bent in the test pose", async () => {
    const { angleBetweenPoints: A } = await import("@/lib/geometry/angles");
    const p = (xy: [number, number] | [number, number, number]) => ({ x: xy[0], y: xy[1], z: 0 });
    const front = A(p(leftFront[L.LEFT_HIP]), p(leftFront[L.LEFT_KNEE]), p(leftFront[L.LEFT_ANKLE]));
    const back = A(p(leftFront[L.RIGHT_HIP]), p(leftFront[L.RIGHT_KNEE]), p(leftFront[L.RIGHT_ANKLE]));
    expect(back).toBeLessThan(front);
  });

  it("counts alternating lunges as left then right", () => {
    expect(run("lunge", [standing, leftFront, standing, rightFront, standing, leftFront, standing])).toEqual([
      "left",
      "right",
      "left",
    ]);
  });
});

describe("autoSide — squat and push-up use the side facing the camera", () => {
  it("defaults to the left side when both are equally visible", () => {
    expect(resolveSide(EXERCISE_CONFIGS.squat, frame({}))).toBe("left");
  });

  it("mirrors joints to the right side", () => {
    expect(sideJoint(EXERCISE_CONFIGS.squat.primaryJoint, "right")).toMatchObject({
      a: L.RIGHT_HIP, b: L.RIGHT_KNEE, c: L.RIGHT_ANKLE,
    });
  });

  it("counts squats from the right leg when the left side is hidden", () => {
    const hide = (i: number): Points => ({ [i]: [0, 0, 0.05] });
    const leftHidden = { ...hide(L.LEFT_HIP), ...hide(L.LEFT_KNEE), ...hide(L.LEFT_ANKLE), ...hide(L.LEFT_SHOULDER) };
    const stand: Points = { ...leftHidden, [L.RIGHT_SHOULDER]: [0.5, 0.2], [L.RIGHT_HIP]: [0.5, 0.5], [L.RIGHT_KNEE]: [0.5, 0.68], [L.RIGHT_ANKLE]: [0.5, 0.86] };
    const deep: Points = { ...leftHidden, [L.RIGHT_SHOULDER]: [0.58, 0.32], [L.RIGHT_HIP]: [0.4, 0.6], [L.RIGHT_KNEE]: [0.6, 0.66], [L.RIGHT_ANKLE]: [0.5, 0.86] };

    expect(resolveSide(EXERCISE_CONFIGS.squat, frame(stand))).toBe("right");
    expect(run("squat", [stand, deep, stand, deep, stand])).toEqual([null, null]);
    expect(new RepTracker(EXERCISE_CONFIGS.squat).update(frame(stand)).angleLabel).toBe("right_knee");
  });

  it("does not split squat or push-up reps by side", () => {
    expect(EXERCISE_CONFIGS.squat.bilateral ?? EXERCISE_CONFIGS.squat.repSide).toBeUndefined();
    expect(EXERCISE_CONFIGS.pushup.bilateral ?? EXERCISE_CONFIGS.pushup.repSide).toBeUndefined();
    expect(EXERCISE_CONFIGS.pushup.autoSide).toBe(true);
  });
});
