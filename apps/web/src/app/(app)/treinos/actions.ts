"use server";

import {
  changeSheet,
  isMeasureKind,
  MODALITIES,
  MUSCLES,
  parseMeasure,
  sheetChangeSchema,
  MAX_EXERCISE_DESCRIPTION,
  SHEET_LIMITS,
  todayInSaoPaulo,
  type SheetChange,
} from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadSharedSpaces } from "@/lib/server/couple";
import { readEntries } from "@/lib/server/workouts";
import { createClient } from "@/lib/supabase/server";

type Result = { error?: string };

const GENERIC = "Não consegui salvar. Tente de novo.";
const INVALID: Result = { error: "Confira os campos e tente de novo." };
const GONE = "Esta ficha mudou ou não existe mais. Volte e abra de novo.";
/** Linha repetida: a mesma operação já tinha sido gravada. */
const DUPLICATE = "23505";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: string) => UUID.test(value);

/** Quem pode ler e gravar é decidido no banco; aqui só garantimos que há sessão. */
async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/treinos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

const refresh = () => revalidatePath("/treinos", "layout");
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** O espaço escolhido em "Quem vê"; null se a pessoa não está nele. */
async function spaceFor(
  { supabase, userId }: Awaited<ReturnType<typeof session>>,
  share: string,
): Promise<string | null> {
  if (share === "mine") {
    const { data } = await supabase
      .from("spaces")
      .select("id")
      .eq("kind", "personal")
      .eq("owner_id", userId)
      .maybeSingle();
    return data?.id ?? null;
  }
  if (share !== "couple" && share !== "family") return null;
  return (await loadSharedSpaces(supabase, userId))[share]?.spaceId ?? null;
}

export async function createPlan(form: FormData): Promise<Result & { id?: string }> {
  const planId = text(form, "operationId");
  const name = text(form, "name");
  if (!isUuid(planId) || !name || name.length > SHEET_LIMITS.name) return INVALID;
  const current = await session();
  const parent = text(form, "parent");
  let space: string | null;
  if (parent) {
    // Subficha: nasce no espaço da ficha mãe, que precisa ser da própria pessoa.
    if (!isUuid(parent)) return INVALID;
    const found = await current.supabase
      .from("workout_plans")
      .select("space_id")
      .eq("id", parent)
      .eq("owner_id", current.userId)
      .eq("is_group", true)
      .maybeSingle();
    space = found.data?.space_id ?? null;
  } else {
    space = await spaceFor(current, text(form, "share") || "mine");
  }
  if (!space) return { error: GENERIC };
  const { error } = await current.supabase.from("workout_plans").insert({
    id: planId,
    space_id: space,
    owner_id: current.userId,
    name,
    ...(parent ? { parent_id: parent } : {}),
    ...(text(form, "group") === "on" ? { is_group: true } : {}),
  });
  if (error && error.code === "23514") return { error: "Uma ficha mãe leva até 20 subfichas." };
  if (error && error.code !== DUPLICATE) return { error: GENERIC };
  refresh();
  return { id: planId };
}

export async function updatePlan(planId: string, form: FormData): Promise<Result> {
  const name = text(form, "name");
  if (!isUuid(planId) || !name || name.length > SHEET_LIMITS.name) return INVALID;
  const current = await session();
  const space = await spaceFor(current, text(form, "share") || "mine");
  if (!space) return { error: GENERIC };
  const { data, error } = await current.supabase
    .from("workout_plans")
    .update({ name, space_id: space })
    .eq("id", planId)
    .select("id");
  if (error || data.length === 0) return { error: GONE };
  refresh();
  return {};
}

export async function deletePlan(planId: string): Promise<Result> {
  if (!isUuid(planId)) return INVALID;
  const { supabase } = await session();
  const { data, error } = await supabase.from("workout_plans").delete().eq("id", planId).select("id");
  if (error || data.length === 0) return { error: GENERIC };
  refresh();
  redirect("/treinos");
}

/** Uma ficha compartilhada por outra pessoa vira uma cópia só de quem copiou. */
export async function copyPlan(planId: string, copyId: string): Promise<Result> {
  if (!isUuid(planId) || !isUuid(copyId)) return INVALID;
  const current = await session();
  const [source, space] = await Promise.all([
    current.supabase.from("workout_plans").select("name, entries").eq("id", planId).maybeSingle(),
    spaceFor(current, "mine"),
  ]);
  if (!source.data || !space) return { error: GONE };
  const { error } = await current.supabase.from("workout_plans").insert({
    id: copyId,
    space_id: space,
    owner_id: current.userId,
    name: source.data.name,
    entries: source.data.entries,
  });
  if (error && error.code !== DUPLICATE) return { error: GENERIC };
  refresh();
  redirect(`/treinos/fichas/${copyId}`);
}

/**
 * Muda os exercícios de uma ficha. Se outra gravação passar na frente, lê de novo e aplica a
 * mesma mudança por cima, sem apagar o que ela fez.
 */
