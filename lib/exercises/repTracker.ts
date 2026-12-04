import { angleForJoint, isJointVisible } from "@/lib/geometry/angles";
import { RepCounterFsm } from "./fsm";
import { computePrimaryAngle, isInWorkingPosition, isPrimaryVisible, resolveSide } from "./primary";
import type { ExerciseConfig, Side } from "./types";
import type { PoseFrame } from "@/types/pose";

export interface RepTrackerUpdate {
  /** Angle to show on the HUD (null if the landmarks weren't found). */
  angle: number | null;
  /** Joint label for that angle, e.g. "right_knee". */
  angleLabel: string;
  /** One entry per rep completed this frame: the side it belongs to, or
   *  null for exercises that don't split sides. Usually empty. */
  reps: (Side | null)[];
  /** True while any counter is mid-rep (FSM in "down"). */
  inRep: boolean;
}

/**
 * Wraps the rep-counting FSM(s) for one exercise:
 *  - `bilateral` exercises (bicep curl): one FSM per side; each side counts
 *    its own reps, a hidden arm simply freezes its own counter.
 *  - `repSide` exercises (lunge): one FSM; the rep is credited to the side
 *    returned by `repSide` at the deepest point of the rep.
 *  - everything else: one FSM, no side (autoSide exercises measure on the
 *    side facing the camera).
 * Pure and framework-free, so it is unit-tested directly.
 */
export class RepTracker {
  private readonly fsms: Partial<Record<Side | "single", RepCounterFsm>> = {};
  private sideAtBottom: Side | null = null;
  private deepestAngle = Infinity;

  constructor(private readonly config: ExerciseConfig) {
    const make = () => new RepCounterFsm(config.downThresholdDeg, config.upThresholdDeg);
    if (config.bilateral) {
      this.fsms.left = make();
      this.fsms.right = make();
    } else {
      this.fsms.single = make();
    }
  }

  update(frame: PoseFrame): RepTrackerUpdate {
    return this.config.bilateral ? this.updateBilateral(frame) : this.updateSingle(frame);
  }

  reset(): void {
    for (const fsm of Object.values(this.fsms)) fsm?.reset();
    this.sideAtBottom = null;
    this.deepestAngle = Infinity;
  }

  private updateBilateral(frame: PoseFrame): RepTrackerUpdate {
    const { bilateral } = this.config;
    const inPosition = isInWorkingPosition(this.config, frame);
    const reps: Side[] = [];
    let shown: { angle: number; label: string } | null = null;
    let inRep = false;

    for (const side of ["left", "right"] as const) {
      const joint = bilateral![side];
      const fsm = this.fsms[side]!;
      const angle = angleForJoint(frame.landmarks, joint);
      if (angle === null) continue;
      const visible = isJointVisible(frame.landmarks, joint) && inPosition;
      const { repCompleted, phase } = fsm.update(angle, visible, frame.timestampMs);
      if (repCompleted) reps.push(side);
      if (phase === "down") inRep = true;
      // HUD shows the more bent of the visible arms — the one working.
      if (visible && (!shown || angle < shown.angle)) shown = { angle, label: joint.label };
    }

    return { angle: shown?.angle ?? null, angleLabel: shown?.label ?? this.config.primaryJoint.label, reps, inRep };
  }

  private updateSingle(frame: PoseFrame): RepTrackerUpdate {
    const fsm = this.fsms.single!;
    const side = resolveSide(this.config, frame);
    const angleLabel = this.config.autoSide ? `${side}_${this.config.primaryJoint.label}` : this.config.primaryJoint.label;
    const angle = computePrimaryAngle(this.config, frame);
    if (angle === null) return { angle: null, angleLabel, reps: [], inRep: fsm.getPhase() === "down" };

    const ok = isPrimaryVisible(this.config, frame) && isInWorkingPosition(this.config, frame);
    const { repCompleted, phase } = fsm.update(angle, ok, frame.timestampMs);

    // Remember which side the rep belongs to at its deepest point.
    if (this.config.repSide && ok && phase === "down" && angle < this.deepestAngle) {
      this.deepestAngle = angle;
      this.sideAtBottom = this.config.repSide(frame);
    }

    const reps: (Side | null)[] = [];
    if (repCompleted) {
      reps.push(this.config.repSide ? this.sideAtBottom : null);
      this.sideAtBottom = null;
      this.deepestAngle = Infinity;
    }
    return { angle, angleLabel, reps, inRep: phase === "down" };
  }
}
