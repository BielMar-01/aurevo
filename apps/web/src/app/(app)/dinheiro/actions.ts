"use server";

import {
  ACCOUNT_KINDS,
  dueAtFromDay,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  parseBRL,
  todayInSaoPaulo,
} from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Linha repetida: a mesma operação já tinha sido gravada. */
const DUPLICATE = "23505";

const MESSAGES: Record<string, string> = {
  invalid_amount: "Informe um valor maior que zero.",
  invalid_date: "Use uma data de hoje ou anterior.",
  invalid_split: "Para dividir, informe o nome e uma parte menor ou igual ao valor.",
  category_required: "Escolha uma categoria.",
  same_account: "Escolha duas contas diferentes.",
  account_not_found: "Essa conta não foi encontrada.",
  invalid_account: "Escolha uma conta que não seja cartão.",
  no_partner: "A outra pessoa ainda não está no Casal.",
  invalid_couple_expense: "Despesa dividida com alguém não entra no acerto do casal.",
  receivable_already_settled:
    "A parte dividida já foi recebida. Desfaça primeiro o recebimento.",
};
const GENERIC = "Não consegui salvar. Tente de novo.";

/** Quem pode ler e gravar é decidido no banco; aqui só garantimos que há sessão. */
async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/dinheiro");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

function finish(error: { code?: string; message: string } | null): ActionResult {
  if (error && error.code !== DUPLICATE) return { error: MESSAGES[error.message] ?? GENERIC };
  revalidatePath("/dinheiro");
  return {};
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const uuid = (form: FormData, name: string) => {
  const value = text(form, name);
  return UUID.test(value) ? value : null;
};
const INVALID: ActionResult = { error: "Confira os campos e tente de novo." };
const BAD_AMOUNT: ActionResult = { error: "Escreva o valor assim: 1.400,00" };

export async function createAccount(form: FormData): Promise<ActionResult> {
  const id = uuid(form, "operationId");
  const name = text(form, "name");
  const kind = text(form, "kind");
  const typed = parseBRL(text(form, "balance") || "0");
  if (!id || !name || name.length > 60 || !Object.hasOwn(ACCOUNT_KINDS, kind)) return INVALID;
  if (typed === null) return BAD_AMOUNT;

  const { supabase, userId } = await session();
  const { error } = await supabase.from("accounts").insert({
    id,
    owner_id: userId,
    name,
    kind,
    // No cartão a pessoa informa quanto deve; guardado como negativo.
    opening_balance_cents: kind === "credit_card" ? -typed : typed,
  });
  return finish(error);
}

export async function deleteAccount(id: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.from("accounts").delete().eq("id", id);
  if (error?.code === "23503") {
    return { error: "Esta conta tem lançamentos no histórico e não pode ser excluída." };
  }
  return finish(error);
}

export async function createEntry(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const account = uuid(form, "account");
  const type = text(form, "type");
  const day = text(form, "day");
  const amount = parseBRL(text(form, "amount"));
  if (!operationId || !account || !dueAtFromDay(day)) return INVALID;
  if (amount === null) return BAD_AMOUNT;

  if (type === "transfer") {
    const to = uuid(form, "to");
    if (!to) return INVALID;
    const { supabase } = await session();
    const { error } = await supabase.rpc("add_transfer", {
      p_op: operationId, p_from: account, p_to: to, p_amount: amount, p_day: day,
    });
    return finish(error);
  }

  if (type !== "expense" && type !== "income") return INVALID;
  const category = text(form, "category");
  const categories: readonly string[] = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  if (!categories.includes(category)) return { error: MESSAGES.category_required };

  const debtor = type === "expense" ? text(form, "debtor") : "";
  const otherText = type === "expense" ? text(form, "other") : "";
  const other = otherText ? parseBRL(otherText) : 0;
  if (other === null) return BAD_AMOUNT;

  const couple = type === "expense" && form.get("couple") === "on";
  if (couple && debtor) return { error: MESSAGES.invalid_couple_expense };

  const { supabase } = await session();
  const { error } = await supabase.rpc("add_entry", {
    p_op: operationId,
    p_account: account,
    p_kind: type,
    p_amount: amount,
    p_day: day,
    p_category: category,
    p_description: text(form, "description") || null,
    p_debtor: debtor || null,
    p_other: other,
    p_couple: couple,
  });
  return finish(error);
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("delete_transaction", { p_id: id });
  return finish(error);
}

export async function setCoupleExpense(id: string, couple: boolean): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("set_couple_expense", {
    p_transaction: id,
    p_couple: couple,
  });
  return finish(error);
}

