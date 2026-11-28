import type { SupabaseClient } from "@supabase/supabase-js";

export interface Couple {
  spaceId: string;
  isOwner: boolean;
  /** null enquanto a outra pessoa não entrou. */
  partner: { userId: string; name: string } | null;
}

/** O espaço de Casal ativo da pessoa, ou null. Lança se não der para saber. */
export async function loadCouple(supabase: SupabaseClient, userId: string): Promise<Couple | null> {
  const { data, error } = await supabase
    .from("space_members")
    .select("space_id, user_id, display_name, left_at, spaces!inner(kind, owner_id)")
    .eq("spaces.kind", "couple");
  if (error) throw new Error("couple_unavailable");

  const mine = data.find((m) => m.user_id === userId && !m.left_at);
  if (!mine) return null;
  const other = data.find(
    (m) => m.space_id === mine.space_id && m.user_id && m.user_id !== userId && !m.left_at,
  );
  // O Supabase devolve o espaço relacionado como objeto; os tipos gerados dizem lista.
  const space = mine.spaces as unknown as { owner_id: string };
  return {
    spaceId: mine.space_id,
    isOwner: space.owner_id === userId,
    partner: other ? { userId: other.user_id, name: other.display_name } : null,
  };
}
