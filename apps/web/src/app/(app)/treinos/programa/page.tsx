import { todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadPrograms } from "@/lib/server/programs";
import { loadPlans, loadWorkoutHistory } from "@/lib/server/workouts";
import { pageSession } from "../../dinheiro/money-session";
import { WorkoutTabs } from "../workout-tabs";
import { ProgramScreen } from "./program-screen";

export const metadata: Metadata = { title: "Programa de treino" };

export default async function ProgramPage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
        <EmptyState>Os programas aparecem aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { supabase, userId } = session;
  const [programs, { plans }, history] = await Promise.all([
    loadPrograms(supabase, userId),
    loadPlans(supabase, userId),
    loadWorkoutHistory(supabase, userId),
  ]);
  // Só importa o dia (em São Paulo) e a ficha de cada treino já feito.
  const logs = history.map((w) => ({ day: todayInSaoPaulo(new Date(w.startedAt)), planId: w.planId ?? null }));
  return (
    <>
      <WorkoutTabs current="/treinos/programa" />
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <div className="mx-auto max-w-2xl">
        <ProgramScreen
          programs={programs}
          plans={plans
            .filter((p) => !p.group)
            .map((p) => ({ id: p.id, name: p.parentId ? `${plans.find((m) => m.id === p.parentId)?.name ?? ""} · ${p.name}` : p.name }))}
          logs={logs}
          today={todayInSaoPaulo()}
        />
      </div>
    </>
  );
}
