import { EXERCISES } from "@/lib/exercises/list";
import type { NextExerciseSuggestion } from "@/lib/recommend/nextExercise";
import type { SessionStats } from "./types";

export function buildNextExercisePrompt(
  justCompleted: SessionStats,
  history: SessionStats[],
  ruleSuggestion: NextExerciseSuggestion,
): string {
  const allowed = EXERCISES.filter((e) => e.id !== justCompleted.exerciseId).map((e) => ({
    id: e.id,
    name: e.name,
    muscleGroup: e.muscleGroup,
  }));
  return `You are a fitness coach. The user just finished a set. Choose the ONE exercise they should do next, and a rep target.
Rules: pick only from the allowed list; prefer a different muscle group than the one just trained; targetReps must be a whole number from 3 to 30; reason is one short, friendly sentence (max 200 characters).
A rule-based coach suggested: ${JSON.stringify({ exerciseId: ruleSuggestion.exerciseId, targetReps: ruleSuggestion.targetReps })} — use it unless the data gives a clear reason to choose differently.
Allowed exercises: ${JSON.stringify(allowed)}
Just completed: ${JSON.stringify(justCompleted)}
Recent history (newest first): ${JSON.stringify(history)}
Reply with JSON only: {"exerciseId": string, "targetReps": number, "reason": string}`;
}
