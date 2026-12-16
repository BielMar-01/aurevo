"use client";

import { Heading } from "@/components/ui";
import { JournalEditor } from "@/components/journal-editor";
import { NoDataState, PageHeader } from "@/components/page-header";
import { Row, RowList } from "@/components/ui/row";
import { longDay } from "@/lib/format-day";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { SyncBanner } from "../hoje/sync-banner";

/** O diário: um texto por dia. Lê do aparelho, então abre e salva sem internet (RN-216). */
export function DiaryScreen({ userId }: { userId: string }) {
  const { view, today, loading, banner } = useOfflineData(userId);
  const entries = (view?.journal ?? []).filter((entry) => entry.kind === "diary").sort((a, b) => b.day.localeCompare(a.day));
  const todays = entries.find((entry) => entry.day === today);
  const before = entries.filter((entry) => entry.day !== today);

  return (
    <>
      <PageHeader title="Meu" accent="diário" subtitle={longDay(today)} />
      <SyncBanner {...banner} />
      {view ? (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section aria-label="Hoje" className="card">
              <JournalEditor
                kind="diary"
                day={today}
                initial={todays?.body ?? ""}
                initialAt={todays?.updatedAt ?? ""}
                label="Diário de hoje"
                placeholder="Escreva como foi o seu dia."
              />
            </section>
            <aside className="sticky-note" aria-label="Para começar">
              <p className="font-display text-xl leading-7">O que aprendi hoje? Pelo que sou grato?</p>
              <p className="mt-2 text-[0.8125rem] text-ink-muted">Só você vê o que escreve aqui.</p>
            </aside>
          </div>
          {before.length > 0 && (
            <section aria-labelledby="antes" className="mt-6">
              <Heading level={2} id="antes" className="mb-2">
                Dias anteriores
              </Heading>
              <RowList>
                {before.map((entry) => (
                  <Row key={entry.day} title={longDay(entry.day)} meta={<span className="whitespace-pre-wrap">{entry.body}</span>} />
                ))}
              </RowList>
            </section>
          )}
        </>
      ) : (
        <NoDataState loading={loading} />
      )}
    </>
  );
}
