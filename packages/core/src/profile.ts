/** Dias ativos e registro de falhas. */
import { z } from "zod";

/** O que o aparelho pode mandar para o registro de falhas. */
export const errorReportSchema = z.object({
  source: z.enum(["screen", "crash", "sync"]),
  screen: z.string().max(500),
  message: z.string().min(1).max(2000),
  detail: z.string().max(8000).optional(),
});

/** Como chamar a pessoa na saudação. */
export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? "";

const shift = (day: string, by: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);

export interface ActiveSummary {
  total: number;
  /** Dias seguidos até hoje; enquanto hoje não tem nada, vale a sequência até ontem. */
  streak: number;
  /** Nos últimos 30 dias, contando hoje. */
  last30: number;
}

export function activeSummary(days: Iterable<string>, today: string): ActiveSummary {
  const all = new Set([...days].filter((day) => day <= today));
  let cursor = all.has(today) ? today : shift(today, -1);
  let streak = 0;
  while (all.has(cursor)) {
    streak += 1;
    cursor = shift(cursor, -1);
  }
  const monthAgo = shift(today, -29);
  return { total: all.size, streak, last30: [...all].filter((day) => day >= monthAgo).length };
}

/** As últimas semanas completas, de segunda a domingo, terminando na semana de hoje. */
export function recentWeeks(today: string, weeks: number): string[] {
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const first = shift(today, -weekday - (weeks - 1) * 7);
  return Array.from({ length: weeks * 7 }, (_, i) => shift(first, i));
}

/**
 * Tira de uma mensagem de erro o que pode ser conteúdo de alguém: textos entre aspas ou
 * parênteses, e-mails, códigos e números.
 */
export function sanitizeError(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[e-mail]")
    // Chaves e tokens (JWT, sb_…, hashes): textos longos sem espaço, com letras e números misturados.
    .replace(/\b(?=[\w.-]*\d)(?=[\w.-]*[A-Za-z])[\w.-]{28,}\b/g, "[chave]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]")
    .replace(/AUR-[A-Z0-9]{6,}/gi, "[convite]")
    .replace(/(["“'‘`])(?:(?!\1)[^\n”’]){1,200}(\1|”|’)/g, "[texto]")
    .replace(/=\(([^)]*)\)/g, "=([texto])")
    .replace(/\d{4,}/g, "[número]")
    .slice(0, 1500);
}

/** A tela, sem códigos, ids nem o que vem depois de ? ou #. */
export function screenName(path: string): string {
  const clean = path.split(/[?#]/)[0]!;
  return (
    clean
      .replace(/\/convite\/[^/]+/, "/convite/[codigo]")
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]")
      .slice(0, 120) || "/"
  );
}
