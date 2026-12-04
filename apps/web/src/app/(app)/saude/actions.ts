"use server";

import { isHealthKind, isHealthValue, parseSleep, todayInSaoPaulo } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const GENERIC = "Não consegui salvar. Tente de novo.";
const DUPLICATE = "23505";

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/saude");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

/** Grava (ou troca) o valor do dia. O sono chega como texto ("7,5"); os outros, como número. */
export async function saveHealth(kind: string, day: string, raw: string | number): Promise<Result> {
  if (!isHealthKind(kind) || !DAY.test(day) || Number.isNaN(Date.parse(`${day}T12:00:00Z`))) {
    return { error: "Confira o valor e tente de novo." };
  }
  if (day > todayInSaoPaulo()) return { error: "A data não pode estar no futuro." };
  const value = kind === "sleep" && typeof raw === "string" ? parseSleep(raw) : Number(raw);
  if (value === null || !isHealthValue(kind, value)) {
    return { error: kind === "sleep" ? "Escreva as horas com no máximo uma casa, como 7,5." : "Confira o valor e tente de novo." };
  }
  const { supabase, userId } = await session();
  const updated = await supabase
    .from("health_logs")
    .update({ value })
    .eq("owner_id", userId)
    .eq("kind", kind)
    .eq("day", day)
    .select("day");
  if (updated.error) return { error: GENERIC };
  if (!updated.data?.length) {
    const { error } = await supabase.from("health_logs").insert({ owner_id: userId, kind, day, value });
    if (error && error.code !== DUPLICATE) return { error: GENERIC };
  }
  revalidatePath("/saude");
  return {};
}

export async function deleteHealth(kind: string, day: string): Promise<Result> {
  if (!isHealthKind(kind) || !DAY.test(day)) return { error: "Confira o valor e tente de novo." };
  const { supabase, userId } = await session();
  const { error } = await supabase.from("health_logs").delete().eq("owner_id", userId).eq("kind", kind).eq("day", day);
  if (error) return { error: GENERIC };
  revalidatePath("/saude");
  return {};
}
