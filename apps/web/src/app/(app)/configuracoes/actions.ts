"use server";

import { TODAY_CARDS, type TodayCard } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Separar tarefas e hábitos por manhã, tarde e noite. Vale em todos os aparelhos. */
export async function saveDayPeriods(form: FormData): Promise<{ error?: string }> {
  const on = form.get("dayPeriods") === "on";
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const { error } = await supabase.from("profiles").update({ day_periods: on }).eq("id", data.claims.sub);
  revalidatePath("/configuracoes/periodos");
  return error ? { error: "Não consegui salvar. Tente de novo." } : {};
}

/** Liga ou desliga o mini devocional. Vale em todos os aparelhos. */
export async function saveDevotional(form: FormData): Promise<{ error?: string }> {
  const on = form.get("devotional") === "on";
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const { error } = await supabase.from("profiles").update({ devotional: on }).eq("id", data.claims.sub);
  revalidatePath("/configuracoes/devocional");
  return error ? { error: "Não consegui salvar. Tente de novo." } : {};
}

/** O formulário manda o que fica à vista; o banco guarda o que fica escondido. */
export async function saveTodayCards(form: FormData): Promise<{ error?: string }> {
  const shown = new Set(form.getAll("card").map(String));
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const { error } = await supabase
    .from("profiles")
    .update({ hidden_today: (Object.keys(TODAY_CARDS) as TodayCard[]).filter((key) => !shown.has(key)) })
    .eq("id", data.claims.sub);
  revalidatePath("/configuracoes/hoje");
  return error ? { error: "Não consegui salvar. Tente de novo." } : {};
}
