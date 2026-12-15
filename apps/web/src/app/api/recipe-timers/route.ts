import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";

/**
 * Registra no banco a hora em que um cronômetro de receita acaba, para o aviso chegar com o app
 * fechado (RN-212). Só título e hora: o título é o que a pessoa vê no aviso. O resto é do banco.
 */
const text = (value: unknown, max: number) =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max ? value.trim() : null;

async function body(request: NextRequest): Promise<Record<string, unknown> | null> {
  const data: unknown = await request.json().catch(() => null);
  return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const data = await body(request);
  const id = text(data?.id, 120);
  const title = text(data?.title, 120);
  const endsAt = data?.endsAt;
  // Milissegundos desde 1970, inteiro e positivo.
  if (!id || !title || typeof endsAt !== "number" || !Number.isSafeInteger(endsAt) || endsAt <= 0) {
    return json({ error: "invalid" }, 400);
  }
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { error } = await session.supabase.rpc("register_recipe_timer", {
    p_id: id,
    p_title: title,
    p_ends_at: new Date(endsAt).toISOString(),
  });
  if (!error) return json({ ok: true });
  // Cronômetro que já acabou ou longe demais: o aparelho segue sozinho, sem aviso por push.
  return error.message.includes("invalid_timer") ? json({ error: "invalid" }, 400) : json({ error: "temporary" }, 503);
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const id = text((await body(request))?.id, 120);
  if (!id) return json({ error: "invalid" }, 400);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { error } = await session.supabase.rpc("cancel_recipe_timer", { p_id: id });
  return error ? json({ error: "temporary" }, 503) : json({ ok: true });
}
