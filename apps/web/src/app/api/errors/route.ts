import { errorReportSchema, sanitizeError, screenName } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";

/** Só o tipo do aparelho e o navegador, sem a identificação completa. */
function device(agent: string) {
  const system = /iPhone|iPad|Android|Windows|Mac OS|Linux/.exec(agent)?.[0] ?? "outro";
  const browser = /Edg|SamsungBrowser|Firefox|Chrome|Safari/.exec(agent)?.[0] ?? "outro";
  return `${system}, ${browser === "Edg" ? "Edge" : browser}`;
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const parsed = errorReportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const { source, screen, message, detail } = parsed.data;
  // A limpeza é repetida aqui: não dá para confiar no que chega.
  const { error } = await session.supabase.rpc("log_error", {
    p_source: source,
    p_screen: screenName(screen),
    p_message: sanitizeError(message).slice(0, 300),
    p_detail: detail ? sanitizeError(detail) : null,
    p_release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    p_device: device(request.headers.get("user-agent") ?? ""),
  });
  return error ? json({ error: "temporary" }, 503) : json({ ok: true });
}
