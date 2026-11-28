import {
  startOfDay,
  todayInSaoPaulo,
  type SharedSpace,
  type Sharing,
  type TodayData,
} from "@aurevo/core";
import { apiSession, json } from "@/lib/server/api";
import { loadSharedSpaces } from "@/lib/server/couple";

/** Janela de histórico lida para calcular a sequência dos hábitos. */
const HISTORY_DAYS = 400;

export async function GET() {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  const start = new Date();
  start.setUTCDate(start.getUTCDate() - HISTORY_DAYS);

  const [personal, shared] = await Promise.all([
    supabase.from("spaces").select("id").eq("kind", "personal").eq("owner_id", userId).single(),
    loadSharedSpaces(supabase, userId).catch(() => undefined),
  ]);
  if (personal.error || shared === undefined) return json({ error: "temporary" }, 503);
  const { couple, family } = shared;
  // Tarefas e listas vêm do Pessoal, do Casal e da Família; a RLS esconde o que é só de outros.
  const spaces = [personal.data.id, couple?.spaceId, family?.spaceId].filter(Boolean) as string[];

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
    const key: SharedSpace | null =
      row.space_id === couple?.spaceId ? "couple" : row.space_id === family?.spaceId ? "family" : null;
    const space = key && shared[key];
    if (!space) return {};
    const mine = row.owner_id === userId;
    return {
      shared: true,
      space: key,
      author: mine
        ? null
        : (space.others.find((m) => m.userId === row.owner_id)?.name ?? "ex-membro"),
      // RN-034: tarefa só sai por quem criou ou pelo Dono; item de lista, por qualquer um.
      canDelete: mine || space.isOwner || kind === "list_item",
    };
  };

  const data: TodayData = {
    couple: couple ? { partnerName: couple.partner?.name ?? null } : null,
    family: family ? { otherNames: family.others.map((m) => m.name) } : null,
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
