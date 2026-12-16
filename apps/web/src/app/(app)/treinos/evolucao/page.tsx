import { Heading } from "@/components/ui";
import { exerciseProgress, timeRecords, todayInSaoPaulo, weeklyStats } from "@aurevo/core";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadSharedSpaces } from "@/lib/server/couple";
import { loadMeasures } from "@/lib/server/measures";
import { loadHabitLink, loadWorkoutHistory } from "@/lib/server/workouts";
import { pageSession } from "../../dinheiro/money-session";
import { WorkoutTabs } from "../workout-tabs";
import { HabitLink } from "./habit-link";
import { History } from "./history";
import { duration } from "../log-text";
import { Measures } from "./measures";
import { ExerciseRecords, TimeRecords, WeekChart } from "./progress";

export const metadata: Metadata = { title: "Evolução" };

export default async function ProgressPage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
        <EmptyState>A evolução aparece aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { supabase, userId } = session;
  const spaces = await loadSharedSpaces(supabase, userId);
  const [workouts, link, measures] = await Promise.all([
    loadWorkoutHistory(supabase, userId),
    loadHabitLink(supabase, userId, spaces),
    loadMeasures(supabase, userId),
  ]);
  const weeks = weeklyStats(workouts, todayInSaoPaulo());
  const current = weeks.at(-1)!;
  const exercises = exerciseProgress(workouts);
  const records = timeRecords(workouts);

  return (
    <>
      <WorkoutTabs current="/treinos/evolucao" />
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <div className="mx-auto max-w-2xl">
        {workouts.length === 0 ? (
          <EmptyState>
            Nenhum treino guardado ainda. Depois do primeiro, a sua evolução aparece aqui.
          </EmptyState>
        ) : (
          <>
            <section aria-label="Nesta semana" className="sticky-note mb-4">
              <Heading level={2}>Nesta semana</Heading>
              <p className="font-display text-lg">
                {current.count} {current.count === 1 ? "treino" : "treinos"}
                {current.count > 0 && `, ${duration(current.seconds)}`}. Desde o começo, {workouts.length}.
              </p>
            </section>
            <WeekChart weeks={weeks} />
          </>
        )}
        <Measures measures={measures} today={todayInSaoPaulo()} />
        <HabitLink habits={link.habits} current={link.habitId} />
        {exercises.length > 0 && (
          <section className="card mb-4 py-3">
            <Heading level={2}>Recordes por exercício</Heading>
            <ExerciseRecords exercises={exercises} />
          </section>
        )}
        {records.length > 0 && (
          <section className="card mb-4 py-3">
            <Heading level={2}>Recordes por tempo</Heading>
            <TimeRecords records={records} />
          </section>
        )}
        {workouts.length > 0 && (
          <section className="card mb-4 py-3">
            <Heading level={2}>Histórico</Heading>
            <p className="text-[0.8125rem] text-ink-muted">Só você vê.</p>
            <History workouts={workouts} />
          </section>
        )}
      </div>
    </>
  );
}
