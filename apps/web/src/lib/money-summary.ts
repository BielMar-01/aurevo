import type { Alert, BudgetLine, CategoryHint, FreeMoneyResult, Horizon } from "@aurevo/core";
import type { Bill } from "@/lib/server/money";

/** Resposta de /api/money/entry. */
export interface EntryOptions {
  userId: string;
  today: string;
  accounts: { id: string; name: string; card: boolean }[];
  categories: { expense: string[]; income: string[] };
  /** O que já foi lançado com descrição, para sugerir a categoria. */
  hints: CategoryHint[];
  /** Preenchido quando há com quem fazer o acerto do casal. */
  partnerName: string | null;
}

/** Resposta de /api/money. */
export interface MoneySummary {
  userId: string;
  today: string;
  overview: FreeMoneyResult & { until: string; horizon: Horizon };
  receivableCents: number;
  /** Atrasadas e as que vencem nos próximos dias. */
  bills: Bill[];
  accounts: { id: string; name: string }[];
  /** Categorias de gasto, para registrar uma compra a partir das listas. */
  categories: string[];
  /** Sem os de conta a vencer: elas já aparecem na lista. */
  alerts: Alert[];
  /** Orçamento do mês por categoria, do mais apertado ao mais folgado. */
  budgets: BudgetLine[];
}
