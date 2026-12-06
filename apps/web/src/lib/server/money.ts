import {
  averageMonthlyIncome,
  billCount,
  billDaysUntil,
  buildAlerts,
  cardInvoices,
  effectiveCategories,
  endOfMonth,
  EXPENSE_CATEGORIES,
  freeMoneyOverview,
  goalReserveCents,
  INCOME_CATEGORIES,
  invoiceForecast,
  isGoalLate,
  plannedRemainingCents,
  startOfMonth,
  todayInSaoPaulo,
  type AccountKind,
  type BillRule,
  type CardInvoices,
  type FutureInvoice,
  type Goal,
  type HorizonChoice,
  type SharedSpace,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { homesOf, loadSharedSpaces } from "./couple";
import { fetchAll } from "./fetch-all";
import { dataVersion, memoryKey, remembered } from "./version";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** No cartão, tudo o que se deve (negativo), parcelas futuras inclusive. */
  balanceCents: number;
  closingDay: number | null;
  dueDay: number | null;
  limitCents: number | null;
  archived: boolean;
  /** Cartão adicional: a fatura e o limite são do principal. */
  parentId: string | null;
  /** O valor inicial: no cartão, a dívida do começo, com o sinal trocado (negativo). */
  openingCents: number;
}

export interface CardAccount extends Account {
  /** null quando o dia de fechamento não foi informado. */
  invoices: CardInvoices | null;
  /** O que pesa no dinheiro livre: o devido sem as parcelas dos meses seguintes. */
  dueThisMonthCents: number;
  /** Tudo o que se deve, somando os adicionais (negativo). */
  totalCents: number;
  additional: Account[];
  /** O que já está comprometido nas faturas depois da aberta. */
  forecast: FutureInvoice[];
}

export interface Bill {
  id: string;
  title: string;
  amountCents: number;
  dueDay: string;
  category: string;
  /** Como se repete; null quando é de uma vez só. */
  rule: BillRule | null;
  /** Dinheiro que vai entrar, não conta a pagar. */
  income: boolean;
  paused: boolean;
  /** Preenchidos quando os vencimentos seguintes ainda não existem e precisam ser contados. */
  projected: BillRule | null;
  repeatDay: number | null;
  /** Conta da casa: onde está compartilhada; null quando é só minha. */
  space: SharedSpace | null;
  /** Quem paga: é no dinheiro livre dessa pessoa que a conta pesa. */
  payerId: string | null;
  /** Criada por mim: só quem criou muda quem vê. */
  mine: boolean;
  canDelete: boolean;
  /** Quantos vencimentos entram no dinheiro livre, dentro do período. */
  timesInPeriod: number;
}

export interface GoalRow extends Goal {
  id: string;
  name: string;
  /** Preenchido numa meta compartilhada. Nela, `monthlyCents` e `monthCents` são os meus. */
  shared: {
    space: SharedSpace;
    mySavedCents: number;
    plannedCents: number;
    canDelete: boolean;
    mine: boolean;
  } | null;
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
  refund_of: string | null;
  receivable_id: string | null;
  settlement_id: string | null;
}

export const TRANSACTION_COLUMNS =
  "id, kind, amount_cents, occurred_on, category, description, split, account_id, transfer_id, bill_id, couple_space_id, installment_group, installment_no, installment_count, refund_of, receivable_id, settlement_id";

/** Faturas fechadas só dependem do que veio depois do último fechamento. */
const CARD_HISTORY_DAYS = 62;

export async function loadAccounts(supabase: SupabaseClient, userId: string) {
  const [balances, settings] = await Promise.all([
    supabase
      .from("account_balances")
      .select("id, name, kind, balance_cents, archived_at, parent_id")
      .eq("owner_id", userId)
      .order("created_at"),
    supabase.from("accounts").select("id, closing_day, due_day, limit_cents, opening_balance_cents").eq("owner_id", userId),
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
      archived: Boolean(row.archived_at),
      parentId: row.parent_id,
      openingCents: Number(card?.opening_balance_cents ?? 0),
    };
  });
}

/** As contas que ainda aceitam lançamentos. */
export const activeAccounts = (accounts: Account[]) => accounts.filter((a) => !a.archived);

/** Quantos meses à frente o "Posso comprar?" estima. */
const OUTLOOK_MONTHS = 12;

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

