import type { FreeMoneyInput } from "@aurevo/core";

/** Exemplo fictício, exibido apenas no modo demonstração. */
export const DEMO_FREE_MONEY: FreeMoneyInput = {
  balanceCents: 500_000,
  pendingBillsCents: 120_000,
  cardInvoiceCents: 100_000,
  reservedForGoalsCents: 50_000,
  plannedExpensesCents: 60_000,
  safetyMarginCents: 30_000,
};

export const DEMO_TASKS = [
  { title: "Treino de 30 minutos", space: "Pessoal", when: "manhã", done: true },
  { title: "Revisar proposta do cliente", space: "Pessoal", when: "14h", done: false },
  { title: "Comprar leite", space: "Casal", when: "hoje", done: false },
  { title: "Reunião de pais", space: "Família", when: "sábado, 10h", done: false },
] as const;
