import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { SearchScreen } from "./search-screen";

export const metadata: Metadata = { title: "Buscar" };

export default async function SearchPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <SearchScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Buscar" subtitle="Ache qualquer coisa que você já guardou." />
      <EmptyState>A busca aparece aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
