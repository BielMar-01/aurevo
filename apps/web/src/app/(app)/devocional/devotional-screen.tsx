"use client";

import Link from "next/link";
import { JournalEditor } from "@/components/journal-editor";
import { EmptyState, NoDataState, PageHeader } from "@/components/page-header";
import { Heading } from "@/components/ui";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { DevotionalCard } from "../hoje/devotional-card";
import { DevotionalSteps } from "./devotional-steps";
import { SyncBanner } from "../hoje/sync-banner";

/** O devocional: versículo, ofensiva e a reflexão do dia. Lê do aparelho, então funciona sem internet. */
export function DevotionalScreen({ userId }: { userId: string }) {
  const { view, today, loading, banner } = useOfflineData(userId);
  const head = <PageHeader title="Meu" accent="devocional" subtitle="Um momento de silêncio, fé e propósito." />;

  if (!view) {
    return (
      <>
        {head}
        <SyncBanner {...banner} />
        <NoDataState loading={loading} />
      </>
    );
  }
  if (!view.devotional) {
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

  const mine = (view.journal ?? []).find((entry) => entry.kind === "devotional" && entry.day === today);
  return (
    <>
      {head}
      <SyncBanner {...banner} />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element -- desenho do próprio app, sem otimização */}
          <img src="/devocional.svg" alt="Livro aberto ao amanhecer" className="mb-4 w-full rounded-lg" />
          <DevotionalCard today={today} days={view.devotionalDays ?? []} />
          <DevotionalSteps day={today} reflected={Boolean(mine?.body.trim())} />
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
