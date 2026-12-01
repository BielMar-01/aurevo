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
}

interface PlanRow {
  id: string;
  space_id: string;
  owner_id: string;
  name: string;
  entries: unknown;
  version: number;
}

export const PLAN_COLUMNS = "id, space_id, owner_id, name, entries, version";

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

type CustomRow = { id: string; name: string; muscle: Muscle; modality: Modality };

const loadCustom = (supabase: SupabaseClient, userId: string) =>
  fetchAll<CustomRow>((from, to) =>
    supabase
      .from("custom_exercises")
      .select("id, name, muscle, modality")
      .eq("owner_id", userId)
      .order("created_at")
      .order("id")
      .range(from, to),
  );

/** Quantos treinos são lidos para saber a carga da última vez de cada exercício. */
const LOGS_FOR_LAST = 100;

/** O que o aparelho guarda para treinar sem internet. */
export async function loadWorkoutData(
  supabase: SupabaseClient,
  userId: string,
  spaces: SharedSpaces,
): Promise<WorkoutData> {
  const [{ plans }, custom, logs] = await Promise.all([
    loadPlans(supabase, userId, spaces),
    loadCustom(supabase, userId),
    supabase
      .from("workout_logs")
      .select("id, plan_id, name, started_at, finished_at, seconds, exercises, timer")
      .eq("owner_id", userId)
      .order("started_at", { ascending: false })
      .order("id")
      .limit(LOGS_FOR_LAST),
  ]);
  if (logs.error) throw new Error("data_unavailable");
  const workouts = logs.data.flatMap((row): SavedWorkout[] => {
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
  return {
    plans: plans.map(({ id, name, entries, space, author }) => ({
      id,
      name,
      entries,
      space,
      author: author ?? null,
    })),
    custom,
    last: lastSets(workouts),
    recent: workouts.slice(0, RECENT_WORKOUTS),
  };
}

/** O catálogo mais os exercícios que a pessoa criou. */
export async function loadExercises(supabase: SupabaseClient, userId: string): Promise<Exercise[]> {
  const rows = await loadCustom(supabase, userId);
  return [
    ...CATALOG,
    ...rows.map((row) => ({
      id: row.id,
      name: row.name,
      muscles: [row.muscle],
      modalities: [row.modality],
      custom: true,
    })),
  ];
}
