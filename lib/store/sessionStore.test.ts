import { beforeEach, describe, expect, it } from "vitest";
import { useSessionStore } from "./sessionStore";

describe("sessionStore set lifecycle", () => {
  beforeEach(() => useSessionStore.getState().reset());

  it("starts in the active phase", () => {
    expect(useSessionStore.getState().phase).toBe("active");
  });

  it("startNewSet() clears reps and violations, restarts the clock and reactivates", () => {
    const store = useSessionStore.getState();
    store.incrementRep();
    store.incrementRep();
    store.recordViolation("elbow_drift", "Keep your elbow tucked in");
    store.setPhase("summary");

    const before = Date.now();
    useSessionStore.getState().startNewSet();
    const state = useSessionStore.getState();

    expect(state.repCount).toBe(0);
    expect(state.violationCounts).toEqual({});
    expect(state.phase).toBe("active");
    expect(state.sessionStartedAt).not.toBeNull();
    expect(state.sessionStartedAt!).toBeGreaterThanOrEqual(before);
  });

  it("reset() returns to the active phase", () => {
    useSessionStore.getState().setPhase("summary");
    useSessionStore.getState().reset();
    expect(useSessionStore.getState().phase).toBe("active");
  });
});

describe("sessionStore side reps", () => {
  beforeEach(() => useSessionStore.getState().reset());

  it("counts reps per side and in total", () => {
    const { incrementRep } = useSessionStore.getState();
    incrementRep("left");
    incrementRep("right");
    incrementRep("left");
    incrementRep();
    const state = useSessionStore.getState();
    expect(state.repCount).toBe(4);
    expect(state.sideReps).toEqual({ left: 2, right: 1 });
  });

  it("startNewSet() clears side reps", () => {
    useSessionStore.getState().incrementRep("right");
    useSessionStore.getState().startNewSet();
    expect(useSessionStore.getState().sideReps).toEqual({ left: 0, right: 0 });
  });
});
