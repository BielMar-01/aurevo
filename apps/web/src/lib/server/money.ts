import {
  billCount,
  buildAlerts,
  cardInvoices,
  effectiveCategories,
  endOfMonth,
  EXPENSE_CATEGORIES,
  freeMoneyOverview,
  goalReserveCents,
  INCOME_CATEGORIES,
  isGoalLate,
  plannedRemainingCents,
  startOfMonth,
  todayInSaoPaulo,
  type AccountKind,
  type CardInvoices,
  type Goal,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "./fetch-all";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** No cartão, tudo o que se deve (negativo), parcelas futuras inclusive. */
  balanceCents: number;
  closingDay: number | null;
  dueDay: number | null;
  limitCents: number | null;
}

export interface CardAccount extends Account {
  /** null quando o dia de fechamento não foi informado. */
  invoices: CardInvoices | null;
  /** O que pesa no dinheiro livre: o devido sem as parcelas dos meses seguintes. */
  dueThisMonthCents: number;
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

export interface GoalRow extends Goal {
  id: string;
  name: string;
}

export interface TransactionRow {
  id: string;
  kind: "income" | "expense" | "transfer" | "reimbursement";
  amount_cents: number;
  occurred_on: string;
  category: string | null;
  description: string | null;
  split: { with: string; other_cents: number } | null;
  account_id: string;
  transfer_id: string | null;
  bill_id: string | null;
  couple_space_id: string | null;
  installment_group: string | null;
  installment_no: number | null;
  installment_count: number | null;
}

export const TRANSACTION_COLUMNS =
  "id, kind, amount_cents, occurred_on, category, description, split, account_id, transfer_id, bill_id, couple_space_id, installment_group, installment_no, installment_count";

/** Faturas fechadas só dependem do que veio depois do último fechamento. */
const CARD_HISTORY_DAYS = 62;

export async function loadAccounts(supabase: SupabaseClient, userId: string) {
  const [balances, settings] = await Promise.all([
    supabase
      .from("account_balances")
      .select("id, name, kind, balance_cents")
      .eq("owner_id", userId)
      .order("created_at"),
    supabase.from("accounts").select("id, closing_day, due_day, limit_cents").eq("owner_id", userId),
  ]);
  if (balances.error || settings.error) throw new Error("accounts_unavailable");
  const extra = new Map(settings.data.map((row) => [row.id, row]));
  return balances.data.map((row): Account => {
    const card = extra.get(row.id);
    return {
      id: row.id,
      name: row.name,
      kind: row.kind,
      balanceCents: Number(row.balance_cents),
      closingDay: card?.closing_day ?? null,
      dueDay: card?.due_day ?? null,
      limitCents: card?.limit_cents ? Number(card.limit_cents) : null,
    };
  });
}

export async function loadCategories(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("categories")
    .select("kind, name, hidden")
    .eq("owner_id", userId)
    .order("created_at");
  if (error) throw new Error("categories_unavailable");
  const of = (kind: string) => data.filter((c) => c.kind === kind);
  return {
    expense: effectiveCategories(EXPENSE_CATEGORIES, of("expense")),
    income: effectiveCategories(INCOME_CATEGORIES, of("income")),
  };
}

export async function loadGoals(supabase: SupabaseClient, userId: string): Promise<GoalRow[]> {
  const { data, error } = await supabase
    .from("goal_progress")
    .select("id, name, target_cents, saved_cents, monthly_cents, month_cents, deadline")
    .eq("owner_id", userId)
    .order("created_at");
  if (error) throw new Error("goals_unavailable");
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    targetCents: Number(row.target_cents),
    savedCents: Number(row.saved_cents),
    monthlyCents: Number(row.monthly_cents),
    monthCents: Number(row.month_cents),
    deadline: row.deadline,
  }));
}

export async function loadBudgets(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("budgets")
    .select("category, monthly_cents")
    .eq("owner_id", userId)
    .order("category");
  if (error) throw new Error("budgets_unavailable");
  return data.map((row) => ({ category: row.category, monthlyCents: Number(row.monthly_cents) }));
}

