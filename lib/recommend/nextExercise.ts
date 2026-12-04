import { EXERCISES, type ExerciseSummary, type MuscleGroup } from "@/lib/exercises/list";
import type { SessionStats } from "@/lib/ai/types";

export interface NextExerciseSuggestion {
  exerciseId: string;
  exerciseName: string;
  targetReps: number;
  reason: string;
  source: "rules" | "ai";
}

/** Only these fields of past sessions are needed (works with SessionRecord too). */
export type HistoryEntry = Pick<SessionStats, "exerciseId" | "totalReps">;

export const MIN_TARGET_REPS = 5;
export const MAX_TARGET_REPS = 25;

const GROUP_LABEL: Record<MuscleGroup, string> = {
  arms: "arms",
  legs: "legs",
  chest: "chest",
  shoulders: "shoulders",
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Target reps: latest attempt × 1.1 (rounded, clamped to 5–25), else the default. */
export function targetRepsFor(exercise: ExerciseSummary, history: HistoryEntry[]): number {
  const last = history.find((entry) => entry.exerciseId === exercise.id);
  if (!last) return exercise.defaultTargetReps;
  return clamp(Math.round(last.totalReps * 1.1), MIN_TARGET_REPS, MAX_TARGET_REPS);
}

/**
 * Picks the next exercise after a set, using simple, explainable rules:
 *  1. never the exercise just completed;
 *  2. prefer a different body region (upper/lower), then a different muscle group;
 *  3. among those, the exercise done least recently (never done = least recent);
 *  4. ties broken by list order.
 * `history` is newest first, as getHistory() returns it.
 */
export function recommendNextExercise({
  justCompleted,
  history,
  exercises = EXERCISES,
}: {
  justCompleted: Pick<SessionStats, "exerciseId">;
  history: HistoryEntry[];
  exercises?: ExerciseSummary[];
}): NextExerciseSuggestion {
  const done = exercises.find((exercise) => exercise.id === justCompleted.exerciseId);
  const candidates = exercises.filter((exercise) => exercise.id !== justCompleted.exerciseId);
  if (candidates.length === 0) {
    throw new Error("recommendNextExercise needs at least one other exercise");
  }

  // Lower index in history = done more recently. Never done = Infinity (least recent).
  const lastDoneIndex = (id: string) => {
    const index = history.findIndex((entry) => entry.exerciseId === id);
    return index === -1 ? Infinity : index;
  };

  const ranked = candidates
    .map((exercise, order) => ({
      exercise,
      order,
      sameRegion: done && exercise.region === done.region ? 1 : 0,
      sameGroup: done && exercise.muscleGroup === done.muscleGroup ? 1 : 0,
      recency: lastDoneIndex(exercise.id),
    }))
    .sort(
      (a, b) =>
        a.sameRegion - b.sameRegion ||
        a.sameGroup - b.sameGroup ||
        (b.recency === a.recency ? 0 : b.recency > a.recency ? 1 : -1) ||
        a.order - b.order,
    );

  const pick = ranked[0].exercise;
  const targetReps = targetRepsFor(pick, history);
  const last = history.find((entry) => entry.exerciseId === pick.id);

  let reason: string;
  if (done && pick.muscleGroup !== done.muscleGroup) {
    reason = `You just trained ${GROUP_LABEL[done.muscleGroup]}, so switch to ${GROUP_LABEL[pick.muscleGroup]}.`;
  } else {
    reason = `A different exercise keeps the workout balanced.`;
  }
  reason += last ? ` Last time you did ${last.totalReps}.` : ` New for you, so start with ${targetReps}.`;

  return { exerciseId: pick.id, exerciseName: pick.name, targetReps, reason, source: "rules" };
}
