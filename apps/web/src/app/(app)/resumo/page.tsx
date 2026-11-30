import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { WeekScreen } from "./week-screen";

export const metadata: Metadata = { title: "Resumo da semana" };

export default async function WeekPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <WeekScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Resumo da semana" />
      <EmptyState>O resumo aparece aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