export async function changePlan(planId: string, requested: SheetChange): Promise<Result> {
  const parsed = sheetChangeSchema.safeParse(requested);
  if (!isUuid(planId) || !parsed.success) return INVALID;
  const { supabase, userId } = await session();

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: plan, error } = await supabase
      .from("workout_plans")
      .select("entries, version")
      .eq("id", planId)
      .eq("owner_id", userId)
      .maybeSingle();
    if (error) return { error: GENERIC };
    if (!plan) return { error: GONE };
    const result = changeSheet(readEntries(plan.entries), parsed.data);
    if ("error" in result) {
      return {
        error:
          result.error === "full"
            ? `Uma ficha leva até ${SHEET_LIMITS.entries} exercícios.`
            : "Este exercício não está mais na ficha.",
      };
    }
    const saved = await supabase
      .from("workout_plans")
      .update({ entries: result.entries })
      .eq("id", planId)
      .eq("version", plan.version)
      .select("id");
    if (saved.error) return { error: GENERIC };
    if (saved.data.length > 0) {
      refresh();
      return {};
    }
  }
  return { error: GENERIC };
}

export async function deleteWorkoutLog(logId: string): Promise<Result> {
  if (!isUuid(logId)) return INVALID;
  const { supabase } = await session();
  // A RLS só alcança os treinos da própria pessoa.
  const { error } = await supabase.from("workout_logs").delete().eq("id", logId);
  if (error) return { error: GENERIC };
  refresh();
  return {};
}

export async function setWorkoutHabit(form: FormData): Promise<Result> {
  const habit = text(form, "habit");
  if (habit && !isUuid(habit)) return INVALID;
  const { supabase, userId } = await session();
  // Se não puder marcar o hábito escolhido, o banco simplesmente não marca.
  const { data, error } = await supabase
    .from("profiles")
    .update({ workout_habit_id: habit || null })
    .eq("id", userId)
    .select("id");
  if (error || data.length === 0) return { error: GENERIC };
  refresh();
  return {};
}

export async function createExercise(form: FormData): Promise<Result> {
  const exerciseId = text(form, "operationId");
  const name = text(form, "name");
  const muscle = text(form, "muscle");
  const modality = text(form, "modality");
  const description = text(form, "description");
  if (
    !isUuid(exerciseId) ||
    !name ||
    name.length > SHEET_LIMITS.name ||
    description.length > MAX_EXERCISE_DESCRIPTION ||
    !Object.hasOwn(MUSCLES, muscle) ||
    !Object.hasOwn(MODALITIES, modality)
  ) {
    return INVALID;
  }
  const { supabase, userId } = await session();
  const { error } = await supabase
    .from("custom_exercises")
    .insert({ id: exerciseId, owner_id: userId, name, muscle, modality, description: description || null });
  if (error && error.code !== DUPLICATE) return { error: GENERIC };
  refresh();
  return {};
}

export async function updateExercise(form: FormData): Promise<Result> {
  const exerciseId = text(form, "exerciseId");
  const name = text(form, "name");
  const muscle = text(form, "muscle");
  const modality = text(form, "modality");
  const description = text(form, "description");
  if (
    !isUuid(exerciseId) ||
    !name ||
    name.length > SHEET_LIMITS.name ||
    description.length > MAX_EXERCISE_DESCRIPTION ||
    !Object.hasOwn(MUSCLES, muscle) ||
    !Object.hasOwn(MODALITIES, modality)
  ) {
    return INVALID;
  }
  const { supabase } = await session();
  // A segurança em linhas garante que só mexe no que é seu.
  const { data, error } = await supabase
    .from("custom_exercises")
    .update({ name, muscle, modality, description: description || null })
    .eq("id", exerciseId)
    .select("id");
  if (error || !data?.length) return { error: GENERIC };
  refresh();
  return {};
}

export async function deleteExercise(exerciseId: string): Promise<Result> {
  if (!isUuid(exerciseId)) return INVALID;
  const { supabase } = await session();
  const { error } = await supabase.from("custom_exercises").delete().eq("id", exerciseId);
  if (error) return { error: GENERIC };
  refresh();
  return {};
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Grava a medida do dia; se já havia uma do mesmo tipo e dia, troca o valor. */
export async function saveMeasure(form: FormData): Promise<Result> {
  const kind = text(form, "kind");
  const day = text(form, "day");
  const value = parseMeasure(text(form, "value"));
  if (!isMeasureKind(kind) || !DAY.test(day) || Number.isNaN(Date.parse(`${day}T12:00:00Z`))) return INVALID;
  if (value === null) return { error: "Escreva o valor com no máximo uma casa decimal, como 72,5." };
  if (day > todayInSaoPaulo()) return { error: "A data não pode estar no futuro." };
  const { supabase, userId } = await session();
  const updated = await supabase
    .from("body_measures")
    .update({ value_x10: value })
    .eq("owner_id", userId)
    .eq("kind", kind)
    .eq("day", day)
    .select("day");
  if (updated.error) return { error: GENERIC };
  if (!updated.data?.length) {
    const { error } = await supabase
      .from("body_measures")
      .insert({ owner_id: userId, kind, day, value_x10: value });
    // Outra aba gravou o mesmo dia no meio-tempo: vale o que já está lá.
    if (error && error.code !== DUPLICATE) return { error: error.code === "23514" ? INVALID.error : GENERIC };
  }
  refresh();
  return {};
}

export async function deleteMeasure(kind: string, day: string): Promise<Result> {
  if (!isMeasureKind(kind) || !DAY.test(day)) return INVALID;
  const { supabase, userId } = await session();
  const { error } = await supabase.from("body_measures").delete().eq("owner_id", userId).eq("kind", kind).eq("day", day);
  if (error) return { error: GENERIC };
  refresh();
  return {};
}
