"use server";

import { ACCOUNT_KINDS, BILL_REPEATS, dueAtFromDay, HORIZONS, parseBRL, todayInSaoPaulo } from "@aurevo/core";
import { loadCategories } from "@/lib/server/money";
import {
  BAD_AMOUNT,
  finish,
  GENERIC,
  INVALID,
  isUuid,
  MESSAGES,
  optionalCents,
  optionalDay,
  session,
  text,
  uuid,
  type ActionResult,
} from "./actions-support";

const BAD_CARD: ActionResult = {
  error: "Confira o cartão: fechamento e vencimento de 1 a 31 e limite maior que zero.",
};

function cardFields(form: FormData) {
  const closing = optionalDay(form, "closingDay", 31);
  const due = optionalDay(form, "dueDay", 31);
  const limit = optionalCents(form, "limit");
  if (closing === undefined || due === undefined || limit === undefined || limit === 0) return null;
  return { closing_day: closing, due_day: due, limit_cents: limit };
}

export async function createAccount(form: FormData): Promise<ActionResult> {
  const id = uuid(form, "operationId");
  const name = text(form, "name");
  const kind = text(form, "kind");
  const typed = parseBRL(text(form, "balance") || "0");
  if (!id || !name || name.length > 60 || !Object.hasOwn(ACCOUNT_KINDS, kind)) return INVALID;
  if (typed === null) return BAD_AMOUNT;
  // Um cartão adicional não tem fatura nem limite próprios.
  const parent = kind === "credit_card" ? uuid(form, "parent") : null;
  const card = parent ? { parent_id: parent } : kind === "credit_card" ? cardFields(form) : {};
  if (!card) return BAD_CARD;

  const { supabase, userId } = await session();
  const { error } = await supabase.from("accounts").insert({
    id,
    owner_id: userId,
    name,
    kind,
    // No cartão a pessoa informa quanto deve; guardado como negativo.
    opening_balance_cents: kind === "credit_card" ? -typed : typed,
    ...card,
  });
  return finish(error);
}

export async function updateAccount(form: FormData): Promise<ActionResult> {
  const id = uuid(form, "account");
  const name = text(form, "name");
  if (!id || !name || name.length > 60) return INVALID;
  const isCard = text(form, "kind") === "credit_card";
  const hasInvoice = isCard && !form.has("additional");
  const card = hasInvoice ? cardFields(form) : {};
  if (!card) return BAD_CARD;
  // O valor inicial também pode ser corrigido. No cartão a pessoa informa quanto devia, guardado como negativo.
  const typedOpening = text(form, "opening");
  let opening: { opening_balance_cents: number } | Record<string, never> = {};
  if (form.has("opening") && typedOpening !== "") {
    const typed = parseBRL(typedOpening);
    if (typed === null) return BAD_AMOUNT;
    opening = { opening_balance_cents: isCard ? -typed : typed };
  }

  const { supabase } = await session();
  const { data, error } = await supabase
    .from("accounts")
    .update({ name, ...card, ...opening })
    .eq("id", id)
    .select("id");
  if (!error && data.length === 0) return { error: GENERIC };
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
  const debtor = type === "expense" ? text(form, "debtor") : "";
  const otherText = type === "expense" ? text(form, "other") : "";
  const other = otherText ? parseBRL(otherText) : 0;
  if (other === null) return BAD_AMOUNT;
  const couple = type === "expense" && form.get("couple") === "on";
  if (couple && debtor) return { error: MESSAGES.invalid_couple_expense };
  const installments = type === "expense" ? Number(text(form, "installments") || "1") : 1;
  if (installments > 1 && (debtor || other)) {
    return { error: "Compra parcelada não pode ser dividida com alguém." };
  }

  const { supabase, userId } = await session();
  const categories = await loadCategories(supabase, userId);
  const category = text(form, "category");
  if (!categories[type].includes(category)) return { error: MESSAGES.category_required };
  const description = text(form, "description") || null;

  if (installments > 1) {
    const { error } = await supabase.rpc("add_installments", {
      p_op: operationId, p_card: account, p_amount: amount, p_count: installments, p_day: day,
      p_category: category, p_description: description, p_couple: couple,
    });
    return finish(error);
  }

  const { error } = await supabase.rpc("add_entry", {
    p_op: operationId,
    p_account: account,
    p_kind: type,
    p_amount: amount,
    p_day: day,
    p_category: category,
    p_description: description,
    p_debtor: debtor || null,
    p_other: other,
    p_couple: couple,
  });
  return finish(error);
}

