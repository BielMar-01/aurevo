import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { HabitsScreen } from "./habits-screen";

export const metadata: Metadata = { title: "Hábitos" };

export default async function HabitsPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <HabitsScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Hábitos" />
      <EmptyState>Os hábitos aparecem aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
