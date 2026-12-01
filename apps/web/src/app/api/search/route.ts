import { matches, MIN_SEARCH, plain } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json } from "@/lib/server/api";

/** Quantos lançamentos recentes são lidos, e quantos voltam. */
const SCANNED = 3000;
const RETURNED = 30;

/** Procura nos lançamentos da própria pessoa, por descrição e categoria, sem ligar para acento. */
export async function GET(request: NextRequest) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  const query = request.nextUrl.searchParams.get("q")?.slice(0, 80) ?? "";
  if (plain(query).length < MIN_SEARCH) return json({ hits: [], total: 0 });

  const { data, error } = await supabase
    .from("transactions")
    .select("id, kind, amount_cents, occurred_on, category, description")
    .eq("owner_id", userId)
    .is("deleted_at", null)
    .order("occurred_on", { ascending: false })
    .order("id")
    .limit(SCANNED);
  if (error) return json({ error: "temporary" }, 503);

  const found = data.filter((row) => matches(`${row.description ?? ""} ${row.category ?? ""}`, query));
  return json({
    total: found.length,
    hits: found.slice(0, RETURNED).map((row) => ({
      id: row.id as string,
      kind: row.kind as string,
      amountCents: Number(row.amount_cents),
      day: row.occurred_on as string,
      category: (row.category as string | null) ?? null,
      description: (row.description as string | null) ?? null,
    })),
  });
}
