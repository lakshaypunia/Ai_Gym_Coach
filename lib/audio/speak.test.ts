import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetSpeechStateForTests, setCuesEnabled, speak, stopSpeaking } from "./speak";

class FakeUtterance {
  rate = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

function createFakeSynth() {
  const synth = {
    speaking: false,
    spoken: [] as FakeUtterance[],
    cancel: vi.fn(() => {
      synth.speaking = false;
    }),
    speak(utterance: FakeUtterance) {
      synth.spoken.push(utterance);
      synth.speaking = true;
    },
  };
  return synth;
}

describe("speak", () => {
  let synth: ReturnType<typeof createFakeSynth>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T10:00:00Z"));
    synth = createFakeSynth();
    vi.stubGlobal("window", { speechSynthesis: synth });
    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    resetSpeechStateForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const texts = () => synth.spoken.map((u) => u.text);

  it("never lets a cue interrupt an announcement", () => {
    speak("Set complete, 10 reps", { priority: "announcement" });
    vi.advanceTimersByTime(5000);
    speak("Keep your elbow tucked in");
    expect(texts()).toEqual(["Set complete, 10 reps"]);
    expect(synth.cancel).toHaveBeenCalledTimes(1); // only the announcement's own cancel
  });

  it("allows cues again once the announcement has finished", () => {
    speak("Set complete, 10 reps", { priority: "announcement" });
    synth.spoken[0].onend?.();
    synth.speaking = false;
    speak("Keep your elbow tucked in");
    expect(texts()).toEqual(["Set complete, 10 reps", "Keep your elbow tucked in"]);
  });

  it("lets an announcement cancel a cue in progress", () => {
    speak("Push your knees out");
    speak("Set complete, 5 reps", { priority: "announcement" });
    expect(texts()).toEqual(["Push your knees out", "Set complete, 5 reps"]);
    expect(synth.cancel).toHaveBeenCalledTimes(2);
  });

  it("blocks cues after stopSpeaking() until they are re-enabled", () => {
    stopSpeaking();
    speak("Keep your chest up");
    expect(texts()).toEqual([]);

    setCuesEnabled(true);
    speak("Keep your chest up");
    expect(texts()).toEqual(["Keep your chest up"]);
  });

  it("still plays announcements after stopSpeaking()", () => {
    stopSpeaking();
    speak("Set complete, 8 reps", { priority: "announcement" });
    expect(texts()).toEqual(["Set complete, 8 reps"]);
  });

  it("rate-limits cues with minGapMs", () => {
    speak("1");
    vi.advanceTimersByTime(1000);
    speak("2");
    vi.advanceTimersByTime(600);
    speak("3");
    expect(texts()).toEqual(["1", "3"]);
  });
});
