"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { removeExercisePhotos, removeHabitPhotos, removePhotos } from "@/lib/server/photos";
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
  space_full: "Este espaço já está cheio.",
  cannot_remove: "Não consegui remover essa pessoa.",
  cannot_invite: "Só quem é dono do espaço pode convidar.",
  settlement_changed: "O valor mudou enquanto a tela estava aberta. Confira e tente de novo.",
  income_consent_missing: "Para dividir pela renda, os dois precisam concordar antes.",
  invalid_split_mode: "Escolha a regra e, na porcentagem, um número de 0 a 100.",
  settlement_has_payment: "A outra pessoa já registrou na conta dela. Ela precisa desfazer esse registro primeiro.",
  settlement_not_found: "Esse acerto não foi encontrado.",
  invalid_account: "Escolha uma conta que não seja cartão.",
  account_not_found: "Essa conta não foi encontrada.",
  owner_only: "Só quem é dono da Família faz isso.",
  member_not_found: "Essa pessoa não está mais na Família.",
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

/** Onde nasce o que a pessoa criar em Tarefas, Hábitos e Listas. */
export async function setDefaultShare(form: FormData): Promise<ActionResult> {
  const value = String(form.get("defaultShare"));
  if (!["personal", "couple", "family"].includes(value)) return { error: GENERIC };
  const { supabase, claims } = await session();
  const { error } = await supabase.from("profiles").update({ default_share: value }).eq("id", claims.sub);
  return finish(error);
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

export async function setFamilyRole(
  memberId: string,
  role: "member" | "guardian",
): Promise<ActionResult> {
  if (!UUID.test(memberId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.rpc("set_family_role", { p_member: memberId, p_role: role });
  return finish(error);
}

export async function transferFamilyOwnership(memberId: string): Promise<ActionResult> {
  if (!UUID.test(memberId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.rpc("transfer_family_ownership", { p_member: memberId });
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

/** RN-023: o que não for marcado no convite fica desligado. */
export async function acceptInvite(code: string, shareKeys: string[] = []): Promise<ActionResult> {
  const { supabase } = await session();
  const shares = Object.fromEntries(shareKeys.filter(isShareKey).slice(0, 60).map((key) => [key, true]));
  const { error } = await supabase.rpc("accept_invite", { p_code: code, p_shares: shares });
  return finish(error);
}

const isShareKey = (key: string) =>
  key === "income_for_split" || (key.startsWith("summary:") && key.length <= 48);

export async function removeCoupleMember(spaceId: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.rpc("remove_couple_member", { p_space: spaceId });
  return finish(error);
}

export async function setSplit(form: FormData): Promise<ActionResult> {
  const space = String(form.get("space") ?? "");
  const mode = String(form.get("mode") ?? "");
  const percent = mode === "percent" ? Number(form.get("percent")) : null;
  if (!UUID.test(space) || (percent !== null && !Number.isInteger(percent))) {
    return { error: MESSAGES.invalid_split_mode };
  }
  const { supabase } = await session();
  const { error } = await supabase.rpc("set_couple_split", {
    p_space: space,
    p_mode: mode,
    p_my_percent: percent,
    p_apply_open: form.get("applyOpen") === "on",
  });
  return finish(error);
}

export async function setIncomeConsent(spaceId: string, enabled: boolean): Promise<ActionResult> {
  if (!UUID.test(spaceId)) return { error: GENERIC };
  const { supabase, claims } = await session();
  const { error } = await supabase
    .from("space_shares")
    .upsert({ space_id: spaceId, user_id: claims.sub, key: "income_for_split", enabled });
  return finish(error);
}

export async function saveSummaries(form: FormData): Promise<ActionResult> {
  const space = String(form.get("space") ?? "");
  if (!UUID.test(space)) return { error: GENERIC };
  const chosen = new Set(form.getAll("category").map((c) => `summary:${String(c)}`).filter(isShareKey));
  const { supabase, claims } = await session();
  const current = await supabase
    .from("space_shares")
    .select("key")
    .eq("space_id", space)
    .eq("user_id", claims.sub)
    .like("key", "summary:%");
  if (current.error) return { error: GENERIC };
  const keys = new Set([...chosen, ...current.data.map((row) => row.key as string)]);
  if (keys.size === 0) return finish(null);
  const { error } = await supabase.from("space_shares").upsert(
    [...keys].map((key) => ({ space_id: space, user_id: claims.sub, key, enabled: chosen.has(key) })),
  );
  return finish(error);
}

export async function recordSettlement(form: FormData): Promise<ActionResult> {
  const operation = String(form.get("operationId") ?? "");
  const settlement = String(form.get("settlement") ?? "");
  const account = String(form.get("account") ?? "");
  if (![operation, settlement, account].every((v) => UUID.test(v))) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.rpc("record_settlement_payment", {
    p_op: operation,
    p_settlement: settlement,
    p_account: account,
  });
  revalidatePath("/dinheiro", "layout");
  return finish(error);
}

export async function undoSettlement(settlementId: string): Promise<ActionResult> {
  if (!UUID.test(settlementId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.rpc("undo_settlement", { p_settlement: settlementId });
  revalidatePath("/dinheiro", "layout");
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
  // A foto sai antes: depois de apagada a conta, ninguém mais teria acesso a ela.
  const photosGone =
    (await removePhotos(supabase, claims.sub)) &&
    (await removeHabitPhotos(supabase, claims.sub)) &&
    (await removeExercisePhotos(supabase, claims.sub));
  if (!photosGone) {
    return { error: "Não consegui apagar as suas fotos. A conta não foi excluída. Tente de novo." };
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "Não consegui excluir a conta. Nada foi apagado." };
  // Só neste aparelho: a conta já não existe no servidor.
  await supabase.auth.signOut({ scope: "local" });
  return {};
}
