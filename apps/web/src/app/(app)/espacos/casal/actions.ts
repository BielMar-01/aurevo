"use server";

import { addDaysTo, cleanAnswer, todayInSaoPaulo } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string };

/**
 * Escreve, troca ou apaga a resposta de um dia pela página de histórico (RN-213), com internet. O
 * banco confere o Casal, os 7 dias e o tamanho; aqui só se garante que há sessão e o formato.
 */
export async function saveCoupleAnswer(form: FormData): Promise<Result> {
  const space = String(form.get("space") ?? "");
  const day = String(form.get("day") ?? "");
  const today = todayInSaoPaulo();
  if (!/^[0-9a-f-]{36}$/i.test(space) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today || day < addDaysTo(today, -7)) {
    return { error: "Só dá para responder de hoje até 7 dias atrás." };
  }
  const supabase = await createClient();
  if (!supabase) redirect("/espacos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const { error } = await supabase.rpc("set_couple_answer", {
    p_space: space,
    p_day: day,
    p_answer: cleanAnswer(String(form.get("answer") ?? "")),
  });
  revalidatePath("/espacos/casal");
  return error ? { error: "Não consegui salvar a resposta. Tente de novo." } : {};
}
