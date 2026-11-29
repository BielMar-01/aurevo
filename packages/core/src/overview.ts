import { calculateFreeMoney, safetyMarginCents, type FreeMoneyResult } from "./free-money";
import { billDaysUntil, type BillRule } from "./recurrence";

export const EXPENSE_CATEGORIES = [
  "Alimentação",
  "Mercado",
  "Transporte",
  "Moradia",
  "Saúde",
  "Assinaturas",
  "Lazer",
  "Compras",
  "Juros e tarifas",
  "Outros",
] as const;

export const INCOME_CATEGORIES = ["Salário", "Renda extra", "Outros"] as const;

export const ACCOUNT_KINDS = {
  checking: "Conta corrente",
  wallet: "Carteira",
  savings: "Poupança",
  credit_card: "Cartão de crédito",
} as const;

export type AccountKind = keyof typeof ACCOUNT_KINDS;

/** Último dia do mês de uma data AAAA-MM-DD. */
export function endOfMonth(day: string): string {
  const [year, month] = day.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

/** Primeiro dia do mês, `monthsBack` meses antes do mês de `day`. */
export function startOfMonth(day: string, monthsBack = 0): string {
  const [year, month] = day.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, month - 1 - monthsBack, 1)).toISOString().slice(0, 10);
}

export interface Income {
  day: string;
  amountCents: number;
}

/**
 * Média das receitas nos 3 meses completos anteriores, contando só os meses com receita,
 * para quem começou há pouco não ter a média diluída por meses sem registro.
 */
export function averageMonthlyIncome(incomes: Income[], today: string): number {
  const from = startOfMonth(today, 3);
  const until = startOfMonth(today);
  const months = new Map<string, number>();
  for (const { day, amountCents } of incomes) {
    if (day < from || day >= until) continue;
    const month = day.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + amountCents);
  }
  if (months.size === 0) return 0;
  return Math.round([...months.values()].reduce((a, b) => a + b, 0) / months.size);
}

export interface OverviewInput {
  today: string;
  accounts: { kind: AccountKind; balanceCents: number }[];
  /** Só as contas ainda não pagas, com o vencimento em AAAA-MM-DD. */
  unpaidBills: (ProjectedBill & { amountCents: number })[];
  reservedForGoalsCents: number;
  plannedExpensesCents: number;
  fixedSafetyMarginCents: number;
  incomes: Income[];
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export interface ProjectedBill {
  dueDay: string;
  /**
   * Preenchidos quando os vencimentos seguintes ainda não existem e precisam ser contados.
   * Só `repeatDay` quer dizer mensal.
   */
  repeatDay?: number | null;
  rule?: BillRule | null;
}

const ruleFor = (bill: ProjectedBill): BillRule | null =>
  bill.rule ?? (bill.repeatDay ? { repeat: "monthly" } : null);

/** Quantas vezes uma conta em aberto pesa até `until`. */
export function billCount(bill: ProjectedBill, until: string): number {
  const anchor = bill.repeatDay ?? Number(bill.dueDay.slice(8));
  return billDaysUntil(bill.dueDay, ruleFor(bill), anchor, until).length;
}

/** Monta o cálculo de RN-060 a partir do que foi cadastrado. */
export function freeMoneyOverview(input: OverviewInput): FreeMoneyResult & { until: string } {
  const until = endOfMonth(input.today);
  const result = calculateFreeMoney({
    // RN-061: poupança e cartão não entram no saldo.
    balanceCents: sum(
      input.accounts
        .filter((a) => a.kind === "checking" || a.kind === "wallet")
        .map((a) => a.balanceCents),
    ),
    // RN-062: vence até o fim do mês, incluindo o que está atrasado.
    pendingBillsCents: sum(input.unpaidBills.map((b) => b.amountCents * billCount(b, until))),
    // RN-063: o que se deve nos cartões. Crédito a favor num cartão não abate outro.
    cardInvoiceCents: sum(
      input.accounts
        .filter((a) => a.kind === "credit_card")
        .map((a) => Math.max(0, -a.balanceCents)),
    ),
    reservedForGoalsCents: input.reservedForGoalsCents,
    plannedExpensesCents: input.plannedExpensesCents,
    safetyMarginCents: safetyMarginCents(
      input.fixedSafetyMarginCents,
      averageMonthlyIncome(input.incomes, input.today),
    ),
  });
  return { ...result, until };
}
