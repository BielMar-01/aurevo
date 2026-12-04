import { budgetLines } from "@aurevo/core";
import type { MoneySummary } from "@/lib/money-summary";
import { apiSession, json } from "@/lib/server/api";
import { loadMoneyCached } from "@/lib/server/money";
import { dataVersion, etagFor, jsonWithEtag, notModified } from "@/lib/server/version";

/** Quantos dias à frente uma conta já aparece em Hoje. */
const SOON_DAYS = 7;

/** Resumo do dinheiro para a tela Hoje. Não é guardado no aparelho: só fica na memória da tela, com a etiqueta para perguntar "mudou?". */
export async function GET(request: Request) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  // Nada mudou desde a última vez: o aparelho já tem este resumo.
  const version = await dataVersion(supabase);
  const etag = version === null ? null : etagFor("money", userId, version);
  const same = etag ? notModified(request, etag) : null;
  if (same) return same;

  let money;
  try {
    money = await loadMoneyCached(supabase, userId);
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
  return jsonWithEtag(summary, etag);
}
