import {
  CATALOG,
  lastSets,
  RECENT_WORKOUTS,
  sheetEntrySchema,
  workoutLogSchema,
  type Exercise,
  type Modality,
  type Muscle,
  type SavedWorkout,
  type SharedSpace,
  type SheetEntry,
  withPhotos,
  type WorkoutData,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSharedSpaces, type SharedSpaces } from "./couple";
import { fetchAll } from "./fetch-all";

export interface Plan {
  id: string;
  name: string;
  entries: SheetEntry[];
  version: number;
  mine: boolean;
  /** null: "Só você". */
  space: SharedSpace | null;
  /** Quem criou, quando não foi a própria pessoa. */
  author?: string;
  /** Ficha mãe: só guarda subfichas. */
  group: boolean;
  /** Subficha: o id da ficha mãe. */
  parentId: string | null;
}

interface PlanRow {
  id: string;
  space_id: string;
  owner_id: string;
  name: string;
  entries: unknown;
  version: number;
  is_group: boolean;
  parent_id: string | null;
}

export const PLAN_COLUMNS = "id, space_id, owner_id, name, entries, version, is_group, parent_id";

/** O banco já confere as regras; aqui só garantimos o formato antes de mostrar. */
export const readEntries = (value: unknown): SheetEntry[] =>
  Array.isArray(value)
    ? value.flatMap((entry) => {
        const parsed = sheetEntrySchema.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
      })
    : [];

function toPlan(row: PlanRow, spaces: SharedSpaces, userId: string): Plan {
  const space =
    row.space_id === spaces.couple?.spaceId
      ? "couple"
      : row.space_id === spaces.family?.spaceId
        ? "family"
        : null;
  const mine = row.owner_id === userId;
  const author = space && spaces[space]?.others.find((m) => m.userId === row.owner_id)?.name;
  return {
    id: row.id,
    name: row.name,
    entries: readEntries(row.entries),
    version: row.version,
    group: row.is_group,
    parentId: row.parent_id,
    mine,
    space,
    ...(mine ? {} : { author: author || "outra pessoa" }),
  };
}

export async function loadPlans(supabase: SupabaseClient, userId: string, known?: SharedSpaces) {
  const [spaces, rows] = await Promise.all([
    known ?? loadSharedSpaces(supabase, userId),
    fetchAll<PlanRow>((from, to) =>
      supabase.from("workout_plans").select(PLAN_COLUMNS).order("created_at").order("id").range(from, to),
    ),
  ]);
  const sharedWith: SharedSpace[] = [
    ...(spaces.couple ? (["couple"] as const) : []),
    ...(spaces.family ? (["family"] as const) : []),
  ];
  return { plans: rows.map((row) => toPlan(row, spaces, userId)), spaces: sharedWith };
}

type CustomRow = { id: string; name: string; muscle: Muscle; modality: Modality; description: string | null };

const loadCustom = (supabase: SupabaseClient, userId: string) =>
  fetchAll<CustomRow>((from, to) =>
    supabase
      .from("custom_exercises")
      .select("id, name, muscle, modality, description")
      .eq("owner_id", userId)
      .order("created_at")
      .order("id")
      .range(from, to),
  );

/** Quantos treinos são lidos para saber a carga da última vez de cada exercício. */
const LOGS_FOR_LAST = 100;
/** Um dia de folga sobre os 7 do resumo, por causa do fuso. */
const WEEK_DAYS = 8;

const LOG_COLUMNS = "id, plan_id, name, started_at, finished_at, seconds, exercises, timer";

interface LogRow {
  id: string;
  plan_id: string | null;
  name: string;
  started_at: string;
  finished_at: string;
  seconds: number;
  exercises: unknown;
  timer: unknown;
}

const toWorkouts = (rows: LogRow[]) =>
  rows.flatMap((row): SavedWorkout[] => {
    const parsed = workoutLogSchema.safeParse({
      planId: row.plan_id,
      name: row.name,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      seconds: row.seconds,
      exercises: row.exercises,
      ...(row.timer ? { timer: row.timer } : {}),
    });
    return parsed.success ? [{ id: row.id, ...parsed.data }] : [];
  });

