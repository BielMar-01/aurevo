import { formatBRL, matches, monthSummary, startOfMonth, todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { loadCouple } from "@/lib/server/couple";
import { loadAccounts, loadCategories } from "@/lib/server/money";
import { loadMonthEntries, loadMonthlySpending, monthParam, toSummaryEntry } from "@/lib/server/month";
import { pageSession } from "../money-session";
import { MoneyTabs } from "../money-tabs";
import { MonthNav } from "../month-nav";
import { SpendingCharts } from "../spending-charts";
import { EntryFilters, filterEntries, readFilters } from "./entry-filters";
import { TransactionList, type History } from "../transaction-list";

export const metadata: Metadata = { title: "Lançamentos" };

export default async function EntriesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; q?: string; tipo?: string; categoria?: string; conta?: string }>;
}) {
  const session = await pageSession();
  if (!session) redirect("/dinheiro");
  const { supabase, userId } = session;

  const today = todayInSaoPaulo();
  const params = await searchParams;
  const month = monthParam(params.mes, startOfMonth(today));
  const filters = readFilters(params);
  const [entries, accounts, categories, couple, spending] = await Promise.all([
    loadMonthEntries(supabase, userId, month),
    loadAccounts(supabase, userId),
    loadCategories(supabase, userId),
    loadCouple(supabase, userId),
    loadMonthlySpending(supabase, userId, month),
  ]);
  const summary = monthSummary(entries.map(toSummaryEntry));
  const shown = filterEntries(entries, filters, (t) => `${t.description ?? ""} ${t.category ?? ""}`, matches);
  const filtering = Object.keys(filters).length > 0;

  // RN-056: como cada lançamento era antes de ser alterado.
  const history: History = {};
  if (entries.length > 0) {
    const changes = await supabase
      .from("transaction_history")
      .select("transaction_id, changed_at, before")
      .eq("owner_id", userId)
      .in("transaction_id", entries.slice(0, 200).map((t) => t.id))
      .order("id", { ascending: false })
      .limit(500);
    if (changes.error) throw new Error("history_unavailable");
    for (const row of changes.data) {
      (history[row.transaction_id] ??= []).push({ changedAt: row.changed_at, before: row.before });
    }
  }

  return (
    <>
      <MoneyTabs current="/dinheiro/lancamentos" />
      <PageHeader title="Dinheiro" subtitle="Tudo o que entrou e saiu." />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <MonthNav month={month} path="/dinheiro/lancamentos" keep={filters} />
        <p className="card">
          Receitas {formatBRL(summary.incomeCents)} · Gastos {formatBRL(summary.expenseCents)}
          {month > startOfMonth(today) && " · mês futuro: só há parcelas já assumidas"}
        </p>
        {filtering && entries.length > 0 && (
          <p role="status" className="text-[0.8125rem] text-ink-muted">
            Mostrando {shown.length} de {entries.length} lançamentos. Os totais acima são do mês todo.
          </p>
        )}
        <Link href="/dinheiro/importar" className="button-ghost">
          Importar extrato do banco
        </Link>
        <SpendingCharts byCategory={summary.byCategory} months={spending} />
        {entries.length > 0 && (
          <EntryFilters
            filters={filters}
            month={month.slice(0, 7)}
            accounts={accounts.map((a) => ({ id: a.id, name: a.name }))}
            categories={[...new Set(entries.flatMap((t) => (t.category ? [t.category] : [])))].sort((a, b) => a.localeCompare(b, "pt-BR"))}
          />
        )}
        <section className="card">
          {entries.length === 0 ? (
            <p className="text-ink-muted">Nenhum lançamento neste mês.</p>
          ) : shown.length === 0 ? (
            <p role="status" className="text-ink-muted">Nenhum lançamento com esses filtros.</p>
          ) : (
            <TransactionList
              transactions={shown}
              accounts={accounts}
              categories={categories}
              hasPartner={Boolean(couple?.partner)}
              today={today}
              history={history}
            />
          )}
        </section>
      </div>
    </>
  );
}
