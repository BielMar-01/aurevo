import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/sign-out-button";
import { loadSharedSpaces } from "@/lib/server/couple";
import { createClient } from "@/lib/supabase/server";
import { CoupleSection } from "./couple-section";
import { DeleteAccount } from "./delete-account";
import { FamilySection } from "./family-section";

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
  const shared = await loadSharedSpaces(supabase, data.claims.sub).catch(() => undefined);
  // Só um aviso: se não der para contar, a tela segue sem ele.
  const awaiting = shared?.family?.isGuardian
    ? Number((await supabase.rpc("kids_awaiting")).data ?? 0)
    : 0;

  return (
    <>
      <PageHeader title="Espaços" />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <section className="card">
          <h2 className="font-display text-2xl font-bold">Pessoal</h2>
          <p className="text-ink-muted">Só você vê.</p>
        </section>
        {shared === undefined ? (
          <EmptyState>
            Não consegui carregar o Casal e a Família. Atualize a página para tentar de novo.
          </EmptyState>
        ) : (
          <>
            <CoupleSection supabase={supabase} couple={shared.couple} />
            <FamilySection supabase={supabase} family={shared.family} awaiting={awaiting} />
          </>
        )}
        <Link href="/avisos" className="card flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-2xl font-bold">Avisos</span>
            <span className="text-ink-muted">Lembretes com o app fechado e horário de silêncio.</span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
        </Link>
        <section className="card">
          <h2 className="font-display text-2xl font-bold">Seus dados</h2>
          <p className="mt-1 text-ink-muted">
            Baixe uma cópia do que é seu. O arquivo tem informações pessoais: guarde com cuidado.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {/* Download de arquivo, não navegação entre telas. */}
            <a href="/api/export" download className="button-ghost">
              Todos os dados (JSON)
            </a>
            <a href="/api/export?formato=csv" download className="button-ghost">
              Lançamentos (planilha)
            </a>
          </div>
        </section>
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
