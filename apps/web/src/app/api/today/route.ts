import { startOfDay, todayInSaoPaulo, type TodayData } from "@aurevo/core";
import { apiSession, json } from "@/lib/server/api";

/** Janela de histórico lida para calcular a sequência dos hábitos. */
const HISTORY_DAYS = 400;

export async function GET() {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  const start = new Date();
  start.setUTCDate(start.getUTCDate() - HISTORY_DAYS);

  // Só o espaço Pessoal enquanto não há espaços compartilhados na tela.
  const [tasks, habits, listItems] = await Promise.all([
    supabase
      .from("items")
      .select("id, title, due_at, done_at, created_at, data, previous_task_id, spaces!inner(kind)")
      .eq("kind", "task")
      .eq("owner_id", userId)
      .eq("spaces.kind", "personal")
      .is("deleted_at", null)
      .or(`done_at.is.null,done_at.gte.${startOfDay(todayInSaoPaulo())}`)
      .order("created_at")
      .limit(500),
    supabase
      .from("items")
      .select("id, title, created_at, habit_checks(day), spaces!inner(kind)")
      .eq("kind", "habit")
      .eq("owner_id", userId)
      .eq("spaces.kind", "personal")
      .is("deleted_at", null)
      .gte("habit_checks.day", todayInSaoPaulo(start))
      .order("created_at")
      .limit(100),
    // Marcados continuam na lista até a pessoa limpar.
    supabase
      .from("items")
      .select("id, title, done_at, created_at, data, spaces!inner(kind)")
      .eq("kind", "list_item")
      .eq("owner_id", userId)
      .eq("spaces.kind", "personal")
      .is("deleted_at", null)
      .order("created_at")
      .limit(500),
  ]);
  if (tasks.error || habits.error || listItems.error) return json({ error: "temporary" }, 503);

  const data: TodayData = {
    tasks: tasks.data.map((row) => ({
      id: row.id,
      title: row.title,
      dueAt: row.due_at,
      doneAt: row.done_at,
      createdAt: row.created_at,
      repeat: row.data.repeat ?? null,
      repeatDay: row.data.repeat_day ?? null,
      previousId: row.previous_task_id,
    })),
    listItems: listItems.data.map((row) => ({
      id: row.id,
      list: row.data.list,
      title: row.title,
      priceCents: row.data.price_cents ?? null,
      doneAt: row.done_at,
      createdAt: row.created_at,
    })),
    habits: habits.data.map((row) => ({
      id: row.id,
      title: row.title,
      createdAt: row.created_at,
      days: (row.habit_checks as { day: string }[]).map((check) => check.day),
    })),
  };

  return json({ userId, data });
}
