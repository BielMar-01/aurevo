"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { KIDS_COOKIE, KIDS_DEVICE_COOKIE } from "@/lib/kids-cookie";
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

/** Desliga o aparelho da criança. Não há conta nele, então nada mais fica aberto. */
export async function disconnectDevice(): Promise<ActionResult> {
  const jar = await cookies();
  const token = jar.get(KIDS_DEVICE_COOKIE)?.value;
  if (!token) return {};
  const supabase = await createClient();
  if (!supabase) return { error: GENERIC };
  const { error } = await supabase.rpc("kids_device_disconnect", { p_token: token });
  if (error) return { error: GENERIC };
  jar.delete(KIDS_DEVICE_COOKIE);
  return {};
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
