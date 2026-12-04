import { generateText } from "@/lib/ai/geminiClient";
import { buildSummaryPrompt } from "@/lib/ai/buildSummaryPrompt";
import { fallbackSummary } from "@/lib/ai/fallbacks";
import type { SessionStats } from "@/lib/ai/types";

export async function POST(req: Request) {
  const stats = (await req.json()) as SessionStats;

  try {
    const feedback = await generateText(buildSummaryPrompt(stats));
    if (!feedback) throw new Error("Empty response from Gemini");
    return Response.json({ feedback });
  } catch (error) {
    console.error("POST /api/feedback failed, using fallback summary:", error);
    return Response.json({ feedback: fallbackSummary(stats), fallback: true });
  }
}
