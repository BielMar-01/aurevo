"use server";

import { MAX_PROGRAM_WEEKS, MAX_PROGRESS_PCT, parseSlots } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string };
const GENERIC = "Não consegui salvar. Tente de novo.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/treinos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function createProgram(form: FormData): Promise<Result> {
  const name = text(form, "name");
  const weeks = Number(text(form, "weeks"));
  const progress = Number(text(form, "progress") || "0");
  const start = text(form, "start");
  if (!name || name.length > 60) return { error: "Dê um nome ao programa, com até 60 letras." };
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > MAX_PROGRAM_WEEKS) return { error: `O programa dura de 1 a ${MAX_PROGRAM_WEEKS} semanas.` };
  if (!Number.isInteger(progress) || progress < 0 || progress > MAX_PROGRESS_PCT) return { error: `O aumento por semana vai de 0 a ${MAX_PROGRESS_PCT}%.` };
  if (!DAY.test(start) || Number.isNaN(Date.parse(`${start}T12:00:00Z`))) return { error: "Confira a data de início." };
  const slots = parseSlots(Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, text(form, `day${d}`)])));
  if (Object.keys(slots).length === 0) return { error: "Escolha a ficha de pelo menos um dia da semana." };
  if (Object.values(slots).some((id) => !id || !UUID.test(id))) return { error: "Escolha as fichas na lista." };
  const { supabase, userId } = await session();
  // Só aceita fichas que a pessoa enxerga (a RLS decide).
  const ids = [...new Set(Object.values(slots) as string[])];
  const found = await supabase.from("workout_plans").select("id").in("id", ids);
  if (found.error) return { error: GENERIC };
  if ((found.data ?? []).length !== ids.length) return { error: "Uma das fichas não existe mais. Atualize a página." };
  const { error } = await supabase.from("workout_programs").insert({
    owner_id: userId,
    name,
    weeks,
    start_day: start,
    slots,
    progress_pct: progress,
  });
  if (error) return { error: error.code === "23514" ? "Você chegou ao limite de 10 programas. Exclua algum." : GENERIC };
  revalidatePath("/treinos/programa");
  return {};
}

export async function deleteProgram(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.from("workout_programs").delete().eq("id", id);
  if (error) return { error: GENERIC };
  revalidatePath("/treinos/programa");
  return {};
}
