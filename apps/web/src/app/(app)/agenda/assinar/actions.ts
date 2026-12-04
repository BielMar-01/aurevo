"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hashShareToken, newShareToken } from "@/lib/share-token";
import { createClient } from "@/lib/supabase/server";

const GENERIC = "Não consegui salvar. Tente de novo.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/agenda");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

export async function createFeed(): Promise<{ error?: string; path?: string }> {
  const { supabase, userId } = await session();
  const token = newShareToken();
  const { error } = await supabase.from("calendar_feeds").insert({ owner_id: userId, token_hash: hashShareToken(token) });
  if (error) {
    return { error: error.message.includes("too_many_links") ? "Você já tem 3 assinaturas ativas. Desligue alguma." : GENERIC };
  }
  revalidatePath("/agenda/assinar");
  return { path: `/api/calendario/${token}.ics` };
}

export async function revokeFeed(id: string): Promise<{ error?: string }> {
  if (!UUID.test(id)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.from("calendar_feeds").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: GENERIC };
  revalidatePath("/agenda/assinar");
  return {};
}
