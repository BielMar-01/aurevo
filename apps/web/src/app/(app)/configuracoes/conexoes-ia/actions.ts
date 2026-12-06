"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hashToken } from "@/lib/server/ai-api";
import { createClient } from "@/lib/supabase/server";

type Created = { token?: string; error?: string };

const EXPIRY_DAYS = [30, 90, 365, 0];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

/** Cria um token pessoal. O texto dele aparece uma única vez: o banco guarda só o hash. */
export async function createApiToken(form: FormData): Promise<Created> {
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 60) return { error: "Dê um nome à conexão, com até 60 letras." };
  const picked = new Set(form.getAll("scope").map(String));
  const scopes = [picked.has("write") ? "write" : picked.has("read") ? "read" : null, picked.has("money") ? "money" : null].filter(Boolean);
  if (scopes.length === 0) return { error: "Escolha pelo menos o que ela pode fazer." };
  const days = Number(form.get("days"));
  if (!EXPIRY_DAYS.includes(days)) return { error: "Escolha por quanto tempo vale." };

  const { supabase, userId } = await session();
  const token = `aur_${randomBytes(32).toString("base64url")}`;
  const { error } = await supabase.from("api_tokens").insert({
    user_id: userId,
    name,
    token_hash: hashToken(token),
    scopes,
    expires_at: days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
  });
  if (error) return { error: error.code === "23514" ? "Você já tem 10 conexões ativas. Revogue alguma antes." : "Não consegui criar. Tente de novo." };
  revalidatePath("/configuracoes/conexoes-ia");
  return { token };
}

export async function revokeApiToken(id: string): Promise<{ error?: string }> {
  if (!UUID.test(id)) return { error: "Não consegui revogar." };
  const { supabase } = await session();
  const { data, error } = await supabase
    .from("api_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("revoked_at", null)
    .select("id");
  if (error || !data?.length) return { error: "Não consegui revogar." };
  revalidatePath("/configuracoes/conexoes-ia");
  return {};
}
