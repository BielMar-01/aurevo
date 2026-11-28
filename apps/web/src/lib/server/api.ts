import { cookies } from "next/headers";
import { KIDS_COOKIE } from "@/lib/kids-cookie";
import { createClient } from "@/lib/supabase/server";

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Cliente com a sessão de quem chamou (RLS ativa), ou a resposta de erro pronta. */
export async function apiSession() {
  const supabase = await createClient();
  if (!supabase) return { response: json({ error: "unavailable" }, 503) };
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { response: json({ error: "unauthenticated" }, 401) };
  // No modo criança a API do responsável fica fechada, inclusive a exportação.
  if ((await cookies()).has(KIDS_COOKIE)) return { response: json({ error: "kids_mode" }, 403) };
  return { supabase, userId: data.claims.sub };
}
