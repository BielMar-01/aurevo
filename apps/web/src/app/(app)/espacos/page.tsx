import { Heading } from "@/components/ui";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadSharedSpaces } from "@/lib/server/couple";
import { loadGroups } from "@/lib/server/groups";
import { createClient } from "@/lib/supabase/server";
import { CoupleSection } from "./couple-section";
import { FamilySection } from "./family-section";
import { GroupsSection } from "./groups-section";
import { SpaceTabs } from "./space-tabs";

export const metadata: Metadata = { title: "Espaços" };

export default async function SpacesPage() {
  await connection();
  const supabase = await createClient();

  if (!supabase) {
    return (
      <>
        <SpaceTabs current="/espacos" />
        <PageHeader title="Espaços" subtitle="Casal, família e grupos, cada um com o que escolher compartilhar." />
        <EmptyState>Entre com uma conta para ver seus espaços.</EmptyState>
      </>
    );
  }

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const shared = await loadSharedSpaces(supabase, data.claims.sub).catch(() => undefined);
  const groups = await loadGroups(supabase, data.claims.sub).catch(() => undefined);
  // Só um aviso: se não der para contar, a tela segue sem ele.
  const awaiting = shared?.family?.isGuardian
    ? Number((await supabase.rpc("kids_awaiting")).data ?? 0)
    : 0;

  return (
    <>
      <SpaceTabs current="/espacos" />
      <PageHeader title="Espaços" subtitle="Casal, família e grupos, cada um com o que escolher compartilhar." />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <section className="card">
          <Heading level={2}>Pessoal</Heading>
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
        {groups === undefined ? (
          <EmptyState>Não consegui carregar os grupos. Atualize a página para tentar de novo.</EmptyState>
        ) : (
          <GroupsSection groups={groups} />
        )}
        {(shared?.couple || shared?.family) && (
          <Link href="/espacos/atividade" className="card flex items-center justify-between gap-3">
            <span>
              <span className="block font-display text-2xl font-semibold">Atividade</span>
              <span className="text-ink-muted">Quem fez o quê no que é compartilhado.</span>
            </span>
            <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
          </Link>
        )}
        {/* Navegação completa: o resumo abre também sem rede. */}
        <a href="/resumo" className="card flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-2xl font-semibold">Resumo da semana</span>
            <span className="text-ink-muted">Os últimos e os próximos 7 dias.</span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
        </a>
        <Link href="/configuracoes" className="card flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-2xl font-semibold">Configurações</span>
            <span className="text-ink-muted">Avisos, itens novos, seus dados e a conta.</span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
        </Link>
      </div>
    </>
  );
}
