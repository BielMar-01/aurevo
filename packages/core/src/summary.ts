/** Resumo do mês, usado no fechamento (RN-077). */

export interface SummaryEntry {
  kind: "income" | "expense" | "transfer" | "reimbursement";
  amountCents: number;
  category: string | null;
  /** Numa despesa dividida, a parte que é da outra pessoa. */
  otherCents?: number;
  /** Estorno de uma compra. */
  isRefund?: boolean;
}

export interface MonthSummary {
  incomeCents: number;
  expenseCents: number;
  resultCents: number;
  /** Do maior para o menor gasto. */
  byCategory: { category: string; cents: number }[];
}

/** Transferências e recebimentos não são receita nem despesa. O gasto dividido conta só a minha parte. */
export function monthSummary(entries: SummaryEntry[]): MonthSummary {
  let incomeCents = 0;
  let expenseCents = 0;
  const categories = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind === "income") incomeCents += entry.amountCents;
    if (entry.kind !== "expense" && !entry.isRefund) continue;
    // O estorno vem positivo e, com o sinal trocado, abate a categoria.
    const mine = -entry.amountCents - (entry.otherCents ?? 0);
    expenseCents += mine;
    const category = entry.category ?? "Outros";
    categories.set(category, (categories.get(category) ?? 0) + mine);
  }
  return {
    incomeCents,
    expenseCents,
    resultCents: incomeCents - expenseCents,
    byCategory: [...categories]
      .filter(([, cents]) => cents !== 0)
      .map(([category, cents]) => ({ category, cents }))
      .sort((a, b) => b.cents - a.cents || a.category.localeCompare(b.category, "pt-BR")),
  };
}
