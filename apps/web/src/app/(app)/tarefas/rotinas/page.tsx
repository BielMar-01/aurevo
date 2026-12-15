import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { TaskTabs } from "../task-tabs";
import { RoutineBuilder } from "./routine-builder";

export const metadata: Metadata = { title: "Montar uma rotina" };

export default async function RoutinePage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return (
      <>
        <PageHeader title="Tarefas" />
        <EmptyState>As rotinas aparecem aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return (
    <>
      <PageHeader title="Tarefas" />
      <TaskTabs current="/tarefas/rotinas" />
      <RoutineBuilder userId={data.claims.sub} />
    </>
  );
}