export async function editTransaction(form: FormData): Promise<ActionResult> {
  const id = uuid(form, "transaction");
  if (!id) return INVALID;
  // O formulário só envia o que aquele tipo de lançamento deixa mudar.
  const amount = form.has("amount") ? parseBRL(text(form, "amount")) : null;
  if (form.has("amount") && amount === null) return BAD_AMOUNT;
  const day = form.has("day") ? text(form, "day") : null;
  if (day !== null && !dueAtFromDay(day)) return INVALID;
  const account = form.has("account") ? uuid(form, "account") : null;
  const to = form.has("to") ? uuid(form, "to") : null;
  if ((form.has("account") && !account) || (form.has("to") && !to)) return INVALID;
  const category = form.has("category") ? text(form, "category") : null;
  if (form.has("category") && !category) return { error: MESSAGES.category_required };

  const { supabase } = await session();
  const { error } = await supabase.rpc("edit_transaction", {
    p_id: id, p_account: account, p_amount: amount, p_day: day,
    p_category: category, p_description: text(form, "description") || null, p_to: to,
  });
  return finish(error);
}

export async function addRefund(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const transaction = uuid(form, "transaction");
  const amount = parseBRL(text(form, "amount"));
  const day = text(form, "day");
  if (!operationId || !transaction || !dueAtFromDay(day)) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  const { supabase } = await session();
  const { error } = await supabase.rpc("add_refund", {
    p_op: operationId, p_transaction: transaction, p_amount: amount, p_day: day,
  });
  return finish(error);
}

export async function anticipateInstallments(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const group = uuid(form, "group");
  const count = Number(text(form, "count"));
  const discount = optionalCents(form, "discount");
  if (!operationId || !group || !Number.isInteger(count) || count < 1) return INVALID;
  if (discount === undefined) return BAD_AMOUNT;
  const { supabase } = await session();
  const { error } = await supabase.rpc("anticipate_installments", {
    p_op: operationId, p_group: group, p_count: count, p_discount: discount ?? 0,
  });
  return finish(error);
}

export async function payInvoice(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const card = uuid(form, "card");
  const from = uuid(form, "from");
  const amount = parseBRL(text(form, "amount"));
  const fees = optionalCents(form, "fees");
  if (!operationId || !card || !from) return INVALID;
  if (amount === null || fees === undefined) return BAD_AMOUNT;
  const { supabase } = await session();
  const { error } = await supabase.rpc("pay_invoice", {
    p_op: operationId, p_card: card, p_from: from, p_amount: amount,
    p_day: todayInSaoPaulo(), p_fees: fees ?? 0,
  });
  return finish(error);
}

