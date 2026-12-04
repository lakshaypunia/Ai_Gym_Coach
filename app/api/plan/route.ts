import { generateText } from "@/lib/ai/geminiClient";
import { buildPlanPrompt } from "@/lib/ai/buildPlanPrompt";
import { fallbackPlan } from "@/lib/ai/fallbacks";
import type { SessionStats } from "@/lib/ai/types";

export async function POST(req: Request) {
  const history = (await req.json()) as SessionStats[];

  try {
    const plan = await generateText(buildPlanPrompt(history));
    if (!plan) throw new Error("Empty response from Gemini");
    return Response.json({ plan });
  } catch (error) {
    console.error("POST /api/plan failed, using fallback plan:", error);
    return Response.json({ plan: fallbackPlan(history), fallback: true });
  }
}
