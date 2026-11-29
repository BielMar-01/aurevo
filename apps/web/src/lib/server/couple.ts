import type { SharedSpace } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Member {
  memberId: string;
  /** null em criança e em quem excluiu a conta. */
  userId: string | null;
  name: string;
  role: "owner" | "member" | "guardian" | "dependent";
}

export interface SharedSpaceInfo {
  spaceId: string;
  isOwner: boolean;
  /** Dono ou Responsável: convida e cuida do Modo Kids. */
  isGuardian: boolean;
  /** Os outros adultos que estão no espaço. */
  others: (Member & { userId: string })[];
  children: Member[];
  myMemberId: string;
}

export type Couple = Omit<SharedSpaceInfo, "others"> & {
  others: SharedSpaceInfo["others"];
  myUserId: string;
  /** null enquanto a outra pessoa não entrou. */
  partner: { userId: string; name: string } | null;
};

export type SharedSpaces = { couple: Couple | null; family: SharedSpaceInfo | null };

/** Os espaços compartilhados ativos da pessoa. Lança se não der para saber. */
export async function loadSharedSpaces(
  supabase: SupabaseClient,
  userId: string,
): Promise<SharedSpaces> {
  const { data, error } = await supabase
    .from("space_members")
    .select("id, space_id, user_id, display_name, role, left_at, joined_at, spaces!inner(kind, owner_id)")
    .in("spaces.kind", ["couple", "family"])
    .order("joined_at");
  if (error) throw new Error("spaces_unavailable");

  const info = (kind: SharedSpace): SharedSpaceInfo | null => {
    // O Supabase devolve o espaço relacionado como objeto; os tipos gerados dizem lista.
    const spaceOfRow = (row: (typeof data)[number]) =>
      row.spaces as unknown as { kind: string; owner_id: string };
    const mine = data.find((m) => m.user_id === userId && !m.left_at && spaceOfRow(m).kind === kind);
    if (!mine) return null;
    const active = data.filter((m) => m.space_id === mine.space_id && !m.left_at);
    const toMember = (m: (typeof data)[number]): Member => ({
      memberId: m.id,
      userId: m.user_id,
      name: m.display_name,
      role: m.role,
    });
    return {
      spaceId: mine.space_id,
      myMemberId: mine.id,
      isOwner: spaceOfRow(mine).owner_id === userId,
      isGuardian: mine.role === "owner" || mine.role === "guardian",
      others: active
        .filter((m) => m.user_id && m.user_id !== userId)
        .map(toMember) as SharedSpaceInfo["others"],
      children: active.filter((m) => m.role === "dependent").map(toMember),
    };
  };

  const couple = info("couple");
  const partner = couple?.others[0];
  return {
    couple: couple && {
      ...couple,
      myUserId: userId,
      partner: partner ? { userId: partner.userId, name: partner.name } : null,
    },
    family: info("family"),
  };
}

export async function loadCouple(supabase: SupabaseClient, userId: string): Promise<Couple | null> {
  return (await loadSharedSpaces(supabase, userId)).couple;
}
