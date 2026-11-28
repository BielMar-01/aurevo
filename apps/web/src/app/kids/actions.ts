"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { KIDS_COOKIE, KIDS_PATH } from "@/lib/kids-cookie";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const GENERIC = "Não deu certo. Chame um adulto.";

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, claims: data.claims };
}

/** A criança só marca as próprias missões: a do perfil em que o aparelho está travado. */
export async function toggleMission(missionId: string, done: boolean): Promise<ActionResult> {
  const child = (await cookies()).get(KIDS_COOKIE)?.value;
  if (!child) return { error: GENERIC };
  const { supabase } = await session();
  const mission = await supabase
    .from("items")
    .select("data")
    .eq("id", missionId)
    .eq("kind", "kid_mission")
    .maybeSingle();
  if (mission.error || mission.data?.data.member_id !== child) return { error: GENERIC };
  const { error } = await supabase.rpc("submit_mission", { p_mission: missionId, p_done: done });
  revalidatePath(KIDS_PATH);
  return error ? { error: GENERIC } : {};
}

export async function exitWithPin(pin: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { data, error } = await supabase.rpc("check_kids_pin", { p_pin: pin });
  if (error) return { error: GENERIC };
  if (data === "locked") {
    return { error: "Muitas tentativas. Espere 15 minutos ou saia com a senha da conta." };
  }
  if (data !== "ok") return { error: "PIN incorreto." };
  (await cookies()).delete(KIDS_COOKIE);
  return {};
}

/** Para quem esqueceu o PIN: a senha da conta prova que é o responsável. */
export async function exitWithPassword(password: string): Promise<ActionResult> {
  const { supabase, claims } = await session();
  if (!claims.email || !password) return { error: "Digite a senha da conta." };
  const check = await supabase.auth.signInWithPassword({ email: claims.email, password });
  if (check.error || check.data.user.id !== claims.sub) return { error: "Senha incorreta." };
  (await cookies()).delete(KIDS_COOKIE);
  return {};
}
