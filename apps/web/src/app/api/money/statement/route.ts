import { statementLookupSchema, type ExistingEntry } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";

/** Quantos lançamentos do período se devolvem para achar os já lançados à mão. */
const MAX_EXISTING = 5000;

/**
 * Antes de importar: o que a conta já tem no período dos lançamentos do arquivo, e quais das
 * linhas já foram importadas. Só dados da própria pessoa.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const parsed = statementLookupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request" }, 400);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;
  const { account, from, to, ops } = parsed.data;

  const [inRange, imported] = await Promise.all([
    supabase
      .from("transactions")
      .select("occurred_on, amount_cents, description")
      .eq("owner_id", userId)
      .eq("account_id", account)
      .is("deleted_at", null)
      .gte("occurred_on", from)
      .lte("occurred_on", to)
      .limit(MAX_EXISTING),
    ops.length > 0
      ? supabase.from("transactions").select("client_op_id").eq("owner_id", userId).in("client_op_id", ops)
      : Promise.resolve({ data: [] as { client_op_id: string }[], error: null }),
  ]);
  if (inRange.error || imported.error) return json({ error: "temporary" }, 503);

  const existing: ExistingEntry[] = inRange.data.map((row) => ({
    day: row.occurred_on as string,
    amountCents: Number(row.amount_cents),
    description: (row.description as string | null) ?? null,
  }));
  return json({ existing, imported: imported.data.map((row) => row.client_op_id as string) });
}