/** As descrições dos últimos lançamentos, para sugerir a categoria de um novo. */
export async function loadCategoryHints(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("transactions")
    .select("kind, description, category")
    .eq("owner_id", userId)
    .is("deleted_at", null)
    .in("kind", ["expense", "income"])
    .not("description", "is", null)
    .not("category", "is", null)
    .order("created_at", { ascending: false })
    .limit(300);
  // É só um atalho: sem ele, o lançamento continua funcionando.
  if (error) return [];
  return data.map((row) => ({
    type: row.kind as "expense" | "income",
    description: row.description as string,
    category: row.category as string,
  }));
}

export async function loadGoals(supabase: SupabaseClient, userId: string): Promise<GoalRow[]> {
  const [own, shared, homes] = await Promise.all([
    supabase
      .from("goal_progress")
      .select("id, name, target_cents, saved_cents, monthly_cents, month_cents, deadline")
      .eq("owner_id", userId)
      .is("space_id", null)
      .order("created_at"),
    supabase.rpc("shared_goals"),
    supabase.from("spaces").select("id, kind").in("kind", ["couple", "family"]),
  ]);
  if (own.error || shared.error || homes.error) throw new Error("goals_unavailable");
  const kindOf = new Map(homes.data.map((row) => [row.id as string, row.kind as SharedSpace]));
  const personal = own.data.map(
    (row): GoalRow => ({
      id: row.id,
      name: row.name,
      targetCents: Number(row.target_cents),
      savedCents: Number(row.saved_cents),
      monthlyCents: Number(row.monthly_cents),
      monthCents: Number(row.month_cents),
      deadline: row.deadline,
      shared: null,
    }),
  );
  const together = (shared.data as Record<string, string | number | boolean | null>[]).map(
    (row): GoalRow => ({
      id: row.id as string,
      name: row.name as string,
      targetCents: Number(row.target_cents),
      savedCents: Number(row.saved_cents),
      monthlyCents: Number(row.my_monthly_cents),
      monthCents: Number(row.my_month_cents),
      deadline: row.deadline as string | null,
      shared: {
        space: kindOf.get(row.space_id as string) ?? "couple",
        mySavedCents: Number(row.my_saved_cents),
        plannedCents: Number(row.planned_cents),
        canDelete: Boolean(row.can_delete),
        mine: Boolean(row.mine),
      },
    }),
  );
  return [...personal, ...together];
}

/** Para prazo e atraso, numa meta compartilhada vale o que os dois planejam juntos. */
export const jointGoal = (goal: GoalRow): Goal =>
  goal.shared ? { ...goal, monthlyCents: goal.shared.plannedCents, monthCents: 0 } : goal;

export async function loadBudgets(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("budgets")
    .select("category, monthly_cents")
    .eq("owner_id", userId)
    .order("category");
  if (error) throw new Error("budgets_unavailable");
  return data.map((row) => ({ category: row.category, monthlyCents: Number(row.monthly_cents) }));
}

interface AheadInput {
  openBills: Bill[];
  history: TransactionRow[];
  budgets: { category: string; monthlyCents: number }[];
  goals: GoalRow[];
  cards: CardAccount[];
}

/**
 * O que já está assumido em cada um dos próximos meses: contas, compras de cartão com data
 * futura, orçamentos (que as parcelas da mesma categoria consomem) e aportes planejados.
 * Também soma as receitas esperadas.
 */
