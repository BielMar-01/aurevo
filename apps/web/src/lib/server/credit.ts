import { lastClosing, nextClosing, type InstallmentRow } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "./fetch-all";
import { TRANSACTION_COLUMNS, type CardAccount, type TransactionRow } from "./money";

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Todas as parcelas da pessoa, sem corte de data: uma compra em 24 vezes começa muito antes do
 * histórico que o resto do Dinheiro lê.
 */
export async function loadInstallments(
  supabase: SupabaseClient,
  userId: string,
): Promise<InstallmentRow[]> {
  const rows = await fetchAll<TransactionRow>(
    (from, to) =>
      supabase
        .from("transactions")
        .select(TRANSACTION_COLUMNS)
        .eq("owner_id", userId)
        .is("deleted_at", null)
        .not("installment_group", "is", null)
        .order("occurred_on")
        .order("id")
        .range(from, to) as unknown as Page<TransactionRow>,
  );
  return rows.map((row) => ({
    id: row.id,
    group: row.installment_group!,
    no: row.installment_no!,
    count: row.installment_count!,
    day: row.occurred_on,
    cents: -Number(row.amount_cents),
    accountId: row.account_id,
    category: row.category,
    description: row.description,
  }));
}

export interface InvoiceEntry {
  id: string;
  day: string;
  title: string;
  /** Positivo é compra; negativo, um valor que voltou. */
  cents: number;
  installment: string | null;
}

/** O que entrou na fatura aberta de cada cartão, incluindo os adicionais dele. */
export async function loadOpenInvoices(
  supabase: SupabaseClient,
  userId: string,
  cards: CardAccount[],
  today: string,
): Promise<Map<string, InvoiceEntry[]>> {
  const invoices = new Map<string, InvoiceEntry[]>();
  await Promise.all(
    cards
      .filter((card) => card.closingDay)
      .map(async (card) => {
        const { data, error } = await supabase
          .from("transactions")
          .select(TRANSACTION_COLUMNS)
          .eq("owner_id", userId)
          .is("deleted_at", null)
          .in("account_id", [card.id, ...card.additional.map((a) => a.id)])
          .neq("kind", "transfer")
          .gt("occurred_on", lastClosing(today, card.closingDay!))
          .lte("occurred_on", nextClosing(today, card.closingDay!))
          .order("occurred_on", { ascending: false })
          .limit(300);
        if (error) throw new Error("invoice_unavailable");
        invoices.set(
          card.id,
          (data as unknown as TransactionRow[]).map((row) => ({
            id: row.id,
            day: row.occurred_on,
            title: row.description || row.category || "Lançamento",
            cents: -Number(row.amount_cents),
            installment: row.installment_group
              ? `${row.installment_no} de ${row.installment_count}`
              : null,
          })),
        );
      }),
  );
  return invoices;
}
