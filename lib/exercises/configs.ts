import { angleForJoint } from "@/lib/geometry/angles";
import type { ExerciseConfig } from "./types";
import type { Landmark, PoseFrame } from "@/types/pose";

/** MediaPipe BlazePose (33-point) landmark indices. Left/right are
 *  anatomical (the performer's own left/right), not camera-relative. */
export const POSE_LANDMARKS = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

const MIN_VISIBILITY = 0.5;

function visible(point: Landmark | undefined): point is Landmark {
  return !!point && (point.visibility === undefined || point.visibility >= MIN_VISIBILITY);
}

function allVisible(frame: PoseFrame, indices: number[]): boolean {
  return indices.every((index) => visible(frame.landmarks[index]));
}

const BICEP_CURL: ExerciseConfig = {
  id: "bicep_curl",
  name: "Bicep Curl",
  primaryJoint: {
    a: POSE_LANDMARKS.LEFT_SHOULDER,
    b: POSE_LANDMARKS.LEFT_ELBOW,
    c: POSE_LANDMARKS.LEFT_WRIST,
    label: "left_elbow",
  },
  secondaryJoints: [
    {
      a: POSE_LANDMARKS.LEFT_HIP,
      b: POSE_LANDMARKS.LEFT_SHOULDER,
      c: POSE_LANDMARKS.LEFT_ELBOW,
      label: "left_upper_arm_drift",
    },
  ],
  // Was 30. The research simulation showed that with the 1€ filter's ~100 ms
  // lag a 30° threshold misses ~3 of 20 curls even at low noise; 40° counted
  // exactly in 98% of trials at 1% landmark noise. Keep thresholds ~15°
  // inside the range users actually reach.
  downThresholdDeg: 40,
  upThresholdDeg: 160,
  formRules: [
    {
      id: "elbow_drift",
      message: "Keep your elbow tucked in",
      severity: "warning",
      // Angle at the shoulder between torso and upper arm — stays small
      // while the elbow is pinned to the torso, opens up if it swings out.
      check: (_frame, angles) => (angles.left_upper_arm_drift ?? 0) > 45,
    },
  ],
};

const SQUAT: ExerciseConfig = {
  id: "squat",
  name: "Squat",
  primaryJoint: {
    a: POSE_LANDMARKS.LEFT_HIP,
    b: POSE_LANDMARKS.LEFT_KNEE,
    c: POSE_LANDMARKS.LEFT_ANKLE,
    label: "left_knee",
  },
  secondaryJoints: [
    {
      a: POSE_LANDMARKS.LEFT_SHOULDER,
      b: POSE_LANDMARKS.LEFT_HIP,
      c: POSE_LANDMARKS.LEFT_KNEE,
      label: "left_torso_lean",
    },
  ],
  downThresholdDeg: 100,
  upThresholdDeg: 165,
  formRules: [
    {
      id: "knee_valgus",
      message: "Push your knees out",
      severity: "warning",
      check: (frame, angles) => {
        // Only check once actually descending — narrow knees while standing
        // tall isn't a form fault.
        const kneeAngle = angles.left_knee;
        if (kneeAngle === undefined || kneeAngle > 150) return false;

        const leftKnee = frame.landmarks[POSE_LANDMARKS.LEFT_KNEE];
        const rightKnee = frame.landmarks[POSE_LANDMARKS.RIGHT_KNEE];
        const leftAnkle = frame.landmarks[POSE_LANDMARKS.LEFT_ANKLE];
        const rightAnkle = frame.landmarks[POSE_LANDMARKS.RIGHT_ANKLE];
        if (!leftKnee || !rightKnee || !leftAnkle || !rightAnkle) return false;

        const kneeWidth = Math.abs(leftKnee.x - rightKnee.x);
        const ankleWidth = Math.abs(leftAnkle.x - rightAnkle.x);
        if (ankleWidth < 0.02) return false; // stance too narrow on screen to judge reliably

        // Knees noticeably narrower than the ankle stance = caving inward.
        return kneeWidth / ankleWidth < 0.8;
      },
    },
    {
      id: "torso_lean",
      message: "Keep your chest up",
      severity: "warning",
      check: (_frame, angles) => {
        const lean = angles.left_torso_lean;
        return lean !== undefined && lean < 60;
      },
    },
  ],
};

