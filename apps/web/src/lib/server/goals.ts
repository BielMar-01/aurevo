import type { GoalItem } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface GoalRow {
  id: string;
  title: string;
  why: string | null;
  targetDay: string | null;
  moneyTargetCents: number | null;
  moneySavedCents: number;
  done: boolean;
  area: "work" | null;
  items: GoalItem[];
}
export interface Candidate {
  id: string;
  kind: "task" | "habit";
  title: string;
}

/** As metas da pessoa, com os itens ligados, e o que ela ainda pode ligar. A RLS só alcança o que é dela. */
export async function loadGoals(supabase: SupabaseClient, userId: string) {
  const goals = await supabase
    .from("life_goals")
    .select("id, title, why, target_day, money_target_cents, money_saved_cents, done_at, area")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(50);
  if (goals.error) throw new Error("goals_unavailable");
  const links = await supabase
    .from("life_goal_items")
    .select("goal_id, item_id")
    .in("goal_id", (goals.data ?? []).map((g) => g.id as string))
    .limit(1500);
  if (links.error) throw new Error("goals_unavailable");
  const itemIds = [...new Set((links.data ?? []).map((l) => l.item_id as string))];
  const items = itemIds.length
    ? await supabase.from("items").select("id, kind, title, done_at").in("id", itemIds).is("deleted_at", null).limit(1500)
    : { data: [], error: null };
  if (items.error) throw new Error("goals_unavailable");
  const byId = new Map((items.data ?? []).map((i) => [i.id as string, i]));
  const candidates = await supabase
    .from("items")
    .select("id, kind, title")
    .eq("owner_id", userId)
    .in("kind", ["task", "habit"])
    .is("deleted_at", null)
    .is("done_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (candidates.error) throw new Error("goals_unavailable");

  const rows: GoalRow[] = (goals.data ?? []).map((g) => ({
    id: g.id as string,
    title: g.title as string,
    why: (g.why as string | null) ?? null,
    targetDay: (g.target_day as string | null) ?? null,
    moneyTargetCents: g.money_target_cents === null ? null : Number(g.money_target_cents),
    moneySavedCents: Number(g.money_saved_cents),
    done: Boolean(g.done_at),
    area: g.area === "work" ? "work" : null,
    items: (links.data ?? [])
      .filter((l) => l.goal_id === g.id)
      .flatMap((l) => {
        const item = byId.get(l.item_id as string);
        if (!item || (item.kind !== "task" && item.kind !== "habit")) return [];
        return [{ id: item.id as string, kind: item.kind, title: item.title as string, done: Boolean(item.done_at) }];
      }),
  }));
  return { goals: rows, candidates: (candidates.data ?? []) as Candidate[] };
}
