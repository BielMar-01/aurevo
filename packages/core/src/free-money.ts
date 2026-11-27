import { assertCents } from "./money";

/** Entradas de RN-060. Todas em centavos e nunca negativas, exceto o saldo. */
export interface FreeMoneyInput {
  balanceCents: number;
  pendingBillsCents: number;
  cardInvoiceCents: number;
  reservedForGoalsCents: number;
  plannedExpensesCents: number;
  safetyMarginCents: number;
}

export type FreeMoneyLineKey =
  | "balance"
  | "pendingBills"
  | "cardInvoice"
  | "reservedForGoals"
  | "plannedExpenses"
  | "safetyMargin";

export interface FreeMoneyLine {
  key: FreeMoneyLineKey;
  label: string;
  /** Com sinal: deduções são negativas, então a soma das linhas é o resultado. */
  amountCents: number;
}

export interface FreeMoneyResult {
  freeCents: number;
  /** Quanto falta quando o livre é negativo (RN-069); zero caso contrário. */
  shortfallCents: number;
  lines: FreeMoneyLine[];
}

const DEDUCTIONS = [
  ["pendingBills", "Contas pendentes", "pendingBillsCents"],
  ["cardInvoice", "Fatura do cartão", "cardInvoiceCents"],
  ["reservedForGoals", "Reservado para metas", "reservedForGoalsCents"],
  ["plannedExpenses", "Despesas previstas", "plannedExpensesCents"],
  ["safetyMargin", "Margem de segurança", "safetyMarginCents"],
] as const;

export function calculateFreeMoney(input: FreeMoneyInput): FreeMoneyResult {
  assertCents(input.balanceCents, "balanceCents");

  const lines: FreeMoneyLine[] = [
    { key: "balance", label: "Saldo disponível", amountCents: input.balanceCents },
  ];

  for (const [key, label, field] of DEDUCTIONS) {
    const value = input[field];
    assertCents(value, field);
    if (value < 0) throw new RangeError(`${field} não pode ser negativo`);
    lines.push({ key, label, amountCents: value === 0 ? 0 : -value });
  }

  const freeCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
  assertCents(freeCents, "freeCents");

  return { freeCents, shortfallCents: freeCents < 0 ? -freeCents : 0, lines };
}

/** RN-066: o maior entre o valor fixo e 5% da renda média mensal. */
export function safetyMarginCents(fixedCents: number, averageMonthlyIncomeCents: number): number {
  assertCents(fixedCents, "fixedCents");
  assertCents(averageMonthlyIncomeCents, "averageMonthlyIncomeCents");
  return Math.max(fixedCents, Math.round(averageMonthlyIncomeCents * 0.05), 0);
}
