"use server";

import { hiddenFor, WELCOME_CHOICES } from "@aurevo/core";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string };

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

const FAILED: Result = { error: "Não consegui salvar. Tente de novo." };

/**
 * Termina a recepção. Com `chosen`, esconde de Hoje o que a pessoa não escolheu acompanhar; sem,
 * só marca como feita e não muda nada.
 */
export async function finishWelcome(chosen?: string[]): Promise<Result & { hidden?: string[] }> {
  const valid = new Set<string>(WELCOME_CHOICES.map((choice) => choice.key));
  if (chosen && !chosen.every((key) => valid.has(key))) return FAILED;
  const { supabase, userId } = await session();
  const hidden = chosen ? hiddenFor(chosen) : undefined;
  const { data, error } = await supabase
    .from("profiles")
    .update({ welcomed_at: new Date().toISOString(), ...(hidden ? { hidden_today: hidden } : {}) })
    .eq("id", userId)
    .select("id");
  if (error || data.length === 0) return FAILED;
  return { hidden };
}

export async function hideFirstSteps(): Promise<Result> {
  const { supabase, userId } = await session();
  const { data, error } = await supabase
    .from("profiles")
    .update({ checklist_hidden: true })
    .eq("id", userId)
    .select("id");
  return error || data.length === 0 ? FAILED : {};
}
