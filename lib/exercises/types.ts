import type { JointTriple } from "@/lib/geometry/angles";
import type { PoseFrame } from "@/types/pose";

export type { JointTriple };

export type Side = "left" | "right";

export interface FormRule {
  id: string;
  /** Returns true when the rule is violated for this frame. */
  check: (frame: PoseFrame, angles: Record<string, number>) => boolean;
  message: string;
  severity: "warning" | "critical";
}

export interface ExerciseConfig {
  id: string;
  name: string;
  /** Joint whose angle drives the rep-counting FSM. */
  primaryJoint: JointTriple;
  /** Only used for form-correction rules, not rep counting. */
  secondaryJoints?: JointTriple[];
  /** Angle below which the rep is considered "down" (contracted/flexed). */
  downThresholdDeg: number;
  /** Angle above which the rep is considered "up" (extended). */
  upThresholdDeg: number;
  formRules: FormRule[];
  /** Optional: overrides `primaryJoint` for the angle that drives the FSM
   *  (e.g. lunge = the more bent of the two knees). Return null if the
   *  needed landmarks are missing. */
  primaryAngle?: (frame: PoseFrame) => number | null;
  /** Optional: when this returns false the FSM is frozen (treated like an
   *  occlusion) and form rules are skipped for the frame — e.g. shoulder
   *  press only counts while the hands are at or above shoulder height. */
  isInPosition?: (frame: PoseFrame) => boolean;
  /** Optional: overrides the default visibility check (isJointVisible on
   *  `primaryJoint`). */
  isVisible?: (frame: PoseFrame) => boolean;
  /** Optional (v1.3): count each side separately with its own FSM — e.g.
   *  alternating bicep curls. Total reps = left + right. */
  bilateral?: { left: JointTriple; right: JointTriple };
  /** Optional (v1.3): which side a rep belongs to, read at the deepest point
   *  of the rep — e.g. lunge: the front leg. */
  repSide?: (frame: PoseFrame) => Side | null;
  /** Optional (v1.3): joints are defined on the LEFT side; when the right
   *  side is more visible (user turned the other way), the mirrored
   *  right-side joints are used instead. Joint labels must be side-neutral. */
  autoSide?: boolean;
}
