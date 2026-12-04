import { create } from "zustand";

export type SessionStatus = "idle" | "requesting-camera" | "camera-ready" | "camera-error";

/** Workout flow, separate from camera `status`: "active" while a set is in
 *  progress, "summary" once the user ends it (tracking, rep counting and
 *  voice cues are paused until the next set starts). */
export type SessionPhase = "active" | "summary";

export interface ViolationCount {
  ruleId: string;
  message: string;
  count: number;
}

interface SessionState {
  status: SessionStatus;
  cameraError: string | null;
  exerciseId: string | null;
  repCount: number;
  feedbackMessage: string | null;
  sessionStartedAt: number | null;
  violationCounts: Record<string, ViolationCount>;
  phase: SessionPhase;

  setStatus: (status: SessionStatus) => void;
  setPhase: (phase: SessionPhase) => void;
  /** Starts a fresh set: clears reps and violations, restarts the clock. */
  startNewSet: () => void;
  setCameraError: (message: string | null) => void;
  setExerciseId: (exerciseId: string | null) => void;
  incrementRep: () => void;
  setFeedbackMessage: (message: string | null) => void;
  markSessionStarted: () => void;
  recordViolation: (ruleId: string, message: string) => void;
  reset: () => void;
}

const initialState = {
  status: "idle" as SessionStatus,
  cameraError: null,
  exerciseId: null,
  repCount: 0,
  feedbackMessage: null,
  sessionStartedAt: null,
  violationCounts: {},
  phase: "active" as SessionPhase,
};

export const useSessionStore = create<SessionState>((set) => ({
  ...initialState,

  setStatus: (status) => set({ status }),
  setPhase: (phase) => set({ phase }),
  startNewSet: () =>
    set({ repCount: 0, violationCounts: {}, sessionStartedAt: Date.now(), phase: "active" }),
  setCameraError: (cameraError) => set({ cameraError, status: cameraError ? "camera-error" : "idle" }),
  setExerciseId: (exerciseId) => set({ exerciseId }),
  incrementRep: () => set((state) => ({ repCount: state.repCount + 1 })),
  setFeedbackMessage: (feedbackMessage) => set({ feedbackMessage }),
  markSessionStarted: () =>
    set((state) => (state.sessionStartedAt ? state : { sessionStartedAt: Date.now() })),
  recordViolation: (ruleId, message) =>
    set((state) => {
      const existing = state.violationCounts[ruleId];
      return {
        violationCounts: {
          ...state.violationCounts,
          [ruleId]: { ruleId, message, count: (existing?.count ?? 0) + 1 },
        },
      };
    }),
  reset: () => set(initialState),
}));
