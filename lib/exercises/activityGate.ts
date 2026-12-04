/**
 * Decides whether the user is actually exercising right now, so posture cues
 * are only given mid-set — not while resting, standing still between reps,
 * or walking to the laptop.
 *
 * Keeps the primary joint angle over a sliding window. The user counts as
 * "moving through reps" when the angle has changed by at least `minRangeDeg`
 * within the last `windowMs`, or when the rep FSM is mid-rep (`inRep`).
 * Rep counting itself never depends on this gate.
 */
export class ActivityGate {
  private samples: { t: number; angle: number }[] = [];
  private readonly windowMs: number;
  private readonly minRangeDeg: number;

  constructor({ windowMs = 3000, minRangeDeg = 12 }: { windowMs?: number; minRangeDeg?: number } = {}) {
    this.windowMs = windowMs;
    this.minRangeDeg = minRangeDeg;
  }

  update(angleDeg: number, nowMs: number, inRep = false): boolean {
    this.samples.push({ t: nowMs, angle: angleDeg });
    const cutoff = nowMs - this.windowMs;
    while (this.samples.length > 0 && this.samples[0].t < cutoff) this.samples.shift();
    if (inRep) return true;

    let min = Infinity;
    let max = -Infinity;
    for (const { angle } of this.samples) {
      if (angle < min) min = angle;
      if (angle > max) max = angle;
    }
    return max - min >= this.minRangeDeg;
  }

  reset(): void {
    this.samples = [];
  }
}
