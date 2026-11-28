"use server";

import { dueAtFromDay } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface TaskState {
  error?: string;
  /** Devolvidos para o formulário não perder o que foi digitado. */
  title?: string;
  day?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Quem pode ler e gravar é decidido pela RLS; aqui só garantimos que há sessão. */
async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

export async function createTask(_: TaskState, form: FormData): Promise<TaskState> {
  const title = String(form.get("title") ?? "").trim();
  const day = String(form.get("day") ?? "");
  const operationId = String(form.get("operationId") ?? "");
  const typed = { title, day };

  if (!title || title.length > 200) {
    return { ...typed, error: "Escreva a tarefa com até 200 caracteres." };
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
    kind: "task",
    visibility: "private",
    title,
    due_at: dueAt,
    client_op_id: operationId,
  });
  // 23505: a mesma operação já foi gravada (reenvio), então não duplica.
  if (error && error.code !== "23505") return failed;

  revalidatePath("/hoje");
  return {};
}

async function updateTask(id: string, change: { done_at?: string | null; deleted_at?: string }) {
  if (!UUID.test(id)) throw new Error("invalid_task");
  const { supabase } = await session();
  const { data, error } = await supabase
    .from("items")
    .update(change)
    .eq("id", id)
    .eq("kind", "task")
    .select("id");
  // Sem linha alterada também é falha: nunca fingir que salvou.
  if (error || data.length === 0) throw new Error("task_not_saved");
  revalidatePath("/hoje");
}

export async function setTaskDone(id: string, done: boolean) {
  await updateTask(id, { done_at: done ? new Date().toISOString() : null });
}

export async function deleteTask(id: string) {
  // RN-056: exclusão lógica.
  await updateTask(id, { deleted_at: new Date().toISOString() });
}
