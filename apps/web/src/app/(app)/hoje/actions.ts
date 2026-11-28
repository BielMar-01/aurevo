"use server";

import { dueAtFromDay, todayInSaoPaulo } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ItemState {
  error?: string;
  /** Devolvidos para o formulário não perder o que foi digitado. */
  title?: string;
  day?: string;
}

type Kind = "task" | "habit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Código do Postgres para linha repetida: a operação já tinha sido gravada. */
const DUPLICATE = "23505";

/** Quem pode ler e gravar é decidido pela RLS; aqui só garantimos que há sessão. */
async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

async function createItem(kind: Kind, form: FormData): Promise<ItemState> {
  const title = String(form.get("title") ?? "").trim();
  const day = String(form.get("day") ?? "");
  const operationId = String(form.get("operationId") ?? "");
  const typed = { title, day };

  if (!title || title.length > 200) {
    return { ...typed, error: "Escreva um nome com até 200 caracteres." };
  }
  const dueAt = day ? dueAtFromDay(day) : null;
  if (day && !dueAt) return { ...typed, error: "Essa data não existe." };
  if (!UUID.test(operationId)) return { ...typed, error: "Atualize a página e tente de novo." };

  const { supabase, userId } = await session();
  const failed = { ...typed, error: "Não consegui salvar. Tente de novo." };

  const space = await supabase
    .from("spaces")
    .select("id")
    .eq("kind", "personal")
    .eq("owner_id", userId)
    .single();
  if (space.error) return failed;

  // RN-031: o que nasce no espaço Pessoal é só da pessoa.
  const { error } = await supabase.from("items").insert({
    space_id: space.data.id,
    owner_id: userId,
    kind,
    visibility: "private",
    title,
    due_at: dueAt,
    client_op_id: operationId,
  });
  if (error && error.code !== DUPLICATE) return failed;

  revalidatePath("/hoje");
  return {};
}

export async function createTask(_: ItemState, form: FormData) {
  return createItem("task", form);
}

export async function createHabit(_: ItemState, form: FormData) {
  return createItem("habit", form);
}

async function updateItem(
  kind: Kind,
  id: string,
  change: { done_at?: string | null; deleted_at?: string },
) {
  if (!UUID.test(id)) throw new Error("invalid_item");
  const { supabase } = await session();
  const { data, error } = await supabase
    .from("items")
    .update(change)
    .eq("id", id)
    .eq("kind", kind)
    .select("id");
  // Sem linha alterada também é falha: nunca fingir que salvou.
  if (error || data.length === 0) throw new Error("item_not_saved");
  revalidatePath("/hoje");
}

export async function setTaskDone(id: string, done: boolean) {
  await updateItem("task", id, { done_at: done ? new Date().toISOString() : null });
}

// RN-056: exclusão lógica.
export async function deleteTask(id: string) {
  await updateItem("task", id, { deleted_at: new Date().toISOString() });
}

export async function deleteHabit(id: string) {
  await updateItem("habit", id, { deleted_at: new Date().toISOString() });
}

export async function setHabitCheck(id: string, day: string, checked: boolean) {
  if (!UUID.test(id)) throw new Error("invalid_item");
  const { supabase, userId } = await session();

  // Tela aberta de um dia para o outro: só atualiza, sem marcar a data errada.
  if (day === todayInSaoPaulo()) {
    const { error } = checked
      ? await supabase.from("habit_checks").insert({ item_id: id, day, user_id: userId })
      : await supabase.from("habit_checks").delete().eq("item_id", id).eq("day", day);
    if (error && error.code !== DUPLICATE) throw new Error("item_not_saved");
  }

  revalidatePath("/hoje");
}
