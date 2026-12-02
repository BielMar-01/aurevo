"use server";

import { cleanGroupName } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENERIC = "Não consegui salvar. Tente de novo.";

const MESSAGES: Record<string, string> = {
  invalid_group_name: "O nome precisa ter de 2 a 40 letras.",
  too_many_groups: "Você já criou 10 grupos. Apague algum para criar outro.",
  owner_only: "Só quem criou o grupo faz isso.",
  not_a_member: "Você não está mais neste grupo.",
  cannot_remove: "Não consegui tirar essa pessoa.",
  too_many_shared_habits: "Dá para compartilhar até 20 hábitos por grupo.",
};

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/espacos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

function finish(error: { message: string } | null, space?: string): ActionResult {
  // Mesmo no erro a tela é atualizada: o motivo costuma ser um dado que mudou.
  revalidatePath("/espacos");
  if (space) revalidatePath(`/espacos/grupos/${space}`);
  const known = error && Object.keys(MESSAGES).find((key) => error.message.includes(key));
  return error ? { error: (known && MESSAGES[known]) || GENERIC } : {};
}

export async function createGroup(form: FormData): Promise<ActionResult> {
  const name = cleanGroupName(String(form.get("name") ?? ""));
  if (!name) return { error: MESSAGES.invalid_group_name };
  const { supabase } = await session();
  const { data, error } = await supabase.rpc("create_group", { p_name: name });
  if (error) return finish(error);
  revalidatePath("/espacos");
  redirect(`/espacos/grupos/${data as string}`);
}

export async function renameGroup(spaceId: string, form: FormData): Promise<ActionResult> {
  const name = cleanGroupName(String(form.get("name") ?? ""));
  if (!name || !UUID.test(spaceId)) return { error: MESSAGES.invalid_group_name };
  const { supabase } = await session();
  const { error } = await supabase.rpc("rename_group", { p_space: spaceId, p_name: name });
  return finish(error, spaceId);
}

export async function deleteGroup(spaceId: string): Promise<ActionResult> {
  if (!UUID.test(spaceId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.rpc("delete_group", { p_space: spaceId });
  if (error) return finish(error, spaceId);
  revalidatePath("/espacos");
  redirect("/espacos");
}

export async function leaveGroup(spaceId: string): Promise<ActionResult> {
  if (!UUID.test(spaceId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.rpc("leave_group", { p_space: spaceId });
  if (error) return finish(error, spaceId);
  revalidatePath("/espacos");
  redirect("/espacos");
}

export async function removeGroupMember(spaceId: string, memberId: string): Promise<ActionResult> {
  if (!UUID.test(memberId)) return { error: GENERIC };
  const { supabase } = await session();
  const { error } = await supabase.rpc("remove_group_member", { p_member: memberId });
  return finish(error, spaceId);
}

/** Escolher (ou deixar de) compartilhar um hábito com o grupo. */
export async function setGroupHabit(spaceId: string, habitId: string, on: boolean): Promise<ActionResult> {
  if (!UUID.test(spaceId) || !UUID.test(habitId)) return { error: GENERIC };
  const { supabase, userId } = await session();
  const { error } = on
    ? await supabase.from("group_habits").upsert(
        { space_id: spaceId, user_id: userId, item_id: habitId },
        { onConflict: "space_id,item_id", ignoreDuplicates: true },
      )
    : await supabase.from("group_habits").delete().eq("space_id", spaceId).eq("item_id", habitId);
  return finish(error, spaceId);
}

/** Ligar ou desligar o resumo dos treinos (dia, tempo e séries) neste grupo. */
export async function setGroupWorkouts(spaceId: string, on: boolean): Promise<ActionResult> {
  if (!UUID.test(spaceId)) return { error: GENERIC };
  const { supabase, userId } = await session();
  const { error } = await supabase
    .from("space_shares")
    .upsert({ space_id: spaceId, user_id: userId, key: "workouts", enabled: on }, { onConflict: "space_id,user_id,key" });
  return finish(error, spaceId);
}