export async function createBill(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const title = text(form, "title");
  const dueAt = dueAtFromDay(text(form, "day"));
  const amount = parseBRL(text(form, "amount"));
  const category = text(form, "category");
  if (!operationId || !title || title.length > 200 || !dueAt) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  if (amount <= 0) return { error: MESSAGES.invalid_amount };
  if (!(EXPENSE_CATEGORIES as readonly string[]).includes(category)) return INVALID;
  const day = text(form, "day");
  const repeat =
    form.get("repeat") === "on" ? { repeat: "monthly", repeat_day: Number(day.slice(8)) } : {};

  const { supabase, userId } = await session();
  const space = await supabase
    .from("spaces").select("id").eq("kind", "personal").eq("owner_id", userId).single();
  if (space.error) return { error: GENERIC };

  const { error } = await supabase.from("items").insert({
    space_id: space.data.id,
    owner_id: userId,
    kind: "bill",
    visibility: "private",
    title,
    due_at: dueAt,
    data: { amount_cents: amount, category, ...repeat },
    client_op_id: operationId,
  });
  return finish(error);
}

/** Contas como luz e água mudam de valor a cada mês. */
export async function updateBillAmount(form: FormData): Promise<ActionResult> {
  const bill = uuid(form, "bill");
  const amount = parseBRL(text(form, "amount"));
  if (!bill) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  if (amount <= 0) return { error: MESSAGES.invalid_amount };

  const { supabase, userId } = await session();
  const current = await supabase
    .from("items")
    .select("data")
    .eq("id", bill)
    .eq("owner_id", userId)
    .eq("kind", "bill")
    .is("done_at", null)
    .is("deleted_at", null)
    .single();
  if (current.error) return { error: GENERIC };
  const { data, error } = await supabase
    .from("items")
    .update({ data: { ...current.data.data, amount_cents: amount } })
    .eq("id", bill)
    .is("done_at", null)
    .select("id");
  if (!error && data.length === 0) return { error: GENERIC };
  return finish(error);
}

export async function deleteBill(id: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { data, error } = await supabase
    .from("items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("kind", "bill")
    .select("id");
  if (!error && data.length === 0) return { error: GENERIC };
  return finish(error);
}

export async function payBill(form: FormData): Promise<ActionResult> {
  const bill = uuid(form, "bill");
  const account = uuid(form, "account");
  if (!bill || !account) return INVALID;
  const { supabase } = await session();
  const { error } = await supabase.rpc("pay_bill", {
    p_bill: bill, p_account: account, p_day: todayInSaoPaulo(),
  });
  return finish(error);
}

export async function createReceivable(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const debtor = text(form, "debtor");
  const amount = parseBRL(text(form, "amount"));
  if (!operationId || !debtor || debtor.length > 80) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  if (amount <= 0) return { error: MESSAGES.invalid_amount };

  const { supabase, userId } = await session();
  const { error } = await supabase.from("receivables").insert({
    owner_id: userId,
    debtor_name: debtor,
    amount_cents: amount,
    reason: text(form, "reason").slice(0, 200) || null,
    client_op_id: operationId,
  });
  return finish(error);
}

export async function deleteReceivable(id: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { data, error } = await supabase.from("receivables").delete().eq("id", id).select("id");
  if (!error && data.length === 0) return { error: GENERIC };
  return finish(error);
}

export async function settleReceivable(form: FormData): Promise<ActionResult> {
  const receivable = uuid(form, "receivable");
  const account = uuid(form, "account");
  if (!receivable || !account) return INVALID;
  const { supabase } = await session();
  const { error } = await supabase.rpc("settle_receivable", {
    p_receivable: receivable, p_account: account, p_day: todayInSaoPaulo(),
  });
  return finish(error);
}

export async function saveAdjustments(form: FormData): Promise<ActionResult> {
  const values = ["reserved", "planned", "margin"].map((name) => parseBRL(text(form, name) || "0"));
  if (values.some((value) => value === null || value < 0)) return BAD_AMOUNT;
  const [reserved, planned, margin] = values;

  const { supabase, userId } = await session();
  const { error } = await supabase.from("money_settings").upsert({
    user_id: userId,
    reserved_goals_cents: reserved,
    planned_expenses_cents: planned,
    safety_margin_cents: margin,
    updated_at: new Date().toISOString(),
  });
  return finish(error);
}
