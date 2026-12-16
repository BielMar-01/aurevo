import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { TrainScreen } from "./train-screen";

export const metadata: Metadata = { title: "Treinar" };

export default async function TrainPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <TrainScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <EmptyState>Os treinos aparecem aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
