import { startOfDay, todayInSaoPaulo, type Sharing, type TodayData } from "@aurevo/core";
import { apiSession, json } from "@/lib/server/api";
import { loadCouple } from "@/lib/server/couple";

/** Janela de histórico lida para calcular a sequência dos hábitos. */
const HISTORY_DAYS = 400;

export async function GET() {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  const start = new Date();
  start.setUTCDate(start.getUTCDate() - HISTORY_DAYS);

  const [personal, couple] = await Promise.all([
    supabase.from("spaces").select("id").eq("kind", "personal").eq("owner_id", userId).single(),
    loadCouple(supabase, userId).catch(() => undefined),
  ]);
  if (personal.error || couple === undefined) return json({ error: "temporary" }, 503);
  // Tarefas e listas vêm do Pessoal e do Casal; a RLS esconde o que é só da outra pessoa.
  const spaces = [personal.data.id, ...(couple ? [couple.spaceId] : [])];

  const [tasks, habits, listItems] = await Promise.all([
    supabase
      .from("items")
      .select("id, title, due_at, done_at, created_at, data, previous_task_id, space_id, owner_id")
      .eq("kind", "task")
      .in("space_id", spaces)
      .is("deleted_at", null)
      .or(`done_at.is.null,done_at.gte.${startOfDay(todayInSaoPaulo())}`)
      .order("created_at")
      .limit(500),
    supabase
      .from("items")
      .select("id, title, created_at, habit_checks(day)")
      .eq("kind", "habit")
      .eq("owner_id", userId)
      .eq("space_id", personal.data.id)
      .is("deleted_at", null)
      .gte("habit_checks.day", todayInSaoPaulo(start))
      .order("created_at")
      .limit(100),
    // Marcados continuam na lista até a pessoa limpar.
    supabase
      .from("items")
      .select("id, title, done_at, created_at, data, space_id, owner_id")
      .eq("kind", "list_item")
      .in("space_id", spaces)
      .is("deleted_at", null)
      .order("created_at")
      .limit(500),
  ]);
  if (tasks.error || habits.error || listItems.error) return json({ error: "temporary" }, 503);

  const sharing = (
    row: { space_id: string; owner_id: string | null },
    kind: "task" | "list_item",
  ): Sharing => {
    if (!couple || row.space_id !== couple.spaceId) return {};
    const mine = row.owner_id === userId;
    const partner = couple.partner;
    return {
      shared: true,
      author: mine ? null : partner && row.owner_id === partner.userId ? partner.name : "ex-membro",
      // RN-034: tarefa só sai por quem criou ou pelo Dono; item de lista, por qualquer um.
      canDelete: mine || couple.isOwner || kind === "list_item",
    };
  };

  const data: TodayData = {
    couple: couple ? { partnerName: couple.partner?.name ?? null } : null,
    tasks: tasks.data.map((row) => ({
      id: row.id,
      title: row.title,
      dueAt: row.due_at,
      doneAt: row.done_at,
      createdAt: row.created_at,
      repeat: row.data.repeat ?? null,
      repeatDay: row.data.repeat_day ?? null,
      previousId: row.previous_task_id,
      ...sharing(row, "task"),
    })),
    listItems: listItems.data.map((row) => ({
      id: row.id,
      list: row.data.list,
      title: row.title,
      priceCents: row.data.price_cents ?? null,
      doneAt: row.done_at,
      createdAt: row.created_at,
      ...sharing(row, "list_item"),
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
