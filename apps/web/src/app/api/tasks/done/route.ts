import type { NextRequest } from "next/server";
import { apiSession, json } from "@/lib/server/api";

const PAGE = 30;

/**
 * Tarefas concluídas antes de um instante (D3): o que já saiu da lista do aparelho, que guarda só os
 * últimos 7 dias. Só leitura; a lixeira e as excluídas não entram. A RLS limita ao que a pessoa vê.
 */
export async function GET(request: NextRequest) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const before = request.nextUrl.searchParams.get("before") ?? "";
  if (Number.isNaN(Date.parse(before))) return json({ error: "invalid" }, 400);

  const { data, error } = await session.supabase
    .from("items")
    .select("id, title, done_at")
    .eq("kind", "task")
    .is("deleted_at", null)
    .not("done_at", "is", null)
    .lt("done_at", new Date(before).toISOString())
    .order("done_at", { ascending: false })
    .limit(PAGE + 1);
  if (error) return json({ error: "temporary" }, 503);
  return json({
    more: data.length > PAGE,
    tasks: data.slice(0, PAGE).map((row) => ({ id: row.id as string, title: row.title as string, doneAt: row.done_at as string })),
  });
}
