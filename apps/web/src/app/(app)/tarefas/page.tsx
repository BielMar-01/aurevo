import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { TasksScreen } from "./tasks-screen";

export const metadata: Metadata = { title: "Tarefas" };

export default async function TasksPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <TasksScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Tarefas" />
      <EmptyState>As tarefas aparecem aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
