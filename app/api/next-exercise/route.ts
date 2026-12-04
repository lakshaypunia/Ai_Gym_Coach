import { Type } from "@google/genai";
import { generateText } from "@/lib/ai/geminiClient";
import { buildNextExercisePrompt } from "@/lib/ai/buildNextExercisePrompt";
import { allowedNextExercises, recommendNextExercise } from "@/lib/recommend/nextExercise";
import { parseSuggestion } from "@/lib/recommend/parseSuggestion";
import type { SessionStats } from "@/lib/ai/types";

const MAX_HISTORY = 10;

/**
 * POST { justCompleted: SessionStats, history: SessionStats[] }
 * -> { suggestion: NextExerciseSuggestion, fallback?: true }
 *
 * Always computes the rule-based suggestion first, then asks Gemini to pick
 * from the allowed exercise ids with a JSON schema. Any error or invalid
 * reply returns the rule-based suggestion with `fallback: true`. Only
 * aggregate SessionStats reach this route — never video or landmarks.
 */
export async function POST(req: Request) {
  const body = (await req.json()) as { justCompleted?: SessionStats; history?: SessionStats[] };
  const justCompleted = body.justCompleted;
  if (!justCompleted || typeof justCompleted.exerciseId !== "string") {
    return Response.json({ error: "justCompleted is required" }, { status: 400 });
  }
  const history = Array.isArray(body.history) ? body.history.slice(0, MAX_HISTORY) : [];
  const ruleSuggestion = recommendNextExercise({ justCompleted, history });
  const allowed = allowedNextExercises(justCompleted.exerciseId);

  try {
    const text = await generateText(buildNextExercisePrompt(justCompleted, history, ruleSuggestion), {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          exerciseId: { type: Type.STRING, enum: allowed.map((e) => e.id) },
          targetReps: { type: Type.INTEGER },
          reason: { type: Type.STRING },
        },
        required: ["exerciseId", "targetReps", "reason"],
      },
    });
    const suggestion = parseSuggestion(text, allowed, justCompleted.exerciseId);
    if (!suggestion) throw new Error(`Invalid next-exercise reply from Gemini: ${text.slice(0, 200)}`);
    return Response.json({ suggestion });
  } catch (error) {
    console.error("POST /api/next-exercise failed, using rule-based suggestion:", error);
    return Response.json({ suggestion: ruleSuggestion, fallback: true });
  }
}
