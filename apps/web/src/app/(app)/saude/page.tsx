import { todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadHealth } from "@/lib/server/health";
import { pageSession } from "../dinheiro/money-session";
import { HealthPanel } from "./health-panel";

export const metadata: Metadata = { title: "Saúde" };

const DAYS = 14;

export default async function HealthPage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <PageHeader title="Saúde" subtitle="Água, sono e humor do dia." />
        <EmptyState>A saúde aparece aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const today = todayInSaoPaulo();
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - (DAYS - 1) * 86_400_000).toISOString().slice(0, 10);
  const health = await loadHealth(session.supabase, session.userId, since);
  return (
    <>
      <PageHeader title="Saúde" subtitle="Água, sono e humor do dia." />
      <div className="mx-auto max-w-2xl">
        <p className="mb-4 text-[0.8125rem] text-ink-muted">
          Água, sono e humor do dia, só para você acompanhar. Nada daqui vai para o casal, a família ou os grupos. O
          peso e as medidas ficam em <a className="underline" href="/treinos/evolucao">Treinos, Evolução</a>.
        </p>
        <HealthPanel health={health} today={today} days={DAYS} />
      </div>
    </>
  );
}
