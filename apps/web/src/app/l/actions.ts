"use server";

import { TOKEN_PATTERN, hashShareToken } from "@/lib/share-token";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Marca ou desmarca um item pelo link. Sem conta: o banco confere o link, a lista e a permissão. */
export async function toggleSharedItem(token: string, itemId: string, done: boolean): Promise<{ ok: boolean }> {
  if (!TOKEN_PATTERN.test(token) || !UUID.test(itemId)) return { ok: false };
  const supabase = await createClient();
  if (!supabase) return { ok: false };
  const { data, error } = await supabase.rpc("shared_list_toggle", {
    p_hash: hashShareToken(token),
    p_item: itemId,
    p_done: done,
  });
  return { ok: !error && data === true };
}
