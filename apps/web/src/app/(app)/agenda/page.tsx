import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { AgendaScreen } from "./agenda-screen";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <AgendaScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Tarefas" />
      <EmptyState>A agenda aparece aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