/** Tudo da tela Dinheiro. Filtra pelo dono: o que é compartilhado por outros não é meu dinheiro. */
export async function loadMoney(supabase: SupabaseClient, userId: string) {
  const today = todayInSaoPaulo();
  const until = endOfMonth(today);
  const cardSince = new Date(`${today}T12:00:00Z`);
  cardSince.setUTCDate(cardSince.getUTCDate() - CARD_HISTORY_DAYS);
  const historyFrom = startOfMonth(today, 3);

  const mine = () =>
    supabase.from("transactions").select(TRANSACTION_COLUMNS).eq("owner_id", userId).is("deleted_at", null);

  const [accounts, goals, budgets, categories, bills, receivables, recent, history, settings] =
    await Promise.all([
      loadAccounts(supabase, userId),
      loadGoals(supabase, userId),
      loadBudgets(supabase, userId),
      loadCategories(supabase, userId),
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
      mine()
        .lte("occurred_on", today)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(10),
      // Três meses e tudo o que está por vir: médias, orçamento do mês, faturas e parcelas.
      fetchAll<TransactionRow>((from, to) =>
        mine()
          .gte("occurred_on", historyFrom < cardSince.toISOString().slice(0, 10) ? historyFrom : cardSince.toISOString().slice(0, 10))
          .order("occurred_on")
          .order("id")
          .range(from, to) as unknown as PromiseLike<{ data: TransactionRow[] | null; error: unknown }>,
      ),
      supabase
        .from("money_settings")
        .select("safety_margin_cents, muted_alerts")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);
  // Um pedaço faltando daria um valor livre errado: melhor não mostrar nada.
  if (bills.error || receivables.error || recent.error || settings.error) {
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

  const cards: CardAccount[] = accounts
    .filter((a) => a.kind === "credit_card")
    .map((account) => {
      const entries = history.filter((t) => t.account_id === account.id);
      const nextMonths = entries
        .filter((t) => t.occurred_on > until)
        .reduce((sum, t) => sum + Number(t.amount_cents), 0);
      return {
        ...account,
        dueThisMonthCents: Math.max(0, -(account.balanceCents - nextMonths)),
        invoices: account.closingDay
          ? cardInvoices({
              today,
              closingDay: account.closingDay,
              dueDay: account.dueDay,
              owedCents: -account.balanceCents,
              charges: entries
                .filter((t) => Number(t.amount_cents) < 0)
                .map((t) => ({ day: t.occurred_on, cents: -Number(t.amount_cents) })),
            })
          : null,
      };
    });

  // RN-065: pagamento de conta já pesa como conta pendente, então não consome o orçamento.
  const spent = new Map<string, number>();
  for (const t of history) {
    if (t.kind !== "expense" || t.bill_id || !t.category) continue;
    if (t.occurred_on < startOfMonth(today) || t.occurred_on > until) continue;
    spent.set(t.category, (spent.get(t.category) ?? 0) - Number(t.amount_cents));
  }

  const fixedSafetyMarginCents = Number(settings.data?.safety_margin_cents ?? 0);
  const muted: string[] = settings.data?.muted_alerts ?? [];
  const overview = freeMoneyOverview({
    today,
    accounts: accounts.map((a) => {
      const card = cards.find((c) => c.id === a.id);
      return { kind: a.kind, balanceCents: card ? -card.dueThisMonthCents : a.balanceCents };
    }),
    unpaidBills,
    reservedForGoalsCents: goals.reduce((sum, goal) => sum + goalReserveCents(goal), 0),
    plannedExpensesCents: plannedRemainingCents(budgets, spent),
    fixedSafetyMarginCents,
    incomes: history
      .filter((t) => t.kind === "income")
      .map((t) => ({ day: t.occurred_on, amountCents: Number(t.amount_cents) })),
  });

  const alerts = buildAlerts({
    today,
    muted,
    bills: unpaidBills,
    cards: cards
      .filter((c) => c.limitCents)
      .map((c) => ({
        id: c.id,
        name: c.name,
        invoiceCents: c.invoices
          ? c.invoices.closedCents + c.invoices.openCents
          : c.dueThisMonthCents,
        limitCents: c.limitCents!,
      })),
    freeCents: overview.freeCents,
    safetyMarginCents: -(overview.lines.find((l) => l.key === "safetyMargin")?.amountCents ?? 0),
    lateGoals: goals
      .filter((goal) => isGoalLate(goal, today))
      .map((goal) => ({ id: goal.id, name: goal.name, deadline: goal.deadline! })),
    expenses: history
      .filter((t) => t.kind === "expense" && !t.bill_id && t.category)
      .map((t) => ({
        id: t.id,
        day: t.occurred_on,
        category: t.category!,
        cents: -Number(t.amount_cents),
        title: t.description || t.category!,
      })),
  });

  return {
    today,
    accounts,
    cards,
    goals,
    budgets,
    categories,
    spent,
    unpaidBills,
    fixedSafetyMarginCents,
    muted,
    alerts,
    receivables: receivables.data,
    transactions: recent.data as unknown as TransactionRow[],
    overview,
  };
}
