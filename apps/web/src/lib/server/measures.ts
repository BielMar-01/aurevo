import { isMeasureKind, type MeasureKind, type MeasurePoint } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export type MeasuresByKind = Partial<Record<MeasureKind, MeasurePoint[]>>;

/** As medidas da própria pessoa, por tipo, da mais antiga à mais nova. A RLS só alcança as dela. */
export async function loadMeasures(supabase: SupabaseClient, userId: string): Promise<MeasuresByKind> {
  const { data, error } = await supabase
    .from("body_measures")
    .select("kind, day, value_x10")
    .eq("owner_id", userId)
    .order("day", { ascending: true })
    .limit(5000);
  if (error) throw new Error("measures_unavailable");
  const byKind: MeasuresByKind = {};
  for (const row of data ?? []) {
    if (!isMeasureKind(row.kind)) continue;
    (byKind[row.kind] ??= []).push({ day: row.day as string, valueX10: row.value_x10 as number });
  }
  return byKind;
}
