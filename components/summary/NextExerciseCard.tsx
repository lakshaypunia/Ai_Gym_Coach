"use client";

import { useEffect, useState } from "react";
import { getExerciseById } from "@/lib/exercises/list";
import { getHistory } from "@/lib/storage/history";
import {
  allowedNextExercises,
  recommendNextExercise,
  type NextExerciseSuggestion,
} from "@/lib/recommend/nextExercise";
import { parseSuggestion } from "@/lib/recommend/parseSuggestion";
import type { SessionStats } from "@/lib/ai/types";

const AI_TIMEOUT_MS = 5000;
const HISTORY_LIMIT = 10;

interface NextExerciseCardProps {
  stats: SessionStats;
  onStart: (exerciseId: string) => void;
}

/**
 * "Next up" card in the session summary. Shows the rule-based suggestion
 * immediately (computed on the client from local history), then replaces it
 * with Gemini's pick if a valid one arrives within 5 s.
 */
export function NextExerciseCard({ stats, onStart }: NextExerciseCardProps) {
  const [suggestion, setSuggestion] = useState<NextExerciseSuggestion>(() =>
    recommendNextExercise({ justCompleted: stats, history: getHistory() }),
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
    // Send only the aggregate SessionStats fields — no ids, dates or summaries.
    const history: SessionStats[] = getHistory()
      .slice(0, HISTORY_LIMIT)
      .map(({ exerciseId, exerciseName, totalReps, durationSec, formViolations }) => ({
        exerciseId,
        exerciseName,
        totalReps,
        durationSec,
        formViolations,
      }));

    fetch("/api/next-exercise", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ justCompleted: stats, history }),
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data: { suggestion?: unknown; fallback?: boolean }) => {
        if (data.fallback) return; // server used the same rules; keep what's shown
        const parsed = parseSuggestion(data.suggestion, allowedNextExercises(stats.exerciseId), stats.exerciseId);
        if (parsed) setSuggestion(parsed);
      })
      .catch(() => {
        // Timeout or network error: the rule-based suggestion stays.
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exercise = getExerciseById(suggestion.exerciseId);

  return (
    <div className="mt-4 rounded-lg bg-background px-4 py-3 ring-1 ring-border">
      <div className="mb-1 flex items-center gap-2">
        <span aria-hidden className="text-base">
          {exercise?.icon ?? "✨"}
        </span>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-accent">Next up</h3>
      </div>
      <p className="text-sm font-semibold">
        {suggestion.exerciseName} · {suggestion.targetReps} reps
      </p>
      <p className="mt-0.5 text-xs leading-5 text-muted">{suggestion.reason}</p>
      <button
        type="button"
        onClick={() => onStart(suggestion.exerciseId)}
        className="mt-3 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-foreground shadow-sm shadow-accent/20 transition-transform hover:scale-[1.03] active:scale-[0.98]"
      >
        Start {suggestion.exerciseName} →
      </button>
    </div>
  );
}
