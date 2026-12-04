/**
 * Spoken feedback via the Web Speech API. Client-side only, zero network
 * latency (needed for cues that fire mid-set). No-ops on the server or in
 * browsers without speech synthesis support.
 *
 * Two priorities:
 *  - "cue"          — form corrections and rep numbers. Rate-limited
 *                     (`minGapMs`), dropped while cues are disabled, and never
 *                     allowed to interrupt an announcement. A cue may replace
 *                     an earlier cue.
 *  - "announcement" — "Set complete…", the summary ▶ Play, "Next up…".
 *                     Always plays and cancels any cue in progress.
 *
 * `stopSpeaking()` cancels everything and disables cues until
 * `setCuesEnabled(true)` — called when a set ends, so no posture cue can play
 * behind the summary popup.
 */

export type SpeechPriority = "cue" | "announcement";

interface SpeakOptions {
  priority?: SpeechPriority;
  /** Minimum gap between cues. Ignored for announcements. */
  minGapMs?: number;
}

let lastCueAt = -Infinity;
let cuesEnabled = true;
let currentAnnouncement: SpeechSynthesisUtterance | null = null;

function getSynth(): SpeechSynthesis | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  return window.speechSynthesis;
}

export function speak(text: string, { priority = "cue", minGapMs = 1500 }: SpeakOptions = {}): void {
  const synth = getSynth();
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") return;

  if (priority === "cue") {
    if (!cuesEnabled) return;
    if (currentAnnouncement && synth.speaking) return; // never talk over an announcement
    const now = Date.now();
    if (now - lastCueAt < minGapMs) return;
    synth.cancel(); // replace any earlier cue still queued
    lastCueAt = now;
  } else {
    synth.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.1;
  if (priority === "announcement") {
    currentAnnouncement = utterance;
    const clear = () => {
      if (currentAnnouncement === utterance) currentAnnouncement = null;
    };
    utterance.onend = clear;
    utterance.onerror = clear;
  }
  synth.speak(utterance);
}

/** Cancels anything speaking or queued and blocks cues until re-enabled. */
export function stopSpeaking(): void {
  cuesEnabled = false;
  currentAnnouncement = null;
  getSynth()?.cancel();
}

export function setCuesEnabled(enabled: boolean): void {
  cuesEnabled = enabled;
}

/** Test helper: restores the module's initial state. */
export function resetSpeechStateForTests(): void {
  lastCueAt = -Infinity;
  cuesEnabled = true;
  currentAnnouncement = null;
}
