import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/sign-out-button";
import { loadCouple } from "@/lib/server/couple";
import { createClient } from "@/lib/supabase/server";
import { CoupleSection } from "./couple-section";
import { DeleteAccount } from "./delete-account";

export const metadata: Metadata = { title: "Espaços" };

export default async function SpacesPage() {
  await connection();
  const supabase = await createClient();

  if (!supabase) {
    return (
      <>
        <PageHeader title="Espaços" />
        <EmptyState>Entre com uma conta para ver seus espaços.</EmptyState>
      </>
    );
  }

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const couple = await loadCouple(supabase, data.claims.sub).catch(() => undefined);

  return (
    <>
      <PageHeader title="Espaços" />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <section className="card">
          <h2 className="font-display text-2xl font-bold">Pessoal</h2>
          <p className="text-ink-muted">Só você vê.</p>
        </section>
        {couple === undefined ? (
          <EmptyState>
            Não consegui carregar o Casal. Atualize a página para tentar de novo.
          </EmptyState>
        ) : (
          <CoupleSection supabase={supabase} couple={couple} />
        )}
        <div>
          <SignOutButton />
          <div className="mt-4">
            <DeleteAccount />
          </div>
        </div>
      </div>
    </>
  );
}
