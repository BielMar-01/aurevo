import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { ListsScreen } from "./lists-screen";

export const metadata: Metadata = { title: "Listas" };

export default async function ListsPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <ListsScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Minhas" accent="listas" />
      <EmptyState>As listas aparecem aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
