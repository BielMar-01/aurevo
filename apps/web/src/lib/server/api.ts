import { cookies } from "next/headers";
import { KIDS_COOKIE, KIDS_DEVICE_COOKIE } from "@/lib/kids-cookie";
import { createClient } from "@/lib/supabase/server";

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Só a própria aplicação envia dados: outro site não manda esta origem. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return Boolean(origin && URL.canParse(origin) && new URL(origin).host === request.headers.get("host"));
}

/** Cliente com a sessão de quem chamou (RLS ativa), ou a resposta de erro pronta. */
export async function apiSession() {
  const supabase = await createClient();
  if (!supabase) return { response: json({ error: "unavailable" }, 503) };
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { response: json({ error: "unauthenticated" }, 401) };
  // No modo criança a API do responsável fica fechada, inclusive a exportação.
  const jar = await cookies();
  if (jar.has(KIDS_COOKIE) || jar.has(KIDS_DEVICE_COOKIE)) {
    return { response: json({ error: "kids_mode" }, 403) };
  }
  return { supabase, userId: data.claims.sub };
}
