"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

export async function saveName(form: FormData): Promise<ActionResult> {
  const name = String(form.get("name") ?? "").trim();
  if (!name || name.length > 80) return { error: "Escreva um nome com até 80 letras." };
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  // O nome também muda nos espaços de que a pessoa participa.
  const { error } = await supabase.rpc("update_my_name", { p_name: name });
  revalidatePath("/perfil");
  return error ? { error: "Não consegui salvar. Tente de novo." } : {};
}
