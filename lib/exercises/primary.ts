import { angleForJoint, isJointVisible, type JointTriple } from "@/lib/geometry/angles";
import type { ExerciseConfig, Side } from "./types";
import type { PoseFrame } from "@/types/pose";

/** BlazePose left index -> right index (and back), for mirroring joints. */
const MIRROR: Record<number, number> = {
  11: 12, 12: 11, // shoulders
  13: 14, 14: 13, // elbows
  15: 16, 16: 15, // wrists
  23: 24, 24: 23, // hips
  25: 26, 26: 25, // knees
  27: 28, 28: 27, // ankles
  31: 32, 32: 31, // foot index
};

/** Returns the joint on the requested side. Joints are defined on the left;
 *  for "right" every landmark index is swapped for its mirror. */
export function sideJoint(joint: JointTriple, side: Side): JointTriple {
  if (side === "left") return joint;
  const m = (index: number) => MIRROR[index] ?? index;
  return { ...joint, a: m(joint.a), b: m(joint.b), c: m(joint.c) };
}

function jointVisibility(frame: PoseFrame, joint: JointTriple): number {
  return [joint.a, joint.b, joint.c].reduce((sum, index) => sum + (frame.landmarks[index]?.visibility ?? 1), 0);
}

/** For `autoSide` exercises: whichever side's joints are more visible (ties ->
 *  left). Other exercises always use the left side, as before. */
export function resolveSide(config: ExerciseConfig, frame: PoseFrame): Side {
  if (!config.autoSide) return "left";
  const joints = [config.primaryJoint, ...(config.secondaryJoints ?? [])];
  let left = 0;
  let right = 0;
  for (const joint of joints) {
    left += jointVisibility(frame, joint);
    right += jointVisibility(frame, sideJoint(joint, "right"));
  }
  return right > left ? "right" : "left";
}

/** The angle that drives rep counting: `config.primaryAngle` if the exercise
 *  defines one, otherwise the angle at `primaryJoint` (on the resolved side). */
export function computePrimaryAngle(config: ExerciseConfig, frame: PoseFrame): number | null {
  if (config.primaryAngle) return config.primaryAngle(frame);
  return angleForJoint(frame.landmarks, sideJoint(config.primaryJoint, resolveSide(config, frame)));
}

/** Whether the landmarks behind the primary angle are visible enough to trust. */
export function isPrimaryVisible(config: ExerciseConfig, frame: PoseFrame): boolean {
  if (config.isVisible) return config.isVisible(frame);
  return isJointVisible(frame.landmarks, sideJoint(config.primaryJoint, resolveSide(config, frame)));
}

/** Whether the user is in the exercise's working position (always true when
 *  the exercise doesn't define `isInPosition`). */
export function isInWorkingPosition(config: ExerciseConfig, frame: PoseFrame): boolean {
  return config.isInPosition ? config.isInPosition(frame) : true;
}
