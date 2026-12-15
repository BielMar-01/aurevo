import { todayInSaoPaulo } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Mesmo sem mudança nenhuma, refaz tudo de vez em quando: se uma mudança escapasse da contagem, não passa disso. */
const REFRESH_MS = 5 * 60_000;

/**
 * A versão dos dados da pessoa (RN-181): sobe a cada mudança no que ela enxerga. null se não deu para ler;
 * quem chama então refaz tudo, como sempre fez.
 */
export async function dataVersion(supabase: SupabaseClient): Promise<number | null> {
  const { data, error } = await supabase.rpc("my_data_version");
  return error || data === null || data === undefined ? null : Number(data);
}

/** A etiqueta da resposta: versão, dia (o "hoje" muda sozinho à meia-noite) e a janela de renovação. */
export function etagFor(kind: string, userId: string, version: number): string {
  const window = Math.floor(Date.now() / REFRESH_MS);
  return `"${kind}-${userId.slice(0, 8)}-${version}-${todayInSaoPaulo()}-${window}"`;
}

/** 304 quando o aparelho já tem exatamente esta versão. */
export function notModified(request: Request, etag: string): Response | null {
  if (request.headers.get("if-none-match") !== etag) return null;
  return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": "private, no-cache" } });
}

/** `body` pode já vir como texto JSON (quem mede o tamanho serializa uma vez só). */
export function jsonWithEtag(body: unknown, etag: string | null, timing?: string) {
  const headers: Record<string, string> = {
    "Cache-Control": etag ? "private, no-cache" : "no-store",
    ...(etag ? { ETag: etag } : {}),
    ...(timing ? { "Server-Timing": timing } : {}),
  };
  if (typeof body === "string") return new Response(body, { headers: { ...headers, "Content-Type": "application/json" } });
  return Response.json(body, { headers });
}

// ---------- Memória do servidor: o mesmo cálculo não se repete enquanto nada mudou ----------

const memory = new Map<string, unknown>();
const MAX_ENTRIES = 200;

/** Devolve o que já foi calculado para esta versão, ou calcula e guarda. Só vale na mesma instância do servidor. */
export async function remembered<T>(key: string | null, compute: () => Promise<T>): Promise<T> {
  if (key === null) return compute();
  if (memory.has(key)) {
    // Mais recente vai para o fim: sai primeiro quem ficou mais tempo sem uso.
    const value = memory.get(key) as T;
    memory.delete(key);
    memory.set(key, value);
    return value;
  }
  const value = await compute();
  memory.set(key, value);
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value as string);
  return value;
}

/** A chave da memória: pessoa, tipo, versão, dia e janela de renovação. */
export const memoryKey = (kind: string, userId: string, version: number | null): string | null =>
  version === null ? null : `${kind}|${userId}|${version}|${todayInSaoPaulo()}|${Math.floor(Date.now() / REFRESH_MS)}`;
