import {
  endOfMonth,
  formatBRL,
  monthSummary,
  startOfMonth,
  todayInSaoPaulo,
  type MonthSummary,
} from "@aurevo/core";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { PageHeader } from "@/components/page-header";
import { loadGoals } from "@/lib/server/money";
import { loadMonthEntries, monthParam, toSummaryEntry } from "@/lib/server/month";
import { pageSession } from "../money-session";
import { MoneyTabs } from "../money-tabs";
import { MonthNav, monthName, shiftMonth } from "../month-nav";
import { closeMonth, reopenMonth } from "../planning-actions";
import { amountClass, Section } from "../ui";

export const metadata: Metadata = { title: "Fechamento" };

const money = (label: string, cents: number) => (
  <div className="flex justify-between gap-4 py-1">
    <dt className="text-ink-muted">{label}</dt>
    <dd className={amountClass}>{formatBRL(cents)}</dd>
  </div>
);

function difference(now: number, before: number) {
  if (now === before) return "igual ao mês anterior";
  return `${formatBRL(Math.abs(now - before))} ${now > before ? "a mais" : "a menos"} que no mês anterior`;
}

function Summary({ summary, previous }: { summary: MonthSummary; previous: MonthSummary }) {
  const before = new Map(previous.byCategory.map((c) => [c.category, c.cents]));
  return (
    <>
      <dl className="mt-2">
        {money("Receitas", summary.incomeCents)}
        {money("Gastos", summary.expenseCents)}
        {money(summary.resultCents >= 0 ? "Sobrou" : "Faltou", Math.abs(summary.resultCents))}
      </dl>
      <p className="text-[0.8125rem] text-ink-muted">
        Gastos: {difference(summary.expenseCents, previous.expenseCents)}. Num gasto dividido,
        conta só a sua parte. Transferências não contam.
      </p>
      {summary.byCategory.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {summary.byCategory.map((c) => (
            <li key={c.category} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{c.category}</p>
                <p className="text-[0.8125rem] text-ink-muted">
                  {difference(c.cents, before.get(c.category) ?? 0)}
                </p>
              </div>
              <p className={amountClass}>{formatBRL(c.cents)}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default async function ClosingPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const session = await pageSession();
  if (!session) redirect("/dinheiro");
  const { supabase, userId } = session;

  const current = startOfMonth(todayInSaoPaulo());
  const month = monthParam((await searchParams).mes, shiftMonth(current, -1));
  const [entries, previous, goals, bills, receivables, closing] = await Promise.all([
    loadMonthEntries(supabase, userId, month),
    loadMonthEntries(supabase, userId, shiftMonth(month, -1)),
    loadGoals(supabase, userId),
    supabase
      .from("items")
      .select("id, title, data")
      .eq("owner_id", userId)
      .eq("kind", "bill")
      .is("done_at", null)
      .is("deleted_at", null)
      .lte("due_at", `${endOfMonth(month)}T23:59:59-03:00`)
      .order("due_at"),
    supabase.from("receivables").select("amount_cents").eq("owner_id", userId).is("settled_at", null),
    supabase.from("month_closings").select("*").eq("owner_id", userId).eq("month", month).maybeSingle(),
  ]);
  if (bills.error || receivables.error || closing.error) throw new Error("closing_unavailable");
  // Receita esperada e conta pausada não são pendências.
  const pending = bills.data.filter((b) => !b.data.income && !b.data.paused);

  // Os aportes do mês são as transferências dele ligadas a uma meta.
  const transfers = entries.filter((t) => t.transfer_id && Number(t.amount_cents) > 0);
  let saved = 0;
  if (transfers.length > 0) {
    const contributions = await supabase
      .from("goal_contributions")
      .select("transfer_id, amount_cents")
      .eq("owner_id", userId)
      .in("transfer_id", transfers.map((t) => t.transfer_id));
    if (contributions.error) throw new Error("closing_unavailable");
    saved = contributions.data.reduce((sum, c) => sum + Number(c.amount_cents), 0);
  }
  const planned = goals.reduce((sum, g) => sum + g.monthlyCents, 0);
  const owed = receivables.data.reduce((sum, r) => sum + Number(r.amount_cents), 0);
  const summary = monthSummary(entries.map(toSummaryEntry));
  const finished = month < current;
  const frozen = closing.data?.summary as MonthSummary | undefined;
  const changed =
    frozen &&
    (frozen.incomeCents !== summary.incomeCents || frozen.expenseCents !== summary.expenseCents);

  return (
    <>
      <MoneyTabs current="/dinheiro/fechamento" />
      <PageHeader title="Dinheiro" subtitle="Conferir o mês e fechar as contas." />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <MonthNav month={month} path="/dinheiro/fechamento" />
        {!finished && (
          <p className="card text-ink-muted">
            Este mês ainda não terminou. Dá para olhar, mas o fechamento é depois do último dia.
          </p>
        )}
        <Section title="1. Pendências">
          {pending.length === 0 ? (
            <p className="mt-2">Nenhuma conta deste mês ficou sem pagar.</p>
          ) : (
            <>
              <p className="mt-2">Contas ainda sem pagar:</p>
              <ul className="list-disc pl-5">
                {pending.map((b) => (
                  <li key={b.id}>
                    {b.title}: {formatBRL(Number(b.data.amount_cents))}
                  </li>
                ))}
              </ul>
            </>
          )}
          {owed > 0 && <p className="mt-1">Ainda há {formatBRL(owed)} para receber, de qualquer mês.</p>}
          <Link href="/dinheiro" className="mt-1 inline-flex min-h-11 items-center font-semibold text-brand">
            Resolver em Resumo
          </Link>
        </Section>
        <Section title="2. Lançamentos">
          <p className="mt-2">
            {entries.length === 0
              ? "Nenhum lançamento neste mês."
              : `${entries.length} ${entries.length === 1 ? "lançamento" : "lançamentos"}. Confira se falta algo e se as categorias estão certas.`}
          </p>
          <Link
            href={`/dinheiro/lancamentos?mes=${month.slice(0, 7)}`}
            className="inline-flex min-h-11 items-center font-semibold text-brand"
          >
            Revisar lançamentos
          </Link>
        </Section>
        <Section title="3. Metas">
          <p className="mt-2">
            Guardado em metas neste mês: {formatBRL(saved)}
            {planned > 0 && ` · planejado hoje: ${formatBRL(planned)} por mês`}.
          </p>
        </Section>
        <Section title="4. Resumo do mês">
          <Summary summary={summary} previous={monthSummary(previous.map(toSummaryEntry))} />
        </Section>
        <Section title="5. Concluir">
          {closing.data ? (
            <div className="mt-2 flex flex-col gap-2">
              <p className="font-semibold text-positive">Mês fechado.</p>
              {closing.data.note && <p className="break-words">Anotação: {closing.data.note}</p>}
              {changed && frozen && (
                <p className="rounded-md bg-warning-soft p-3 text-warning">
                  Os lançamentos mudaram depois do fechamento. Na época: receitas{" "}
                  {formatBRL(frozen.incomeCents)} e gastos {formatBRL(frozen.expenseCents)}. Reabra
                  e feche de novo para atualizar.
                </p>
              )}
              <div>
                <ActionButton
                  action={reopenMonth.bind(null, month)}
                  question={`Reabrir ${monthName(month)}? A anotação será apagada.`}
                  className="button-ghost"
                >
                  Reabrir mês
                </ActionButton>
              </div>
            </div>
          ) : finished ? (
            <ActionForm key={month} action={closeMonth} submitLabel="Fechar mês" className="mt-2 flex flex-col gap-3">
              <input type="hidden" name="month" value={month} />
              <Field label="O que aprendi neste mês (opcional)" name="note" maxLength={500} />
            </ActionForm>
          ) : (
            <p className="mt-2 text-ink-muted">Disponível quando o mês terminar.</p>
          )}
        </Section>
      </div>
    </>
  );
}
