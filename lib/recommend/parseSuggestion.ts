import type { ExerciseSummary } from "@/lib/exercises/list";
import type { NextExerciseSuggestion } from "./nextExercise";

export const AI_MIN_TARGET_REPS = 3;
export const AI_MAX_TARGET_REPS = 30;
export const AI_MAX_REASON_LENGTH = 200;

/**
 * Validates a Gemini next-exercise reply. Returns null (caller falls back to
 * the rule-based suggestion) unless: the id is a known exercise other than
 * `excludeId`, targetReps is an integer from 3 to 30, and reason is a
 * non-empty string of at most 200 characters. Accepts a JSON string or an
 * already-parsed object.
 */
export function parseSuggestion(
  raw: unknown,
  exercises: ExerciseSummary[],
  excludeId?: string,
): NextExerciseSuggestion | null {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;

  const { exerciseId, targetReps, reason } = value as Record<string, unknown>;
  if (typeof exerciseId !== "string" || exerciseId === excludeId) return null;
  const exercise = exercises.find((e) => e.id === exerciseId);
  if (!exercise) return null;
  if (
    typeof targetReps !== "number" ||
    !Number.isInteger(targetReps) ||
    targetReps < AI_MIN_TARGET_REPS ||
    targetReps > AI_MAX_TARGET_REPS
  ) {
    return null;
  }
  if (typeof reason !== "string") return null;
  const trimmed = reason.trim();
  if (!trimmed || trimmed.length > AI_MAX_REASON_LENGTH) return null;

  return { exerciseId, exerciseName: exercise.name, targetReps, reason: trimmed, source: "ai" };
}
