import { formatBRL, monthSummary, startOfMonth, todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { loadCouple } from "@/lib/server/couple";
import { loadAccounts, loadCategories } from "@/lib/server/money";
import { loadMonthEntries, monthParam, toSummaryEntry } from "@/lib/server/month";
import { pageSession } from "../money-session";
import { MoneyTabs } from "../money-tabs";
import { MonthNav } from "../month-nav";
import { TransactionList } from "../transaction-list";

export const metadata: Metadata = { title: "Lançamentos" };

export default async function EntriesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const session = await pageSession();
  if (!session) redirect("/dinheiro");
  const { supabase, userId } = session;

  const today = todayInSaoPaulo();
  const month = monthParam((await searchParams).mes, startOfMonth(today));
  const [entries, accounts, categories, couple] = await Promise.all([
    loadMonthEntries(supabase, userId, month),
    loadAccounts(supabase, userId),
    loadCategories(supabase, userId),
    loadCouple(supabase, userId),
  ]);
  const summary = monthSummary(entries.map(toSummaryEntry));

  return (
    <>
      <PageHeader title="Dinheiro" />
      <MoneyTabs />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <MonthNav month={month} path="/dinheiro/lancamentos" />
        <p className="card">
          Receitas {formatBRL(summary.incomeCents)} · Gastos {formatBRL(summary.expenseCents)}
          {month > startOfMonth(today) && " · mês futuro: só há parcelas já assumidas"}
        </p>
        <section className="card">
          {entries.length === 0 ? (
            <p className="text-ink-muted">Nenhum lançamento neste mês.</p>
          ) : (
            <TransactionList
              transactions={entries}
              accounts={accounts}
              categories={categories}
              hasPartner={Boolean(couple?.partner)}
              today={today}
            />
          )}
        </section>
      </div>
    </>
  );
}
