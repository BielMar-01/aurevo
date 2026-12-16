import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { CareScreen } from "./care-screen";

export const metadata: Metadata = { title: "Casa e pets" };

export default async function CarePage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return (
      <>
        <PageHeader title="Casa e pets" subtitle="Cuidados do lar e dos bichinhos." />
        <EmptyState>Casa e pets aparecem aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return <CareScreen userId={data.claims.sub} />;
}
