import { isChallengeMetric, parseGroupFeed, type Challenge, type GroupFeed } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface GroupListItem {
  id: string;
  name: string;
  isOwner: boolean;
  people: number;
}

/** Os grupos de que a pessoa participa, com quantas pessoas há em cada um. Lança se não souber. */
export async function loadGroups(supabase: SupabaseClient, userId: string): Promise<GroupListItem[]> {
  const { data, error } = await supabase
    .from("space_members")
    .select("space_id, user_id, left_at, spaces!inner(id, name, owner_id, kind)")
    .eq("spaces.kind", "group")
    .is("left_at", null)
    .not("user_id", "is", null);
  if (error) throw new Error("groups_unavailable");

  const spaceOf = (row: (typeof data)[number]) =>
    row.spaces as unknown as { id: string; name: string; owner_id: string };
  const mine = new Set(data.filter((row) => row.user_id === userId).map((row) => row.space_id));
  return [...mine]
    .map((id) => {
      const rows = data.filter((row) => row.space_id === id);
      const space = spaceOf(rows[0]!);
      return { id, name: space.name, isOwner: space.owner_id === userId, people: rows.length };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export interface GroupView {
  id: string;
  name: string;
  isOwner: boolean;
  feed: GroupFeed;
  /** Pessoas, para quem é Dono poder remover. */
  people: { memberId: string; name: string; isMe: boolean }[];
  /** Os hábitos da própria pessoa, e quais ela já compartilha neste grupo. */
  myHabits: { id: string; title: string; shared: boolean }[];
}

/** null: o grupo não existe ou a pessoa não está nele. */
export async function loadGroup(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<GroupView | null> {
  const { data: space, error } = await supabase
    .from("spaces")
    .select("id, name, owner_id")
    .eq("id", id)
    .eq("kind", "group")
    .maybeSingle();
  if (error) throw new Error("groups_unavailable");
  if (!space) return null;

  const feedResult = await supabase.rpc("group_feed", { p_space: id });
  // "not_a_member": saiu ou foi removido, e a lista de espaços ainda o mostrava.
  if (feedResult.error?.message.includes("not_a_member")) return null;
  const feed = feedResult.error ? null : parseGroupFeed(feedResult.data);
  if (!feed) throw new Error("groups_unavailable");

  const [habits, shared] = await Promise.all([
    supabase
      .from("items")
      .select("id, title")
      .eq("owner_id", userId)
      .eq("kind", "habit")
      .is("deleted_at", null)
      .order("title"),
    supabase.from("group_habits").select("item_id").eq("space_id", id).eq("user_id", userId),
  ]);
  if (habits.error || shared.error) throw new Error("groups_unavailable");
  const sharedIds = new Set(shared.data.map((row) => row.item_id as string));

  return {
    id,
    name: space.name,
    isOwner: space.owner_id === userId,
    feed,
    people: feed.members.map((m) => ({ memberId: m.member_id, name: m.name, isMe: m.is_me })),
    myHabits: habits.data.map((h) => ({ id: h.id, title: h.title, shared: sharedIds.has(h.id) })),
  };
}

/** Os desafios do grupo, do que termina por último ao que terminou antes. A RLS só mostra a quem é do grupo. */
export async function loadChallenges(supabase: SupabaseClient, spaceId: string): Promise<Challenge[]> {
  const { data, error } = await supabase
    .from("group_challenges")
    .select("id, title, metric, target, start_day, end_day")
    .eq("space_id", spaceId)
    .order("end_day", { ascending: false })
    .limit(20);
  if (error) throw new Error("groups_unavailable");
  return (data ?? []).flatMap((row): Challenge[] =>
    isChallengeMetric(row.metric)
      ? [{ id: row.id as string, title: row.title as string, metric: row.metric, target: row.target as number, startDay: row.start_day as string, endDay: row.end_day as string }]
      : [],
  );
}
