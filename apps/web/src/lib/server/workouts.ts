import {
  CATALOG,
  sheetEntrySchema,
  type Exercise,
  type Modality,
  type Muscle,
  type SharedSpace,
  type SheetEntry,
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

export async function loadPlans(supabase: SupabaseClient, userId: string) {
  const [spaces, rows] = await Promise.all([
    loadSharedSpaces(supabase, userId),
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

/** O catálogo mais os exercícios que a pessoa criou. */
export async function loadExercises(supabase: SupabaseClient): Promise<Exercise[]> {
  const rows = await fetchAll<{ id: string; name: string; muscle: Muscle; modality: Modality }>(
    (from, to) =>
      supabase
        .from("custom_exercises")
        .select("id, name, muscle, modality")
        .order("created_at")
        .order("id")
        .range(from, to),
  );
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
