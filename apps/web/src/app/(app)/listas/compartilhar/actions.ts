"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hashShareToken, newShareToken } from "@/lib/share-token";
import { createClient } from "@/lib/supabase/server";

export type LinkResult = { error?: string; path?: string };
const GENERIC = "Não consegui salvar. Tente de novo.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAYS = [1, 7, 30];

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/listas");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

export async function createListLink(form: FormData): Promise<LinkResult> {
  const [space = "", list = ""] = String(form.get("list") ?? "").split("|");
  const days = Number(form.get("days"));
  const canEdit = form.get("edit") === "on";
  if (!UUID.test(space) || !(["market", "house", "wishes"].includes(list) || UUID.test(list))) return { error: "Escolha a lista." };
  if (!DAYS.includes(days)) return { error: "Escolha por quanto tempo o link vale." };
  const { supabase, userId } = await session();
  const token = newShareToken();
  const { error } = await supabase.from("list_links").insert({
    owner_id: userId,
    space_id: space,
    list,
    token_hash: hashShareToken(token),
    can_edit: canEdit,
    expires_at: new Date(Date.now() + days * 86_400_000).toISOString(),
  });
  if (error) {
    if (error.message.includes("too_many_links")) return { error: "Você já tem 10 links ativos. Desligue algum." };
    return { error: GENERIC };
  }
  revalidatePath("/listas/compartilhar");
  return { path: `/l/${token}` };
}

export async function revokeListLink(id: string): Promise<{ error?: string }> {
  if (!UUID.test(id)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.from("list_links").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: GENERIC };
  revalidatePath("/listas/compartilhar");
  return {};
}
