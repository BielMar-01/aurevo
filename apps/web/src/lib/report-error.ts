import { sanitizeError, screenName } from "@aurevo/core";

type Source = "screen" | "crash" | "sync";

const sent = new Set<string>();
const MAX_PER_VISIT = 5;

/** Anota uma falha. Nunca atrapalha o app: sem rede ou sem sessão, é descartada. */
export function reportError(source: Source, message: string, detail?: string) {
  const clean = sanitizeError(message || "erro sem mensagem").slice(0, 300);
  const screen = screenName(window.location.pathname);
  const key = `${source}|${screen}|${clean}`;
  if (sent.size >= MAX_PER_VISIT || sent.has(key) || !navigator.onLine) return;
  sent.add(key);
  void fetch("/api/errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source,
      screen,
      message: clean,
      ...(detail ? { detail: sanitizeError(detail) } : {}),
    }),
    keepalive: true,
  }).catch(() => {});
}
