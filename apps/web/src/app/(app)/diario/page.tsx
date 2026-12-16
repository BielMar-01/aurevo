import { todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import { JournalEditor } from "@/components/journal-editor";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Heading } from "@/components/ui";
import { Row, RowList } from "@/components/ui/row";
import { longDay } from "@/lib/format-day";
import { loadJournal } from "@/lib/server/journal";
import { pageSession } from "../dinheiro/money-session";

export const metadata: Metadata = { title: "Diário" };

export default async function JournalPage() {
  const session = await pageSession();
  const today = todayInSaoPaulo();
  const head = <PageHeader title="Meu" accent="diário" subtitle={longDay(today)} />;

  if (!session) {
    return (
      <>
        {head}
        <EmptyState>O diário aparece aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }

  const entries = await loadJournal(session.supabase, session.userId, "diary");
  const todays = entries.find((entry) => entry.day === today);
  const before = entries.filter((entry) => entry.day !== today);

  return (
    <>
      {head}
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
  );
}
