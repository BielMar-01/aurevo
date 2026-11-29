import { endOfMonth, type SummaryEntry } from "@aurevo/core";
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
