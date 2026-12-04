import type { SessionStats } from "./types";

/** Summary used when Gemini is unavailable or returns nothing. */
export function fallbackSummary(stats: SessionStats): string {
  const totalViolations = stats.formViolations.reduce((sum, v) => sum + v.count, 0);
  if (totalViolations === 0) {
    return `Nice work — ${stats.totalReps} reps of ${stats.exerciseName} with clean form throughout.`;
  }
  const top = [...stats.formViolations].sort((a, b) => b.count - a.count)[0];
  return `Nice work — ${stats.totalReps} reps of ${stats.exerciseName}. Keep an eye on: ${top.message.toLowerCase()}.`;
}

/**
 * Plan used when Gemini is unavailable. `history` is newest first (as
 * getRecentHistory() returns it), so the latest session is history[0].
 * v1.1 fix: this used history[history.length - 1], i.e. the oldest session.
 */
export function fallbackPlan(history: SessionStats[]): string {
  if (history.length === 0) {
    return "Try a starter session: 3 sets of 10 bicep curls, focusing on keeping your elbow tucked to your torso throughout.";
  }
  const last = history[0];
  return `Pick up where you left off — another round of ${last.exerciseName}, aiming to beat your ${last.totalReps} reps from last time.`;
}
