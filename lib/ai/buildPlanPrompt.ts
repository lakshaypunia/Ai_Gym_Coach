import { EXERCISES } from "@/lib/exercises/list";
import type { SessionStats } from "./types";

/** "bicep curl, squat, push-up, … or lateral raise" — built from the exercise
 *  list so new exercises appear in the prompt automatically. */
export function exerciseNameList(): string {
  const names = EXERCISES.map(
    (exercise) => exercise.name.toLowerCase() + (exercise.requiresGym ? " (gym)" : ""),
  );
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")}, or ${names[names.length - 1]}`;
}

/**
 * `history` is the last N completed sessions, newest first. The "first-ever
 * session" case is handled explicitly (rather than letting Gemini see an
 * empty array and guess), matching plan.md §11's testing note.
 */
export function buildPlanPrompt(history: SessionStats[]): string {
  if (history.length === 0) {
    return `You are a fitness coach. This user has no workout history yet — this would be their first session ever on this app. Suggest a beginner-friendly starter session: which exercise to try first (${exerciseNameList()}), a modest rep/set target, and one general form cue to focus on. Prefer exercises not marked (gym), since they may be training at home. Keep it to 2-3 sentences.`;
  }

  return `You are a fitness coach. Based on this workout history, suggest today's session: which exercise(s) from ${exerciseNameList()}, rough rep/set targets, and one specific form cue to focus on. Keep it to 2-3 sentences.
History: ${JSON.stringify(history)}`;
}