/** Todos os treinos da própria pessoa, do mais novo para o mais antigo. */
export async function loadWorkoutHistory(supabase: SupabaseClient, userId: string) {
  return toWorkouts(
    await fetchAll<LogRow>((from, to) =>
      supabase
        .from("workout_logs")
        .select(LOG_COLUMNS)
        .eq("owner_id", userId)
        .order("started_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  );
}

/** Os hábitos que dá para ligar aos treinos e o que está ligado. */
export async function loadHabitLink(supabase: SupabaseClient, userId: string, spaces: SharedSpaces) {
  const [personal, profile] = await Promise.all([
    supabase.from("spaces").select("id").eq("kind", "personal").eq("owner_id", userId).single(),
    supabase.from("profiles").select("workout_habit_id").eq("id", userId).single(),
  ]);
  if (personal.error || profile.error) throw new Error("data_unavailable");
  const ids = [personal.data.id, spaces.couple?.spaceId, spaces.family?.spaceId].filter(Boolean) as string[];
  // A RLS esconde o que é só de outras pessoas.
  const habits = await supabase
    .from("items")
    .select("id, title, visibility")
    .eq("kind", "habit")
    .in("space_id", ids)
    .is("deleted_at", null)
    .order("created_at")
    .limit(100);
  if (habits.error) throw new Error("data_unavailable");
  return {
    habits: habits.data.map((row) => ({
      id: row.id as string,
      title: row.title as string,
      shared: row.visibility === "shared",
    })),
    habitId: (profile.data.workout_habit_id as string | null) ?? null,
  };
}

/** O que o aparelho guarda para treinar sem internet. */
export async function loadWorkoutData(
  supabase: SupabaseClient,
  userId: string,
  spaces: SharedSpaces,
): Promise<WorkoutData> {
  const [{ plans }, custom, photos, logs] = await Promise.all([
    loadPlans(supabase, userId, spaces),
    loadCustom(supabase, userId),
    // Sem as fotos, o resto dos treinos continua valendo.
    loadExercisePhotoIds(supabase).catch(() => [] as string[]),
    supabase
      .from("workout_logs")
      .select(LOG_COLUMNS)
      .eq("owner_id", userId)
      .order("started_at", { ascending: false })
      .order("id")
      .limit(LOGS_FOR_LAST),
  ]);
  if (logs.error) throw new Error("data_unavailable");
  const workouts = toWorkouts(logs.data as LogRow[]);
  const since = Date.now() - WEEK_DAYS * 86_400_000;
  return {
    plans: plans.map(({ id, name, entries, space, author, group, parentId }) => ({
      id,
      name,
      entries,
      space,
      author: author ?? null,
      group,
      parentId,
    })),
    custom,
    photos,
    last: lastSets(workouts),
    recent: workouts.slice(0, RECENT_WORKOUTS),
    week: workouts
      .filter((w) => Date.parse(w.startedAt) >= since)
      .map(({ id, startedAt, seconds }) => ({ id, startedAt, seconds })),
  };
}

/** O catálogo mais os exercícios que a pessoa criou. */
/** Os exercícios para os quais a própria pessoa guardou uma foto (RN-214). A RLS só entrega as dela. */
export async function loadExercisePhotoIds(supabase: SupabaseClient): Promise<string[]> {
  const found = await supabase.from("exercise_photos").select("exercise").limit(200);
  if (found.error) throw new Error("exercise_photos_unavailable");
  return found.data.map((row) => row.exercise as string);
}

export async function loadExercises(supabase: SupabaseClient, userId: string): Promise<Exercise[]> {
  const [rows, photos] = await Promise.all([loadCustom(supabase, userId), loadExercisePhotoIds(supabase).catch(() => [])]);
  return withPhotos([
    ...CATALOG,
    ...rows.map((row) => ({
      id: row.id,
      name: row.name,
      muscles: [row.muscle],
      modalities: [row.modality],
      custom: true,
      ...(row.description ? { description: row.description } : {}),
    })),
  ], photos);
}
