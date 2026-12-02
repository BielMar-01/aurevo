/** Metas (RN-064, RN-074, RN-075) e despesas previstas (RN-065). */

export interface Goal {
  targetCents: number;
  savedCents: number;
  monthlyCents: number;
  /** Aportes feitos no mês atual. */
  monthCents: number;
  deadline: string | null;
}

/** RN-064: o aporte planejado do mês que ainda não foi feito, sem passar do que falta. */
export function goalReserveCents(goal: Goal): number {
  const missingAtMonthStart = goal.targetCents - (goal.savedCents - goal.monthCents);
  const planned = Math.max(0, Math.min(goal.monthlyCents, missingAtMonthStart));
  // Retirar da meta não faz o mês pedir mais que o aporte planejado.
  return Math.max(0, planned - Math.max(0, goal.monthCents));
}

/** RN-074. null quando falta valor e não há aporte planejado. */
export function monthsToGoal(goal: Goal): number | null {
  const missing = goal.targetCents - goal.savedCents;
  if (missing <= 0) return 0;
  return goal.monthlyCents > 0 ? Math.ceil(missing / goal.monthlyCents) : null;
}

export const goalPercent = (goal: Goal) =>
  Math.min(100, Math.floor((goal.savedCents * 100) / goal.targetCents));

const monthIndex = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));

/** Atrasada: o prazo passou, ou no ritmo planejado não dá para chegar até ele. */
export function isGoalLate(goal: Goal, today: string): boolean {
  if (!goal.deadline || goal.savedCents >= goal.targetCents) return false;
  if (goal.deadline < today) return true;
  const months = monthsToGoal(goal);
  if (months === null) return true;
  // O mês atual conta enquanto o aporte dele não foi feito.
  const available =
    monthIndex(goal.deadline) - monthIndex(today) + (goalReserveCents(goal) > 0 ? 1 : 0);
  return months > available;
}

export interface Budget {
  category: string;
  monthlyCents: number;
}

/** RN-065: cada gasto consome a previsão da categoria; o que passa dela só pesa no saldo. */
export function plannedRemainingCents(
  budgets: Budget[],
  spentByCategory: ReadonlyMap<string, number>,
): number {
  return budgets.reduce(
    (total, b) => total + Math.max(0, b.monthlyCents - (spentByCategory.get(b.category) ?? 0)),
    0,
  );
}

/** RN-052: as categorias padrão, menos as escondidas, mais as criadas. "Outros" fica no fim. */
export function effectiveCategories(
  defaults: readonly string[],
  custom: { name: string; hidden: boolean }[],
): string[] {
  const hidden = new Set(custom.filter((c) => c.hidden).map((c) => c.name));
  const names = new Set(defaults.filter((name) => !hidden.has(name)));
  for (const c of custom) if (!c.hidden) names.add(c.name);
  names.delete("Outros");
  return [...names, "Outros"];
}

export interface BudgetLine {
  category: string;
  budgetCents: number;
  spentCents: number;
  /** Quanto ainda cabe; negativo quando passou. */
  leftCents: number;
  /** Quanto do orçamento já foi usado, de 0 a 100 (passou de 100 vira 100). */
  percent: number;
  over: boolean;
}

/**
 * Orçamento do mês por categoria, do mais apertado para o mais folgado (RN-065). Categoria sem
 * valor definido fica de fora.
 */
export function budgetLines(
  budgets: Budget[],
  spentByCategory: ReadonlyMap<string, number>,
): BudgetLine[] {
  return budgets
    .filter((b) => b.monthlyCents > 0)
    .map((b) => {
      const spentCents = Math.max(0, spentByCategory.get(b.category) ?? 0);
      return {
        category: b.category,
        budgetCents: b.monthlyCents,
        spentCents,
        leftCents: b.monthlyCents - spentCents,
        percent: Math.min(100, Math.round((spentCents / b.monthlyCents) * 100)),
        over: spentCents > b.monthlyCents,
      };
    })
    .sort((a, b) => b.spentCents / b.budgetCents - a.spentCents / a.budgetCents || a.category.localeCompare(b.category, "pt-BR"));
}
