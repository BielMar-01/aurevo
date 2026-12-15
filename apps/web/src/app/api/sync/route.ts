import { operationSchema, rejectionReport, syncRequestSchema, type SyncResult } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";
import { applyOperation } from "@/lib/server/apply-operation";

/** Recebe a fila do aparelho, em ordem. Reenviar o mesmo lote não duplica nada. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);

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

  // RN-201: recusas viram uma linha no registro de falhas (só tipos e contagens) e um log que a
  // Vercel pode alertar. Uma migração atrasada aparece aqui como várias recusas do mesmo tipo.
  const report = rejectionReport(parsed.data.operations, results);
  if (report) {
    console.error(
      JSON.stringify({ event: "sync_rejected", serious: report.serious, message: report.message, detail: report.detail }),
    );
    // Se o registro falhar, a sincronização não pode falhar junto.
    await supabase
      .rpc("log_error", {
        p_source: "sync",
        p_screen: "/api/sync",
        p_message: report.serious ? `Várias recusas: ${report.message}` : report.message,
        p_detail: report.detail,
        p_release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
        p_device: null,
      })
      .then(undefined, () => undefined);
  }

  return json({ results });
}
