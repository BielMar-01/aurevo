"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENERIC = "Não consegui salvar. Tente de novo.";

const MESSAGES: Record<string, string> = {
  invite_invalid: "Este convite não vale mais. Peça um novo.",
  invite_unavailable: "Este convite não vale mais. Peça um novo.",
  already_member: "Você já está neste espaço.",
  already_in_couple: "Você já tem um Casal. Para aceitar outro, saia dele em Espaços.",
  already_in_family: "Você já tem uma Família. Para aceitar outra, saia dela em Espaços.",
  space_full: "Este Casal já tem duas pessoas.",
  cannot_remove: "Não consegui remover essa pessoa.",
  cannot_invite: "Só quem é dono do espaço pode convidar.",
  settlement_changed: "O valor mudou enquanto a tela estava aberta. Confira e tente de novo.",
};

/** Quem pode o quê é decidido no banco; aqui só garantimos que há sessão. */
async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/espacos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, claims: data.claims };
}

function finish(error: { message: string } | null): ActionResult {
  // Mesmo no erro a tela é atualizada: o motivo costuma ser um dado que mudou.
  revalidatePath("/espacos");
  return error ? { error: MESSAGES[error.message] ?? GENERIC } : {};
}

export async function createCoupleSpace(): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("create_couple_space");
  return finish(error);
}

export async function createInvite(
  spaceId: string,
  role: "member" | "guardian",
): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("create_invite", { p_space: spaceId, p_role: role });
  return finish(error);
}

export async function createFamilySpace(): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("create_family_space");
  return finish(error);
}

export async function leaveFamily(spaceId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("leave_family", { p_space: spaceId });
  return finish(error);
}

export async function removeFamilyMember(memberId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("remove_family_member", { p_member: memberId });
  return finish(error);
}

export async function cancelInvite(inviteId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { data, error } = await supabase
    .from("invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .select("id");
  if (!error && data.length === 0) return { error: GENERIC };
  return finish(error);
}

export async function acceptInvite(code: string): Promise<ActionResult> {
  const { supabase } = await session();
  // Nada pessoal é compartilhado ao entrar (RN-023): cada item é escolhido depois.
  const { error } = await supabase.rpc("accept_invite", { p_code: code });
  return finish(error);
}

export async function leaveCouple(spaceId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("leave_couple", { p_space: spaceId });
  return finish(error);
}

export async function settleCouple(
  spaceId: string,
  month: string,
  expectedCents: number,
): Promise<ActionResult> {
  if (!UUID.test(spaceId) || !/^\d{4}-\d{2}-01$/.test(month) || !Number.isSafeInteger(expectedCents)) {
    return { error: GENERIC };
  }
  const { supabase } = await session();
  const { error } = await supabase.rpc("settle_couple", {
    p_space: spaceId,
    p_month: month,
    p_expected: expectedCents,
  });
  return finish(error);
}

/** RN-003. A senha é pedida de novo porque não há como desfazer. */
export async function deleteAccount(password: string): Promise<ActionResult> {
  const { supabase, claims } = await session();
  if (!claims.email || !password) return { error: "Digite a sua senha." };
  const check = await supabase.auth.signInWithPassword({ email: claims.email, password });
  if (check.error || check.data.user.id !== claims.sub) {
    return { error: "Não consegui confirmar a senha. Nada foi apagado." };
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "Não consegui excluir a conta. Nada foi apagado." };
  // Só neste aparelho: a conta já não existe no servidor.
  await supabase.auth.signOut({ scope: "local" });
  return {};
}
