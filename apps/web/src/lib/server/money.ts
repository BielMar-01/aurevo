import {
  averageMonthlyIncome,
  billCount,
  billDaysUntil,
  buildAlerts,
  cardInvoices,
  endOfMonth,
  freeMoneyOverview,
  goalReserveCents,
  invoiceForecast,
  isGoalLate,
  plannedRemainingCents,
  startOfMonth,
  todayInSaoPaulo,
  type BillRule,
  type HorizonChoice,
  type SharedSpace,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { homesOf, loadSharedSpaces } from "./couple";
import { fetchAll } from "./fetch-all";
import { dataVersion, memoryKey, remembered } from "./version";
import {
  TRANSACTION_COLUMNS,
  CARD_HISTORY_DAYS,
  type CardAccount,
  type Bill,
  type GoalRow,
  type TransactionRow,
} from "./money-types";
import { loadAccounts, loadCategories, loadGoals, jointGoal, loadBudgets } from "./money-loaders";
export * from "./money-types";
export * from "./money-loaders";

/** Quantos meses à frente o "Posso comprar?" estima. */
const OUTLOOK_MONTHS = 12;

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
