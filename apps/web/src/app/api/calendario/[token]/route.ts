import { buildIcs, type IcsEvent } from "@aurevo/core";
import { TOKEN_PATTERN, hashShareToken } from "@/lib/share-token";
import { createClient } from "@/lib/supabase/server";

const FREQ = { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" } as const;

interface Row {
  id: string;
  kind: string;
  title: string;
  due_at: string;
  data: Record<string, unknown>;
}

const notFound = () => new Response("Link inválido ou desligado.", { status: 404, headers: { "Cache-Control": "no-store" } });

function repeatOf(row: Row): IcsEvent["repeat"] {
  const freq = FREQ[row.data.repeat as keyof typeof FREQ];
  if (!freq) return undefined;
  return {
    freq,
    every: typeof row.data.every === "number" ? row.data.every : null,
    weekdays: Array.isArray(row.data.weekdays) ? (row.data.weekdays as number[]) : null,
    until: typeof row.data.until === "string" ? row.data.until : null,
  };
}

/**
 * Assinatura do calendário (RN-165): o aplicativo de calendário busca este endereço sozinho. O
 * endereço é a senha; só sai o que é da pessoa que criou a assinatura, sem valores em reais.
 * Fica fora do proxy de sessão de propósito: quem assina não tem cookie.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const clean = token.replace(/\.ics$/, "");
  if (!TOKEN_PATTERN.test(clean)) return notFound();
  const supabase = await createClient();
  if (!supabase) return notFound();
  const { data, error } = await supabase.rpc("calendar_feed_events", { p_hash: hashShareToken(clean) });
  if (error) return new Response("Tente de novo em instantes.", { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!data) return notFound();

  const events: IcsEvent[] = (data as Row[])
    .filter((row) => row.kind === "task" || (!row.data.income && !row.data.paused))
    .map((row) => ({
      id: row.id,
      title: row.kind === "bill" ? `Conta: ${row.title}` : row.title,
      dueAt: row.due_at,
      timed: row.kind === "task" && typeof row.data.time === "string",
      repeat: repeatOf(row),
    }));
  return new Response(buildIcs(events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
