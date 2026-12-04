"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Traz de volta o que foi excluído há menos de 30 dias. A mesma regra de quem pode excluir vale para voltar. */
export async function restoreFromTrash(itemId: string): Promise<{ error?: string }> {
  if (!UUID.test(itemId)) return { error: "Não consegui restaurar." };
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data: rows, error } = await supabase
    .from("items")
    .update({ deleted_at: null })
    .eq("id", itemId)
    .in("kind", ["task", "habit", "list_item"])
    .gte("deleted_at", since)
    .select("id");
  if (error || !rows?.length) return { error: "Não consegui restaurar. Talvez já tenha passado de 30 dias." };
  revalidatePath("/configuracoes/lixeira");
  return {};
}