const PUSHUP: ExerciseConfig = {
  id: "pushup",
  name: "Push-up",
  primaryJoint: {
    a: POSE_LANDMARKS.LEFT_SHOULDER,
    b: POSE_LANDMARKS.LEFT_ELBOW,
    c: POSE_LANDMARKS.LEFT_WRIST,
    label: "left_elbow",
  },
  secondaryJoints: [
    {
      a: POSE_LANDMARKS.LEFT_SHOULDER,
      b: POSE_LANDMARKS.LEFT_HIP,
      c: POSE_LANDMARKS.LEFT_ANKLE,
      label: "left_body_line",
    },
  ],
  downThresholdDeg: 90,
  upThresholdDeg: 160,
  formRules: [
    {
      id: "hip_sag",
      message: "Engage your core — keep your body in a straight line",
      severity: "warning",
      // Shoulder-hip-ankle should stay close to a straight 180 deg line;
      // a hip sag (or pike) bends it noticeably either way.
      check: (_frame, angles) => {
        const bodyLine = angles.left_body_line;
        return bodyLine !== undefined && bodyLine < 160;
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// v1.1 exercises. All thresholds below are STARTING VALUES — tune them with a
// real camera (see CHANGES.md, "Manual test checklist").
// ---------------------------------------------------------------------------

const L = POSE_LANDMARKS;

/** Knee angle (hip-knee-ankle) for one side, or null if landmarks are missing. */
function kneeAngle(frame: PoseFrame, side: "left" | "right"): number | null {
  const [hip, knee, ankle] =
    side === "left" ? [L.LEFT_HIP, L.LEFT_KNEE, L.LEFT_ANKLE] : [L.RIGHT_HIP, L.RIGHT_KNEE, L.RIGHT_ANKLE];
  return angleForJoint(frame.landmarks, { a: hip, b: knee, c: ankle, label: `${side}_knee` });
}

/** The front leg in a lunge is the one with the more bent knee. */
function frontSide(frame: PoseFrame): "left" | "right" | null {
  const left = kneeAngle(frame, "left");
  const right = kneeAngle(frame, "right");
  if (left === null || right === null) return null;
  return left <= right ? "left" : "right";
}

const LUNGE: ExerciseConfig = {
  id: "lunge",
  name: "Lunge",
  // Used for the HUD label; the FSM angle comes from `primaryAngle` below.
  primaryJoint: { a: L.LEFT_HIP, b: L.LEFT_KNEE, c: L.LEFT_ANKLE, label: "front_knee" },
  primaryAngle: (frame) => {
    const left = kneeAngle(frame, "left");
    const right = kneeAngle(frame, "right");
    if (left === null || right === null) return null;
    return Math.min(left, right);
  },
  isVisible: (frame) =>
    allVisible(frame, [L.LEFT_HIP, L.RIGHT_HIP, L.LEFT_KNEE, L.RIGHT_KNEE, L.LEFT_ANKLE, L.RIGHT_ANKLE]),
  downThresholdDeg: 105,
  upThresholdDeg: 160,
  formRules: [
    {
      id: "torso_upright",
      message: "Keep your torso upright",
      severity: "warning",
      check: (frame) => {
        const lm = frame.landmarks;
        const ls = lm[L.LEFT_SHOULDER];
        const rs = lm[L.RIGHT_SHOULDER];
        const lh = lm[L.LEFT_HIP];
        const rh = lm[L.RIGHT_HIP];
        if (!visible(ls) || !visible(rs) || !visible(lh) || !visible(rh)) return false;
        const dx = (ls.x + rs.x) / 2 - (lh.x + rh.x) / 2;
        const dy = (lh.y + rh.y) / 2 - (ls.y + rs.y) / 2; // positive when shoulders are above hips
        if (dy <= 0) return false;
        const leanDeg = (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI;
        return leanDeg > 25;
      },
    },
    {
      id: "front_knee_past_toes",
      message: "Keep your front knee behind your toes",
      severity: "warning",
      check: (frame, angles) => {
        // Only judge near the bottom of the lunge.
        const front = frontSide(frame);
        const frontKneeAngle = angles.front_knee;
        if (!front || frontKneeAngle === undefined || frontKneeAngle >= 130) return false;

        const lm = frame.landmarks;
        const knee = lm[front === "left" ? L.LEFT_KNEE : L.RIGHT_KNEE];
        const ankle = lm[front === "left" ? L.LEFT_ANKLE : L.RIGHT_ANKLE];
        const toe = lm[front === "left" ? L.LEFT_FOOT_INDEX : L.RIGHT_FOOT_INDEX];
        if (!visible(knee) || !visible(ankle) || !visible(toe)) return false;

        // Which way the front foot points (side view): ankle -> toe.
        const facing = Math.sign(toe.x - ankle.x);
        if (facing === 0) return false;
        const shin = Math.hypot(knee.x - ankle.x, knee.y - ankle.y);
        return (knee.x - toe.x) * facing > 0.25 * shin;
      },
    },
  ],
};

const SHOULDER_PRESS: ExerciseConfig = {
  id: "shoulder_press",
  name: "Shoulder Press",
  primaryJoint: { a: L.LEFT_SHOULDER, b: L.LEFT_ELBOW, c: L.LEFT_WRIST, label: "left_elbow" },
  secondaryJoints: [{ a: L.LEFT_SHOULDER, b: L.LEFT_HIP, c: L.LEFT_KNEE, label: "left_torso_line" }],
  // Hands must be at or above shoulder height (image y grows downward). This
  // is required: with the arms hanging at the sides the elbow is also
  // straight and would otherwise count as a lockout.
  isInPosition: (frame) => {
    const wrist = frame.landmarks[L.LEFT_WRIST];
    const shoulder = frame.landmarks[L.LEFT_SHOULDER];
    if (!visible(wrist) || !visible(shoulder)) return false;
    return wrist.y < shoulder.y + 0.05;
  },
  downThresholdDeg: 95,
  upThresholdDeg: 155,
  formRules: [
    {
      id: "lean_back",
      message: "Don't lean back, squeeze your glutes",
      severity: "warning",
      check: (_frame, angles) => {
        const line = angles.left_torso_line;
        return line !== undefined && line < 160;
      },
    },
    {
      id: "uneven_press",
      message: "Press both arms evenly",
      severity: "warning",
      check: (frame) => {
        const lw = frame.landmarks[L.LEFT_WRIST];
        const rw = frame.landmarks[L.RIGHT_WRIST];
        if (!visible(lw) || !visible(rw)) return false;
        return Math.abs(lw.y - rw.y) > 0.08;
      },
    },
  ],
};

const LATERAL_RAISE: ExerciseConfig = {
  id: "lateral_raise",
  name: "Lateral Raise",
  // Arm abduction: angle at the shoulder between torso and upper arm.
  // "Down" (<= 30°) means arms by the sides, so a rep is counted when the
  // arms reach the top (>= 75°) — the count is spoken at the top of the rep.
  primaryJoint: { a: L.LEFT_HIP, b: L.LEFT_SHOULDER, c: L.LEFT_ELBOW, label: "left_shoulder" },
  secondaryJoints: [{ a: L.LEFT_SHOULDER, b: L.LEFT_ELBOW, c: L.LEFT_WRIST, label: "left_elbow" }],
  downThresholdDeg: 30,
  upThresholdDeg: 75,
  formRules: [
    {
      id: "too_high",
      message: "Stop at shoulder height",
      severity: "warning",
      check: (_frame, angles) => {
        const abduction = angles.left_shoulder;
        return abduction !== undefined && abduction > 110;
      },
    },
    {
      id: "bent_elbows",
      message: "Keep your arms almost straight",
      severity: "warning",
      check: (_frame, angles) => {
        const abduction = angles.left_shoulder;
        const elbow = angles.left_elbow;
        // Only judge once the arm is actually raised.
        if (abduction === undefined || elbow === undefined || abduction < 40) return false;
        return elbow < 140;
      },
    },
  ],
};

export const EXERCISE_CONFIGS: Record<string, ExerciseConfig> = {
  [BICEP_CURL.id]: BICEP_CURL,
  [SQUAT.id]: SQUAT,
  [PUSHUP.id]: PUSHUP,
  [LUNGE.id]: LUNGE,
  [SHOULDER_PRESS.id]: SHOULDER_PRESS,
  [LATERAL_RAISE.id]: LATERAL_RAISE,
};

/** Returns the FSM config for an exercise id, or undefined if rep counting
 *  isn't implemented for it yet. */
export function getExerciseConfig(id: string): ExerciseConfig | undefined {
  return EXERCISE_CONFIGS[id];
}
