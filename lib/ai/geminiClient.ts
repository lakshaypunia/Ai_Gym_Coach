import "server-only";
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI, type GenerateContentConfig } from "@google/genai";

interface ServiceAccountCredentials {
  project_id: string;
  client_email: string;
  private_key: string;
}

// GOOGLE_APPLICATION_CREDENTIALS (the standard GCP env var name) lets a
// deploy target point at wherever it mounts the key — e.g. Render's "Secret
// Files" feature mounts uploaded files at /etc/secrets/<filename>, which
// isn't the repo root. Falls back to ./secrets.json for local dev.
const CREDENTIALS_PATH =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ?? path.join(process.cwd(), "secrets.json");

// gemini-2.5-flash was retired on Vertex AI on 20 Oct 2026. Override with
// GEMINI_MODEL when Google releases or retires models.
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

let cachedClient: GoogleGenAI | null = null;

function loadCredentials(): ServiceAccountCredentials {
  // The path is env-derived (deployment-specific, see the const above), so
  // Turbopack can't statically resolve it and would otherwise conservatively
  // trace/bundle the whole project as server output. This is a plain runtime
  // file read, not something that needs tracing.
  const raw = fs.readFileSync(/* turbopackIgnore: true */ CREDENTIALS_PATH, "utf-8");
  return JSON.parse(raw) as ServiceAccountCredentials;
}

/**
 * Lazily creates and caches a Google Gen AI client in Vertex AI mode,
 * authenticated with the GCP service account key in secrets.json (project
 * root, gitignored, never committed).
 *
 * v1.1: moved from `@google-cloud/vertexai`, whose Generative AI module
 * Google removed on 24 Jun 2026, to `@google/genai` — Google's replacement.
 * Server-side only: this module reads a local file via `node:fs`, so it can
 * only ever be imported from a Route Handler, never a `"use client"`
 * component.
 */
function getClient(): GoogleGenAI {
  if (!cachedClient) {
    const credentials = loadCredentials();
    cachedClient = new GoogleGenAI({
      vertexai: true,
      project: credentials.project_id,
      location: process.env.GEMINI_LOCATION ?? "us-central1",
      googleAuthOptions: {
        credentials: {
          client_email: credentials.client_email,
          private_key: credentials.private_key,
        },
      },
    });
  }
  return cachedClient;
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
}

/**
 * Sends one prompt to Gemini and returns the reply text (trimmed, possibly
 * empty). Pass `config` for structured output, e.g. a JSON response schema.
 * Throws on network/auth/model errors — callers fall back to rule-based text.
 */
export async function generateText(prompt: string, config?: GenerateContentConfig): Promise<string> {
  const response = await getClient().models.generateContent({
    model: getGeminiModelName(),
    contents: prompt,
    config,
  });
  return (response.text ?? "").trim();
}
