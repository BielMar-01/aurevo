import {
  billCount,
  endOfMonth,
  freeMoneyOverview,
  startOfMonth,
  todayInSaoPaulo,
  type AccountKind,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  balanceCents: number;
}

export interface Bill {
  id: string;
  title: string;
  amountCents: number;
  dueDay: string;
  /** Repete todo mês. */
  repeats: boolean;
  /** Preenchido quando os meses seguintes ainda não existem e precisam ser contados. */
  repeatDay: number | null;
  /** Quantos vencimentos entram no dinheiro livre deste mês. */
  timesThisMonth: number;
}

export async function loadAccounts(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("account_balances")
    .select("id, name, kind, balance_cents")
    .eq("owner_id", userId)
    .order("created_at");
  if (error) throw new Error("accounts_unavailable");
  return data.map(
    (row): Account => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      balanceCents: Number(row.balance_cents),
    }),
  );
}

/** Tudo da tela Dinheiro. Filtra pelo dono: o que é compartilhado por outros não é meu dinheiro. */
export async function loadMoney(supabase: SupabaseClient, userId: string) {
  const today = todayInSaoPaulo();
  const [accounts, bills, receivables, recent, incomes, settings] = await Promise.all([
    loadAccounts(supabase, userId),
    supabase
      .from("items")
      .select("id, title, due_at, data")
      .eq("owner_id", userId)
      .eq("kind", "bill")
      .is("done_at", null)
      .is("deleted_at", null)
      .order("due_at"),
    supabase
      .from("receivables")
      .select("id, debtor_name, amount_cents, reason, source_transaction_id")
      .eq("owner_id", userId)
      .is("settled_at", null)
      .order("created_at"),
    supabase
      .from("transactions")
      .select(
        "id, kind, amount_cents, occurred_on, category, description, split, account_id, transfer_id, couple_space_id",
      )
      .eq("owner_id", userId)
      .is("deleted_at", null)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("transactions")
      .select("occurred_on, amount_cents")
      .eq("owner_id", userId)
      .eq("kind", "income")
      .is("deleted_at", null)
      .gte("occurred_on", startOfMonth(today, 3))
      .lt("occurred_on", startOfMonth(today))
      .limit(1000),
    supabase.from("money_settings").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  // Um pedaço faltando daria um valor livre errado: melhor não mostrar nada.
  if (bills.error || receivables.error || recent.error || incomes.error || settings.error) {
    throw new Error("money_unavailable");
  }

  // Quem já tem a conta seguinte criada (mesmo excluída) não projeta os próximos meses.
  const repeating = bills.data.filter((row) => row.data.repeat === "monthly").map((row) => row.id);
  const followed = new Set<string>();
  if (repeating.length > 0) {
    const next = await supabase
      .from("items")
      .select("previous_bill_id")
      .eq("owner_id", userId)
      .in("previous_bill_id", repeating);
    if (next.error) throw new Error("money_unavailable");
    for (const row of next.data) followed.add(row.previous_bill_id);
  }

  const until = endOfMonth(today);
  const unpaidBills: Bill[] = bills.data.map((row) => {
    const dueDay = todayInSaoPaulo(new Date(row.due_at));
    const repeats = row.data.repeat === "monthly";
    const repeatDay = repeats && !followed.has(row.id) ? Number(row.data.repeat_day) : null;
    return {
      id: row.id,
      title: row.title,
      amountCents: Number(row.data.amount_cents),
      dueDay,
      repeats,
      repeatDay,
      timesThisMonth: billCount({ dueDay, repeatDay }, until),
    };
  });

  const adjustments = {
    reservedForGoalsCents: Number(settings.data?.reserved_goals_cents ?? 0),
    plannedExpensesCents: Number(settings.data?.planned_expenses_cents ?? 0),
    fixedSafetyMarginCents: Number(settings.data?.safety_margin_cents ?? 0),
  };

  return {
    today,
    accounts,
    unpaidBills,
    adjustments,
    receivables: receivables.data,
    transactions: recent.data,
    overview: freeMoneyOverview({
      today,
      accounts,
      unpaidBills,
      ...adjustments,
      incomes: incomes.data.map((row) => ({
        day: row.occurred_on,
        amountCents: Number(row.amount_cents),
      })),
    }),
  };
}
