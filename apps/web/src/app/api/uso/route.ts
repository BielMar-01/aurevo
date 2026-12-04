import { featureOfPath } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";

/** Conta uma abertura de tela. Só o nome da função vai para o banco, sem a pessoa e sem o conteúdo. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const body = (await request.json().catch(() => null)) as { path?: unknown } | null;
  const feature = typeof body?.path === "string" ? featureOfPath(body.path) : null;
  if (!feature) return json({ error: "invalid" }, 400);
  await session.supabase.rpc("track_feature", { p_feature: feature });
  return json({ ok: true });
}
