import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { FocusScreen } from "./focus-screen";

export const metadata: Metadata = { title: "Foco" };

export default async function FocusPage() {
  await connection();
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <FocusScreen userId={data.claims.sub} />;
  }
  return (
    <>
      <PageHeader title="Foco" />
      <EmptyState>O foco aparece aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
