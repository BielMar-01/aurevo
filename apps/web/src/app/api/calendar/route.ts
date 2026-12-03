import { buildIcs, todayInSaoPaulo, type IcsEvent } from "@aurevo/core";
import { apiSession, json } from "@/lib/server/api";

const MAX_ITEMS = 2000;
const FREQ = { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" } as const;

interface Row {
  id: string;
  kind: string;
  title: string;
  due_at: string;
  data: Record<string, unknown>;
}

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
 * O que a pessoa tem em aberto, com data, no formato dos calendários externos: tarefas e contas a
 * pagar. Sem valores em reais: o arquivo viaja por e-mail e aplicativos de terceiros.
 */
export async function GET() {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase } = session;

  // A RLS entrega o que é da pessoa e o que foi compartilhado com ela.
  const { data, error } = await supabase
    .from("items")
    .select("id, kind, title, due_at, data")
    .in("kind", ["task", "bill"])
    .is("done_at", null)
    .is("deleted_at", null)
    .not("due_at", "is", null)
    .order("due_at", { ascending: true })
    .limit(MAX_ITEMS);
  if (error) return json({ error: "temporary" }, 503);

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
      "Content-Disposition": `attachment; filename="aurevo-agenda-${todayInSaoPaulo()}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
