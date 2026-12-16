import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { DiaryScreen } from "./diary-screen";

export const metadata: Metadata = { title: "Diário" };

export default async function JournalPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <DiaryScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Meu" accent="diário" />
      <EmptyState>O diário aparece aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
