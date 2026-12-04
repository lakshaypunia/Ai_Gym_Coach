import { notFound } from "next/navigation";
import { WorkoutSession } from "@/components/camera/WorkoutSession";
import { getExerciseById } from "@/lib/exercises/list";

export default async function WorkoutSessionPage({
  params,
}: PageProps<"/workout/[exerciseId]">) {
  const { exerciseId } = await params;
  const exercise = getExerciseById(exerciseId);

  if (!exercise) {
    notFound();
  }

  // Keyed by id so moving to another exercise (e.g. from the "Next up" card)
  // mounts a fresh session instead of reusing the previous one's state.
  return <WorkoutSession key={exercise.id} exercise={exercise} />;
}
