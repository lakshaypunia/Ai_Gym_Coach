import { ExerciseCard } from "@/components/exercise/ExerciseCard";
import { EXERCISES } from "@/lib/exercises/list";

export default function WorkoutPickerPage() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="mb-2 text-3xl font-semibold tracking-tight">Choose an exercise</h1>
      <p className="mb-8 text-sm text-muted">
        Your camera feed stays on-device — pose data never leaves the browser.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {EXERCISES.filter((exercise) => !exercise.requiresGym).map((exercise) => (
          <ExerciseCard key={exercise.id} exercise={exercise} />
        ))}
      </div>

      <h2 className="mb-2 mt-12 text-xl font-semibold tracking-tight">Gym equipment</h2>
      <p className="mb-6 text-sm text-muted">Barbell, bench and cable-machine exercises.</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {EXERCISES.filter((exercise) => exercise.requiresGym).map((exercise) => (
          <ExerciseCard key={exercise.id} exercise={exercise} />
        ))}
      </div>
    </div>
  );
}
