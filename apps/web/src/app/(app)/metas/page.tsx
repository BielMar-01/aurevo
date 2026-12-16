import { todayInSaoPaulo } from "@aurevo/core";
import { TaskTabs } from "../tarefas/task-tabs";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadGoals } from "@/lib/server/goals";
import { pageSession } from "../dinheiro/money-session";
import { GoalsScreen } from "./goals-screen";

export const metadata: Metadata = { title: "Metas de vida" };

export default async function GoalsPage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
      <TaskTabs />
        <PageHeader title="Metas de vida" />
        <EmptyState>As metas aparecem aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { goals, candidates } = await loadGoals(session.supabase, session.userId);
  return (
    <>
      <TaskTabs />
      <PageHeader title="Metas de vida" />
      <GoalsScreen goals={goals} candidates={candidates} today={todayInSaoPaulo()} />
    </>
  );
}
