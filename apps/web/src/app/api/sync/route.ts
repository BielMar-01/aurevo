import { operationSchema, syncRequestSchema, type SyncResult } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json } from "@/lib/server/api";
import { applyOperation } from "@/lib/server/apply-operation";

/** Recebe a fila do aparelho, em ordem. Reenviar o mesmo lote não duplica nada. */
export async function POST(request: NextRequest) {
  // Só a própria aplicação envia: outro site não manda esta origem.
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) {
    return json({ error: "forbidden" }, 403);
  }

  const parsed = syncRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request" }, 400);

  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;
  if (parsed.data.userId !== userId) return json({ error: "wrong_user" }, 409);

  const space = await supabase
    .from("spaces")
    .select("id")
    .eq("kind", "personal")
    .eq("owner_id", userId)
    .single();
  if (space.error) return json({ error: "temporary" }, 503);

  const results: SyncResult[] = [];
  for (const raw of parsed.data.operations) {
    const op = operationSchema.safeParse(raw);
    const outcome = op.success
      ? await applyOperation(supabase, userId, space.data.id, op.data)
      : "rejected";
    // Para na primeira falha passageira, para não aplicar fora de ordem.
    if (outcome === "retry") break;
    results.push({ id: raw.id, status: outcome });
  }

  return json({ results });
}
