"use server";

import { ALERT_TYPES, dueAtFromDay, monthSummary, parseBRL, todayInSaoPaulo } from "@aurevo/core";
import { loadCategories } from "@/lib/server/money";
import { loadMonthEntries, toSummaryEntry } from "@/lib/server/month";
import {
  BAD_AMOUNT,
  finish,
  GENERIC,
  INVALID,
  isUuid,
  MESSAGES,
  optionalCents,
  session,
  text,
  uuid,
  type ActionResult,
} from "./actions-support";

const kindOf = (form: FormData) => {
  const kind = text(form, "kind");
  return kind === "expense" || kind === "income" ? kind : null;
};

// ---------- categorias ----------
export async function addCategory(form: FormData): Promise<ActionResult> {
  const kind = kindOf(form);
  const name = text(form, "name");
  if (!kind || !name || name.length > 40) return INVALID;
  const { supabase, userId } = await session();
  const existing = (await loadCategories(supabase, userId))[kind];
  if (existing.some((c) => c.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    return { error: "Essa categoria já existe." };
  }
  const { error } = await supabase
    .from("categories")
    .upsert({ owner_id: userId, kind, name, hidden: false });
  return finish(error);
}

export async function renameCategory(form: FormData): Promise<ActionResult> {
  const kind = kindOf(form);
  const from = text(form, "from");
  const to = text(form, "to");
  if (!kind || !from || !to || to.length > 40) return INVALID;
  const { supabase, userId } = await session();
  const existing = (await loadCategories(supabase, userId))[kind];
  if (!existing.includes(from)) return INVALID;
  if (to !== from && existing.some((c) => c.toLocaleLowerCase("pt-BR") === to.toLocaleLowerCase("pt-BR"))) {
    return { error: "Já existe uma categoria com esse nome." };
  }
  const { error } = await supabase.rpc("rename_category", { p_kind: kind, p_old: from, p_new: to });
  return finish(error);
}

/** Some das escolhas; o histórico continua com o nome. */
export async function hideCategory(kind: "expense" | "income", name: string): Promise<ActionResult> {
  if (name === "Outros") return { error: MESSAGES.protected_category };
  const { supabase, userId } = await session();
  const { error } = await supabase
    .from("categories")
    .upsert({ owner_id: userId, kind, name, hidden: true });
  if (!error && kind === "expense") {
    const budget = await supabase.from("budgets").delete().eq("owner_id", userId).eq("category", name);
    if (budget.error) return finish(budget.error);
  }
  return finish(error);
}

// ---------- orçamentos ----------
export async function saveBudget(form: FormData): Promise<ActionResult> {
  const category = text(form, "category");
  const amount = optionalCents(form, "amount");
  if (amount === undefined) return BAD_AMOUNT;
  const { supabase, userId } = await session();
  if (!(await loadCategories(supabase, userId)).expense.includes(category)) return INVALID;
  // Vazio ou zero tira o orçamento.
  const { error } = amount
    ? await supabase.from("budgets").upsert({ owner_id: userId, category, monthly_cents: amount })
    : await supabase.from("budgets").delete().eq("owner_id", userId).eq("category", category);
  return finish(error);
}

// ---------- metas ----------
function goalFields(form: FormData) {
  const name = text(form, "name");
  const target = parseBRL(text(form, "target"));
  const monthly = optionalCents(form, "monthly");
  const deadline = text(form, "deadline");
  if (!name || name.length > 60) return INVALID;
  if (target === null || monthly === undefined) return BAD_AMOUNT;
  if (target <= 0) return { error: MESSAGES.invalid_amount };
  if (deadline && !dueAtFromDay(deadline)) return INVALID;
  return { values: { name, target_cents: target, monthly_cents: monthly ?? 0, deadline: deadline || null } };
}

export async function createGoal(form: FormData): Promise<ActionResult> {
  const id = uuid(form, "operationId");
  const fields = goalFields(form);
  const initial = optionalCents(form, "initial");
  if (!id) return INVALID;
  if (!("values" in fields)) return fields;
  if (initial === undefined) return BAD_AMOUNT;
  const { supabase, userId } = await session();
  const { error } = await supabase
    .from("goals")
    .insert({ id, owner_id: userId, initial_cents: initial ?? 0, ...fields.values });
  return finish(error);
}

export async function updateGoal(form: FormData): Promise<ActionResult> {
  const id = uuid(form, "goal");
  const fields = goalFields(form);
  if (!id) return INVALID;
  if (!("values" in fields)) return fields;
  const { supabase, userId } = await session();
  let values: Record<string, unknown> = fields.values;
  // Numa meta compartilhada, o aporte por mês é o de cada pessoa.
  if (form.has("shared")) {
    const { monthly_cents: monthly, ...rest } = fields.values;
    values = rest;
    const plan = await supabase
      .from("goal_plans")
      .upsert({ goal_id: id, user_id: userId, monthly_cents: monthly });
    if (plan.error) return finish(plan.error);
  }
  const { data, error } = await supabase.from("goals").update(values).eq("id", id).select("id");
  if (!error && data.length === 0) return { error: GENERIC };
  return finish(error);
}

export async function setGoalShared(
  id: string,
  shared: boolean,
  kind: "couple" | "family",
): Promise<ActionResult> {
  if (!isUuid(id)) return INVALID;
  const { supabase } = await session();
  const { error } = await supabase.rpc("share_goal", { p_goal: id, p_shared: shared, p_kind: kind });
  return finish(error);
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return INVALID;
  const { supabase } = await session();
  const { error } = await supabase.from("goals").delete().eq("id", id);
  return finish(error);
}

export async function contributeGoal(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const goal = uuid(form, "goal");
  const from = uuid(form, "from");
  const to = uuid(form, "to");
  const amount = parseBRL(text(form, "amount"));
  if (!operationId || !goal || !from || !to) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  const { supabase } = await session();
  const { error } = await supabase.rpc("contribute_goal", {
    p_op: operationId, p_goal: goal, p_from: from, p_to: to, p_amount: amount, p_day: todayInSaoPaulo(),
  });
  return finish(error);
}

// ---------- alertas (RN-079) ----------
export async function saveAlertSettings(form: FormData): Promise<ActionResult> {
  const muted = Object.keys(ALERT_TYPES).filter((type) => form.get(type) !== "on");
  const { supabase, userId } = await session();
  const { error } = await supabase
    .from("money_settings")
    .upsert({ user_id: userId, muted_alerts: muted, updated_at: new Date().toISOString() });
  return finish(error);
}

// ---------- fechamento (RN-077) ----------
export async function closeMonth(form: FormData): Promise<ActionResult> {
  const month = text(form, "month");
  if (!/^\d{4}-\d{2}-01$/.test(month) || month >= `${todayInSaoPaulo().slice(0, 7)}-01`) {
    return { error: "Só dá para fechar um mês que já terminou." };
  }
  const { supabase, userId } = await session();
  // O resumo é recalculado aqui: o que fica guardado não vem do navegador.
  const entries = await loadMonthEntries(supabase, userId, month);
  const { error } = await supabase.from("month_closings").upsert({
    owner_id: userId,
    month,
    summary: monthSummary(entries.map(toSummaryEntry)),
    note: text(form, "note").slice(0, 500) || null,
    closed_at: new Date().toISOString(),
  });
  return finish(error);
}

export async function reopenMonth(month: string): Promise<ActionResult> {
  const { supabase, userId } = await session();
  const { error } = await supabase
    .from("month_closings")
    .delete()
    .eq("owner_id", userId)
    .eq("month", month);
  return finish(error);
}

export async function withdrawGoal(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const goal = uuid(form, "goal");
  const from = uuid(form, "from");
  const to = uuid(form, "to");
  const amount = parseBRL(text(form, "amount"));
  if (!operationId || !goal || !from || !to) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  const { supabase } = await session();
  const { error } = await supabase.rpc("withdraw_goal", {
    p_op: operationId, p_goal: goal, p_from: from, p_to: to, p_amount: amount, p_day: todayInSaoPaulo(),
  });
  return finish(error);
}
