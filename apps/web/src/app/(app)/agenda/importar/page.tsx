import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { TaskTabs } from "../../tarefas/task-tabs";
import { ImportCalendar } from "./import-calendar";

export const metadata: Metadata = { title: "Importar calendário" };

export default async function ImportCalendarPage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return (
      <>
        <PageHeader title="Tarefas" />
        <EmptyState>A importação aparece aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return (
    <>
      <PageHeader title="Tarefas" />
      <TaskTabs current="/agenda" />
      <ImportCalendar userId={data.claims.sub} />
    </>
  );
}