function monthsAhead(today: string, input: AheadInput) {
  const months = Array.from({ length: OUTLOOK_MONTHS }, (_, i) => startOfMonth(today, -(i + 1)));
  const last = endOfMonth(months.at(-1)!);
  const dated = input.openBills
    .filter((b) => !b.paused)
    .flatMap((bill) =>
      billDaysUntil(
        bill.dueDay,
        bill.projected,
        bill.repeatDay ?? Number(bill.dueDay.slice(8)),
        last,
      ).map((day) => ({ month: day.slice(0, 7), cents: bill.amountCents, income: bill.income })),
    );
  const cardIds = new Set(input.cards.flatMap((c) => [c.id, ...c.additional.map((a) => a.id)]));

  return months.map((month) => {
    const key = month.slice(0, 7);
    const sum = (income: boolean) =>
      dated.filter((d) => d.month === key && d.income === income).reduce((s, d) => s + d.cents, 0);
    const onCards = new Map<string, number>();
    for (const t of input.history) {
      if (t.kind !== "expense" || !cardIds.has(t.account_id) || !t.occurred_on.startsWith(key)) continue;
      const category = t.category ?? "Outros";
      onCards.set(category, (onCards.get(category) ?? 0) - Number(t.amount_cents));
    }
    let planned = 0;
    for (const budget of input.budgets) {
      planned += Math.max(budget.monthlyCents, onCards.get(budget.category) ?? 0);
      onCards.delete(budget.category);
    }
    const saving = input.goals.reduce(
      (total, g) => total + Math.max(0, Math.min(g.monthlyCents, g.targetCents - g.savedCents)),
      0,
    );
    return {
      month,
      committedCents: sum(false) + planned + saving + [...onCards.values()].reduce((a, b) => a + b, 0),
      expectedIncomeCents: sum(true),
    };
  });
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

  const [allAccounts, goals, budgets, categories, bills, receivables, recent, history, settings, spaces] =
    await Promise.all([
      loadAccounts(supabase, userId),
      loadGoals(supabase, userId),
      loadBudgets(supabase, userId),
      loadCategories(supabase, userId),
      supabase
        .from("items")
        .select("id, title, due_at, data, owner_id, visibility, space_id")
        // As minhas e as da casa; a RLS já esconde o que é só de outras pessoas.
        .or(`owner_id.eq.${userId},visibility.eq.shared`)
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
        .select("safety_margin_cents, muted_alerts, free_horizon")
        .eq("user_id", userId)
        .maybeSingle(),
      loadSharedSpaces(supabase, userId),
    ]);
  // Um pedaço faltando daria um valor livre errado: melhor não mostrar nada.
  if (bills.error || receivables.error || recent.error || settings.error) {
    throw new Error("money_unavailable");
  }

  // Arquivada com saldo (um lançamento desfeito depois) continua aparecendo e contando.
  const accounts = allAccounts.filter((a) => !a.archived || a.balanceCents !== 0);
  const archived = allAccounts.filter((a) => a.archived && a.balanceCents === 0);

  // Quem já tem a conta seguinte criada (mesmo excluída) não projeta os próximos meses.
  const repeating = bills.data.filter((row) => row.data.repeat).map((row) => row.id);
  const followed = new Set<string>();
  if (repeating.length > 0) {
    const next = await supabase
      .from("items")
      .select("previous_bill_id")
      .in("previous_bill_id", repeating);
    if (next.error) throw new Error("money_unavailable");
    for (const row of next.data) followed.add(row.previous_bill_id);
  }

  const homes = homesOf(spaces, userId);
  const kindOf = (spaceId: string): SharedSpace =>
    spaceId === spaces.family?.spaceId ? "family" : "couple";
  const openBills: Bill[] = bills.data.map((row) => {
    const space = row.visibility === "shared" ? kindOf(row.space_id) : null;
    const dueDay = todayInSaoPaulo(new Date(row.due_at));
    const rule: BillRule | null = row.data.repeat
      ? { repeat: row.data.repeat, every: row.data.every ?? null, until: row.data.until ?? null }
      : null;
    const projected = rule && !followed.has(row.id) ? rule : null;
    const repeatDay = projected ? Number(row.data.repeat_day ?? dueDay.slice(8)) : null;
    return {
      id: row.id,
      title: row.title,
      amountCents: Number(row.data.amount_cents),
      category: row.data.category ?? "Outros",
      dueDay,
      rule,
      income: Boolean(row.data.income),
      paused: Boolean(row.data.paused),
      projected,
      repeatDay,
      space,
      payerId: row.data.payer ?? null,
      mine: row.owner_id === userId,
      canDelete: row.owner_id === userId || Boolean(homes.find((h) => h.kind === space)?.isOwner),
      // Preenchido depois: o período depende das receitas desta mesma lista.
      timesInPeriod: 1,
    };
  });
  // Pausadas e receitas esperadas não pesam no cálculo (RN-067: o que não entrou não conta).
  // Uma conta da casa pesa só para quem paga; as outras aparecem à parte.
  const forMe = openBills.filter((b) => !b.space || b.payerId === userId);
  const paidByOthers = openBills.filter((b) => b.space && b.payerId !== userId);
  const unpaidBills = forMe.filter((b) => !b.income && !b.paused);
  const pausedBills = forMe.filter((b) => !b.income && b.paused);
  const expectedIncome = forMe.filter((b) => b.income);

  const cards: CardAccount[] = accounts
    .filter((a) => a.kind === "credit_card" && !a.parentId)
    .map((account) => {
      const additional = accounts.filter((a) => a.parentId === account.id);
      const members = new Set([account.id, ...additional.map((a) => a.id)]);
      const total = account.balanceCents + additional.reduce((sum, a) => sum + a.balanceCents, 0);
      const entries = history.filter((t) => members.has(t.account_id));
      const charges = entries
        .filter((t) => Number(t.amount_cents) < 0)
        .map((t) => ({ day: t.occurred_on, cents: -Number(t.amount_cents) }));
      const nextMonths = entries
        .filter((t) => t.occurred_on > until)
        .reduce((sum, t) => sum + Number(t.amount_cents), 0);
      return {
        ...account,
        additional,
        totalCents: total,
        forecast: account.closingDay
          ? invoiceForecast({ today, closingDay: account.closingDay, dueDay: account.dueDay, charges })
          : [],
        dueThisMonthCents: Math.max(0, -(total - nextMonths)),
        invoices: account.closingDay
          ? cardInvoices({
              today,
              closingDay: account.closingDay,
              dueDay: account.dueDay,
              owedCents: -total,
              charges,
            })
          : null,
      };
    });

  // RN-065: pagamento de conta já pesa como conta pendente, então não consome o orçamento.
  const spent = new Map<string, number>();
  for (const t of history) {
    // O estorno vem positivo: devolve ao orçamento o que a compra tinha consumido.
    if ((t.kind !== "expense" && !t.refund_of) || t.bill_id || !t.category) continue;
    if (t.occurred_on < startOfMonth(today) || t.occurred_on > until) continue;
    spent.set(t.category, (spent.get(t.category) ?? 0) - Number(t.amount_cents));
  }

  const fixedSafetyMarginCents = Number(settings.data?.safety_margin_cents ?? 0);
  const muted: string[] = settings.data?.muted_alerts ?? [];
  const incomes = history
    .filter((t) => t.kind === "income")
    .map((t) => ({ day: t.occurred_on, amountCents: Number(t.amount_cents) }));
  const horizonChoice = (settings.data?.free_horizon ?? "next_income") as HorizonChoice;
  const overview = freeMoneyOverview({
    today,
    horizon: horizonChoice,
    expectedIncome: expectedIncome
      .filter((b) => !b.paused)
      .map((b) => ({ title: b.title, dueDay: b.dueDay, rule: b.projected, repeatDay: b.repeatDay })),
    accounts: accounts
      // O adicional já está somado no cartão principal.
      .filter((a) => !a.parentId)
      .map((a) => {
        const card = cards.find((c) => c.id === a.id);
        return { kind: a.kind, balanceCents: card ? -card.dueThisMonthCents : a.balanceCents };
      }),
    unpaidBills,
    reservedForGoalsCents: goals.reduce((sum, goal) => sum + goalReserveCents(goal), 0),
    plannedExpensesCents: plannedRemainingCents(budgets, spent),
    fixedSafetyMarginCents,
    incomes,
  });

  for (const bill of openBills) {
    bill.timesInPeriod = billCount(
      { dueDay: bill.dueDay, rule: bill.projected, repeatDay: bill.repeatDay },
      overview.until,
    );
  }

  const outlook = monthsAhead(today, { openBills: forMe, history, budgets, goals, cards });
  const averageIncomeCents = averageMonthlyIncome(incomes, today);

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
      .filter((goal) => isGoalLate(jointGoal(goal), today))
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
    archived,
    cards,
    goals,
    budgets,
    categories,
    spent,
    unpaidBills,
    pausedBills,
    paidByOthers,
    homes,
    myUserId: userId,
    expectedIncome,
    outlook,
    averageIncomeCents,
    fixedSafetyMarginCents,
    horizonChoice,
    muted,
    alerts,
    receivables: receivables.data,
    transactions: recent.data as unknown as TransactionRow[],
    overview,
  };
}

/**
 * O mesmo cálculo de loadMoney, guardado na memória do servidor enquanto nada mudar para a pessoa
 * (RN-181). O resultado é só de leitura: quem usa não pode alterá-lo.
 */
export async function loadMoneyCached(supabase: SupabaseClient, userId: string) {
  const version = await dataVersion(supabase);
  return remembered(memoryKey("money", userId, version), () => loadMoney(supabase, userId));
}
