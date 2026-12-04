import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { ReviewScreen } from "./review-screen";

export const metadata: Metadata = { title: "Revisão da semana" };

export default async function ReviewPage() {
  await connection();
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect("/entrar");
    return <ReviewScreen userId={data.claims.sub} />;
  }
  return (
    <>
      <PageHeader title="Revisão da semana" />
      <EmptyState>A revisão aparece aqui quando as contas estiverem ativadas.</EmptyState>
    </>
  );
}
