import { budgetLines } from "@aurevo/core";
import type { MoneySummary } from "@/lib/money-summary";
import { apiSession, json } from "@/lib/server/api";
import { loadMoney } from "@/lib/server/money";

/** Quantos dias à frente uma conta já aparece em Hoje. */
const SOON_DAYS = 7;

/** Resumo do dinheiro para a tela Hoje. Nunca é guardado no aparelho. */
export async function GET() {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  let money;
  try {
    money = await loadMoney(supabase, userId);
  } catch {
    return json({ error: "temporary" }, 503);
  }

  const limit = new Date(`${money.today}T12:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + SOON_DAYS);
  const soon = limit.toISOString().slice(0, 10);

  const summary: MoneySummary = {
    userId,
    today: money.today,
    overview: money.overview,
    receivableCents: money.receivables.reduce((sum, r) => sum + Number(r.amount_cents), 0),
    bills: money.unpaidBills.filter((bill) => bill.dueDay <= soon),
    accounts: money.accounts.filter((a) => !a.archived).map(({ id, name }) => ({ id, name })),
    categories: money.categories.expense,
    alerts: money.alerts.filter((alert) => alert.type !== "bill"),
    budgets: budgetLines(money.budgets, money.spent),
  };
  return json(summary);
}
