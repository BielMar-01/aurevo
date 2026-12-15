/** As leituras simples de Dinheiro: contas, categorias, metas e orçamentos. */
import {
  effectiveCategories,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Goal,
  type SharedSpace,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Account, type GoalRow } from "./money-types";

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