export async function setAccountArchived(id: string, archived: boolean): Promise<ActionResult> {
  if (!isUuid(id)) return INVALID;
  const { supabase } = await session();
  const { error } = await supabase.rpc("set_account_archived", {
    p_account: id, p_archived: archived,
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

/** Os campos de repetição como ficam guardados; devolve a mensagem quando não fecham. */
function billRepeat(form: FormData, day: string, anchorDay: number) {
  const repeat = text(form, "repeat");
  if (!repeat) return { values: {} };
  if (!Object.hasOwn(BILL_REPEATS, repeat)) return INVALID;
  const every = Number(text(form, "every") || "1");
  if (!Number.isInteger(every) || every < 1 || every > 24) {
    return { error: "O intervalo vai de 1 a 24." };
  }
  const until = text(form, "until");
  if (until && (!dueAtFromDay(until) || until < day)) {
    return { error: "A data final vem antes do vencimento." };
  }
  return {
    values: {
      repeat,
      ...(repeat === "weekly" ? {} : { repeat_day: anchorDay }),
      ...(every > 1 ? { every } : {}),
      ...(until ? { until } : {}),
    },
  };
}

/** Conta a pagar ou, com `income`, uma receita que está para entrar. */
export async function createBill(form: FormData): Promise<ActionResult> {
  const operationId = uuid(form, "operationId");
  const title = text(form, "title");
  const day = text(form, "day");
  const dueAt = dueAtFromDay(day);
  const amount = parseBRL(text(form, "amount"));
  const category = text(form, "category");
  const income = form.has("income");
  if (!operationId || !title || title.length > 200 || !dueAt) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  if (amount <= 0) return { error: MESSAGES.invalid_amount };
  const repeat = billRepeat(form, day, Number(day.slice(8)));
  if (!("values" in repeat)) return repeat;

  const { supabase, userId } = await session();
  const categories = await loadCategories(supabase, userId);
  if (!categories[income ? "income" : "expense"].includes(category)) return INVALID;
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
    data: { amount_cents: amount, category, ...(income ? { income: true } : {}), ...repeat.values },
    client_op_id: operationId,
  });
  return finish(error);
}

/** Só a conta em aberto, desta pessoa. */
async function openBill(id: string) {
  const { supabase } = await session();
  const current = await supabase
    .from("items")
    .select("data, due_at")
    // A RLS decide: a própria conta ou uma da casa (RN-034).
    .eq("id", id)
    .eq("kind", "bill")
    .is("done_at", null)
    .is("deleted_at", null)
    .single();
  return { supabase, current };
}

type BillChange = { title?: string; due_at?: string; data: Record<string, unknown> };

async function saveBill(
  supabase: Awaited<ReturnType<typeof session>>["supabase"],
  id: string,
  change: BillChange,
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("items")
    .update(change)
    .eq("id", id)
    .is("done_at", null)
    .select("id");
  if (!error && data.length === 0) return { error: GENERIC };
  return finish(error);
}

export async function updateBill(form: FormData): Promise<ActionResult> {
  const bill = uuid(form, "bill");
  const title = text(form, "title");
  const day = text(form, "day");
  const dueAt = dueAtFromDay(day);
  const amount = parseBRL(text(form, "amount"));
  if (!bill || !title || title.length > 200 || !dueAt) return INVALID;
  if (amount === null) return BAD_AMOUNT;
  if (amount <= 0) return { error: MESSAGES.invalid_amount };

  const { supabase, current } = await openBill(bill);
  if (current.error) return { error: GENERIC };
  const old = current.data.data as Record<string, unknown>;
  // Sem mudar a data, o dia combinado continua: 31 não vira 28 depois de fevereiro.
  const sameDay = todayInSaoPaulo(new Date(current.data.due_at)) === day;
  const repeat = billRepeat(
    form,
    day,
    sameDay && old.repeat_day ? Number(old.repeat_day) : Number(day.slice(8)),
  );
  if (!("values" in repeat)) return repeat;
  const keep = Object.fromEntries(
    Object.entries(old).filter(([key]) => !["repeat", "repeat_day", "every", "until"].includes(key)),
  );
  return saveBill(supabase, bill, {
    title,
    due_at: dueAt,
    data: { ...keep, amount_cents: amount, ...repeat.values },
  });
}

/** RN-035: passa entre "só minha" e "da casa". Só quem criou. */
export async function setBillShared(
  id: string,
  shared: boolean,
  kind: "couple" | "family",
): Promise<ActionResult> {
  if (!isUuid(id)) return INVALID;
  const { supabase } = await session();
  const { data, error } = await supabase.rpc("share_bill", { p_bill: id, p_shared: shared, p_kind: kind });
  if (!error && !data) return { error: GENERIC };
  return finish(error);
}

export async function setBillPayer(form: FormData): Promise<ActionResult> {
  const bill = uuid(form, "bill");
  const payer = uuid(form, "payer");
  if (!bill || !payer) return INVALID;
  const { supabase, current } = await openBill(bill);
  if (current.error) return { error: GENERIC };
  return saveBill(supabase, bill, { data: { ...current.data.data, payer } });
}

export async function setBillPaused(id: string, paused: boolean): Promise<ActionResult> {
  if (!isUuid(id)) return INVALID;
  const { supabase, current } = await openBill(id);
  if (current.error) return { error: GENERIC };
  const data = { ...(current.data.data as Record<string, unknown>) };
  if (paused) data.paused = true;
  else delete data.paused;
  return saveBill(supabase, id, { data });
}

export async function deleteBill(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return INVALID;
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

export async function saveSafetyMargin(form: FormData): Promise<ActionResult> {
  const margin = parseBRL(text(form, "margin") || "0");
  if (margin === null || margin < 0) return BAD_AMOUNT;
  const horizon = text(form, "horizon");
  if (!Object.hasOwn(HORIZONS, horizon)) return INVALID;

  const { supabase, userId } = await session();
  const { error } = await supabase.from("money_settings").upsert({
    user_id: userId,
    safety_margin_cents: margin,
    free_horizon: horizon,
    updated_at: new Date().toISOString(),
  });
  return finish(error);
}
