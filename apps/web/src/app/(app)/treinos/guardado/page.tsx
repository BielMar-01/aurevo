import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { SavedScreen } from "./saved-screen";

export const metadata: Metadata = { title: "Fichas e exercícios" };

/**
 * Fichas e exercícios lidos do que está guardado no aparelho (RN-203). É para onde o service worker
 * leva quem abre Fichas ou Exercícios sem internet; com rede, essas telas continuam as de sempre.
 */
export default async function SavedPage() {
  await connection();
  const supabase = await createClient();

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <SavedScreen userId={data.claims.sub} />;
  }

  return (
    <>
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <EmptyState>As fichas aparecem aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
