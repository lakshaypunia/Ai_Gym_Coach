import { angleForJoint, isJointVisible } from "@/lib/geometry/angles";
import type { ExerciseConfig } from "./types";
import type { PoseFrame } from "@/types/pose";

/** The angle that drives rep counting: `config.primaryAngle` if the exercise
 *  defines one, otherwise the angle at `primaryJoint`. */
export function computePrimaryAngle(config: ExerciseConfig, frame: PoseFrame): number | null {
  return config.primaryAngle ? config.primaryAngle(frame) : angleForJoint(frame.landmarks, config.primaryJoint);
}

/** Whether the landmarks behind the primary angle are visible enough to trust. */
export function isPrimaryVisible(config: ExerciseConfig, frame: PoseFrame): boolean {
  return config.isVisible ? config.isVisible(frame) : isJointVisible(frame.landmarks, config.primaryJoint);
}

/** Whether the user is in the exercise's working position (always true when
 *  the exercise doesn't define `isInPosition`). */
export function isInWorkingPosition(config: ExerciseConfig, frame: PoseFrame): boolean {
  return config.isInPosition ? config.isInPosition(frame) : true;
}
