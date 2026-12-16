import { todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import Link from "next/link";
import { JournalEditor } from "@/components/journal-editor";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Heading } from "@/components/ui";
import { loadDevotionalDays, loadJournal } from "@/lib/server/journal";
import { pageSession } from "../dinheiro/money-session";
import { DevotionalCard } from "../hoje/devotional-card";

export const metadata: Metadata = { title: "Devocional" };

export default async function DevotionalPage() {
  const session = await pageSession();
  const today = todayInSaoPaulo();
  const head = <PageHeader title="Meu" accent="devocional" subtitle="Um momento de silêncio, fé e propósito." />;

  if (!session) {
    return (
      <>
        {head}
        <EmptyState>O devocional aparece aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }

  const { data: profile } = await session.supabase.from("profiles").select("devotional").eq("id", session.userId).single();
  if (!profile?.devotional) {
    return (
      <>
        {head}
        <EmptyState>
          O devocional está desligado.{" "}
          <Link href="/configuracoes/devocional" className="font-semibold text-brand underline">
            Ligar em Configurações
          </Link>
        </EmptyState>
      </>
    );
  }

  const [days, reflections] = await Promise.all([
    loadDevotionalDays(session.supabase, session.userId),
    loadJournal(session.supabase, session.userId, "devotional", 1),
  ]);
  const mine = reflections.find((entry) => entry.day === today);

  return (
    <>
      {head}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element -- desenho do próprio app, sem otimização */}
          <img src="/devocional.svg" alt="Livro aberto ao amanhecer" className="mb-4 w-full rounded-lg" />
          <DevotionalCard today={today} days={days} />
        </div>
        <section aria-labelledby="reflexao" className="card">
          <Heading level={2} id="reflexao" className="mb-2">
            Minha reflexão
          </Heading>
          <p className="mb-3 text-ink-muted">Em qual área da minha vida preciso aprender a confiar mais em Deus?</p>
          <JournalEditor
            kind="devotional"
            day={today}
            initial={mine?.body ?? ""}
            initialAt={mine?.updatedAt ?? ""}
            label="Reflexão de hoje"
            placeholder="Escreva o que ficou com você."
          />
          <p className="mt-3 text-[0.8125rem] text-ink-muted">Só você vê o que escreve aqui.</p>
        </section>
      </div>
    </>
  );
}
