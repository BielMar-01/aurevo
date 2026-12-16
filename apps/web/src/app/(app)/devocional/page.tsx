import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { DevotionalScreen } from "./devotional-screen";

export const metadata: Metadata = { title: "Devocional" };

export default async function DevotionalPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <DevotionalScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Meu" accent="devocional" subtitle="Um momento de silêncio, fé e propósito." />
      <EmptyState>O devocional aparece aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
