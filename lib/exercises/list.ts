export type MuscleGroup = "arms" | "legs" | "chest" | "shoulders";
export type BodyRegion = "upper" | "lower";

export interface ExerciseSummary {
  id: string;
  name: string;
  description: string;
  icon: string;
  /** Used by the next-exercise recommender to rotate muscle groups. */
  muscleGroup: MuscleGroup;
  region: BodyRegion;
  /** Suggested reps when the user has never done this exercise. */
  defaultTargetReps: number;
  /** One-line camera placement tip shown on the workout page. */
  cameraTip: string;
}

// Lightweight metadata for the picker UI and the recommender. Full FSM
// configs (angle thresholds, form rules) live in lib/exercises/configs.ts.
export const EXERCISES: ExerciseSummary[] = [
  {
    id: "bicep_curl",
    name: "Bicep Curl",
    description: "Elbow flexion/extension rep counting with elbow-tuck form check.",
    icon: "💪",
    muscleGroup: "arms",
    region: "upper",
    defaultTargetReps: 12,
    cameraTip: "Face the camera with your left arm fully in frame.",
  },
  {
    id: "squat",
    name: "Squat",
    description: "Hip-knee-ankle depth tracking with knee-valgus and torso-lean checks.",
    icon: "🦵",
    muscleGroup: "legs",
    region: "lower",
    defaultTargetReps: 12,
    cameraTip: "Face the camera with your full body in frame.",
  },
  {
    id: "pushup",
    name: "Push-up",
    description: "Shoulder-elbow-wrist tracking with hip-sag form check.",
    icon: "🤸",
    muscleGroup: "chest",
    region: "upper",
    defaultTargetReps: 10,
    cameraTip: "Turn side-on to the camera with your full body in frame.",
  },
  {
    id: "lunge",
    name: "Lunge",
    description: "Front-knee depth tracking with torso-upright and knee-over-toes checks.",
    icon: "🏃",
    muscleGroup: "legs",
    region: "lower",
    defaultTargetReps: 10,
    cameraTip: "Stand side-on to the camera with your full body in frame.",
  },
  {
    id: "shoulder_press",
    name: "Shoulder Press",
    description: "Elbow lockout tracking overhead with lean-back and even-press checks.",
    icon: "🏋️",
    muscleGroup: "shoulders",
    region: "upper",
    defaultTargetReps: 10,
    cameraTip: "Face the camera with your head to hips in frame.",
  },
  {
    id: "lateral_raise",
    name: "Lateral Raise",
    description: "Arm-abduction tracking with shoulder-height and straight-arm checks.",
    icon: "🙆",
    muscleGroup: "shoulders",
    region: "upper",
    defaultTargetReps: 12,
    cameraTip: "Face the camera with both arms fully in frame.",
  },
];

export function getExerciseById(id: string): ExerciseSummary | undefined {
  return EXERCISES.find((exercise) => exercise.id === id);
}
