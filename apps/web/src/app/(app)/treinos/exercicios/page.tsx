import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadExercises, loadPlans } from "@/lib/server/workouts";
import { pageSession } from "../../dinheiro/money-session";
import { WorkoutTabs } from "../workout-tabs";
import { ExerciseLibrary } from "./exercise-library";

export const metadata: Metadata = { title: "Exercícios" };

export default async function ExercisesPage({
  searchParams,
}: {
  searchParams: Promise<{ busca?: string }>;
}) {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
        <EmptyState>Os exercícios aparecem aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const [exercises, { plans }] = await Promise.all([
    loadExercises(session.supabase, session.userId),
    loadPlans(session.supabase, session.userId),
  ]);

  return (
    <>
      <WorkoutTabs current="/treinos/exercicios" />
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <div className="mx-auto max-w-2xl">
        <ExerciseLibrary
          exercises={exercises}
          initialText={(await searchParams).busca?.slice(0, 60)}
          plans={plans.filter((plan) => plan.mine).map(({ id, name }) => ({ id, name }))}
        />
      </div>
    </>
  );
}
