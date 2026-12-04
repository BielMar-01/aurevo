"use server";

import { MAX_GOAL_TITLE, MAX_GOAL_WHY, parseBRL, todayInSaoPaulo } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string };
const GENERIC = "Não consegui salvar. Tente de novo.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const LIMIT = "23514";

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/metas");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}
const refresh = () => revalidatePath("/metas");
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function createGoal(form: FormData): Promise<Result> {
  const title = text(form, "title");
  const why = text(form, "why");
  const day = text(form, "day");
  const money = text(form, "money");
  if (!title || title.length > MAX_GOAL_TITLE) return { error: `Dê um nome à meta, com até ${MAX_GOAL_TITLE} letras.` };
  if (why.length > MAX_GOAL_WHY) return { error: `O porquê pode ter até ${MAX_GOAL_WHY} letras.` };
  if (day && (!DAY.test(day) || Number.isNaN(Date.parse(`${day}T12:00:00Z`)))) return { error: "Confira a data." };
  if (day && day < todayInSaoPaulo()) return { error: "A data da meta não pode ter passado." };
  let target: number | null = null;
  if (money) {
    target = parseBRL(money);
    if (target === null || target <= 0) return { error: "Escreva o valor em reais, como 5.000,00." };
  }
  const { supabase, userId } = await session();
  const { error } = await supabase.from("life_goals").insert({
    owner_id: userId,
    title,
    why: why || null,
    target_day: day || null,
    money_target_cents: target,
    area: form.get("area") === "work" ? "work" : null,
  });
  if (error) return { error: error.code === LIMIT ? "Você chegou ao limite de 30 metas. Conclua ou exclua alguma." : GENERIC };
  refresh();
  return {};
}

export async function addSaved(goalId: string, form: FormData): Promise<Result> {
  if (!UUID.test(goalId)) return { error: GENERIC };
  const amount = parseBRL(text(form, "amount"));
  if (amount === null || amount <= 0) return { error: "Escreva o valor em reais, como 250,00." };
  const { supabase } = await session();
  const current = await supabase.from("life_goals").select("money_saved_cents, money_target_cents").eq("id", goalId).maybeSingle();
  if (current.error || !current.data || current.data.money_target_cents === null) return { error: GENERIC };
  const next = Math.min(Number(current.data.money_saved_cents) + amount, 100_000_000_000);
  const { error } = await supabase.from("life_goals").update({ money_saved_cents: next }).eq("id", goalId);
  if (error) return { error: GENERIC };
  refresh();
  return {};
}

export async function setGoalDone(goalId: string, done: boolean): Promise<Result> {
  if (!UUID.test(goalId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.from("life_goals").update({ done_at: done ? new Date().toISOString() : null }).eq("id", goalId);
  if (error) return { error: GENERIC };
  refresh();
  return {};
}

export async function linkItem(goalId: string, form: FormData): Promise<Result> {
  const itemId = text(form, "item");
  if (!UUID.test(goalId) || !UUID.test(itemId)) return { error: "Escolha uma tarefa ou hábito." };
  const { supabase } = await session();
  const { error } = await supabase.from("life_goal_items").insert({ goal_id: goalId, item_id: itemId });
  if (error) {
    if (error.code === "23505") return {};
    return { error: error.code === LIMIT ? "Uma meta liga até 30 itens." : GENERIC };
  }
  refresh();
  return {};
}

export async function unlinkItem(goalId: string, itemId: string): Promise<Result> {
  if (!UUID.test(goalId) || !UUID.test(itemId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.from("life_goal_items").delete().eq("goal_id", goalId).eq("item_id", itemId);
  if (error) return { error: GENERIC };
  refresh();
  return {};
}

export async function deleteGoal(goalId: string): Promise<Result> {
  if (!UUID.test(goalId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.from("life_goals").delete().eq("id", goalId);
  if (error) return { error: GENERIC };
  refresh();
  return {};
}
