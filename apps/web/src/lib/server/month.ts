import { endOfMonth, monthSummary, startOfMonth, type SummaryEntry } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "./fetch-all";
import { TRANSACTION_COLUMNS, type TransactionRow } from "./money";

/** Todos os lançamentos de um mês (AAAA-MM-01), do mais recente para o mais antigo. */
export function loadMonthEntries(supabase: SupabaseClient, userId: string, month: string) {
  return fetchAll<TransactionRow>(
    (from, to) =>
      supabase
        .from("transactions")
        .select(TRANSACTION_COLUMNS)
        .eq("owner_id", userId)
        .is("deleted_at", null)
        .gte("occurred_on", month)
        .lte("occurred_on", endOfMonth(month))
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to) as unknown as PromiseLike<{ data: TransactionRow[] | null; error: unknown }>,
  );
}

/** Quantos meses o gráfico de gastos mostra. */
export const CHART_MONTHS = 6;

interface ChartRow {
  kind: string;
  amount_cents: number;
  occurred_on: string;
  category: string | null;
  split: { other_cents?: number } | null;
  refund_of: string | null;
}

/** O que se gastou em cada um dos últimos meses, terminando no mês pedido (AAAA-MM-01). */
export async function loadMonthlySpending(supabase: SupabaseClient, userId: string, month: string) {
  const first = startOfMonth(month, CHART_MONTHS - 1);
  const rows = await fetchAll<ChartRow>(
    (from, to) =>
      supabase
        .from("transactions")
        .select("kind, amount_cents, occurred_on, category, split, refund_of")
        .eq("owner_id", userId)
        .is("deleted_at", null)
        .gte("occurred_on", first)
        .lte("occurred_on", endOfMonth(month))
        .order("occurred_on")
        .order("id")
        .range(from, to) as unknown as PromiseLike<{ data: ChartRow[] | null; error: unknown }>,
  );
  const byMonth = new Map<string, SummaryEntry[]>();
  for (const row of rows) {
    const key = row.occurred_on.slice(0, 7);
    byMonth.set(key, [
      ...(byMonth.get(key) ?? []),
      {
        kind: row.kind as SummaryEntry["kind"],
        amountCents: Number(row.amount_cents),
        category: row.category,
        otherCents: row.split?.other_cents,
        isRefund: Boolean(row.refund_of),
      },
    ]);
  }
  return Array.from({ length: CHART_MONTHS }, (_, i) => {
    const day = startOfMonth(month, CHART_MONTHS - 1 - i);
    return { month: day, expenseCents: monthSummary(byMonth.get(day.slice(0, 7)) ?? []).expenseCents };
  });
}

export const toSummaryEntry = (t: TransactionRow): SummaryEntry => ({
  kind: t.kind,
  amountCents: Number(t.amount_cents),
  category: t.category,
  otherCents: t.split?.other_cents,
  isRefund: Boolean(t.refund_of),
});

/** `?mes=AAAA-MM` vira AAAA-MM-01; qualquer outra coisa cai no mês informado. */
export function monthParam(value: string | undefined, fallback: string): string {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? `${value}-01` : fallback;
}
