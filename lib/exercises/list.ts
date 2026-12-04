export type MuscleGroup = "arms" | "legs" | "chest" | "shoulders" | "back";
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
  /** Needs gym equipment (barbell, bench, cable machine). Shown in a separate
   *  picker section and never suggested after a home workout. */
  requiresGym: boolean;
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
    requiresGym: false,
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
    requiresGym: false,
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
    requiresGym: false,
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
    requiresGym: false,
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
    requiresGym: false,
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
    requiresGym: false,
  },

  // ----- Gym equipment (v1.2) -----
  {
    id: "bench_press",
    name: "Barbell Bench Press",
    description: "Elbow lockout tracking on the bench with a wrists-over-elbows check.",
    icon: "🏋️‍♂️",
    muscleGroup: "chest",
    region: "upper",
    defaultTargetReps: 8,
    cameraTip: "Place the camera side-on to the bench, level with it, whole body in frame.",
    requiresGym: true,
  },
  {
    id: "lat_pulldown",
    name: "Lat Pulldown",
    description: "Cable-machine pull tracking with an even-pull check.",
    icon: "🔽",
    muscleGroup: "back",
    region: "upper",
    defaultTargetReps: 10,
    cameraTip: "Face the camera from in front of the machine, arms and bar fully in frame.",
    requiresGym: true,
  },
  {
    id: "deadlift",
    name: "Barbell Deadlift",
    description: "Hip-hinge tracking with bar-close and don't-squat-it checks.",
    icon: "🏗️",
    muscleGroup: "back",
    region: "lower",
    defaultTargetReps: 6,
    cameraTip: "Stand side-on to the camera with your full body and the bar in frame.",
    requiresGym: true,
  },
  {
    id: "barbell_row",
    name: "Barbell Row",
    description: "Bent-over pull tracking with a hinge-depth check.",
    icon: "🚣",
    muscleGroup: "back",
    region: "upper",
    defaultTargetReps: 10,
    cameraTip: "Stand side-on to the camera with your full body in frame.",
    requiresGym: true,
  },
  {
    id: "tricep_pushdown",
    name: "Tricep Pushdown",
    description: "Cable elbow-extension tracking with elbows-pinned and stand-tall checks.",
    icon: "⬇️",
    muscleGroup: "arms",
    region: "upper",
    defaultTargetReps: 12,
    cameraTip: "Stand side-on to the camera with your head to knees in frame.",
    requiresGym: true,
  },
];

export function getExerciseById(id: string): ExerciseSummary | undefined {
  return EXERCISES.find((exercise) => exercise.id === id);
}
