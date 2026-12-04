import { isHealthKind, type HealthKind, type HealthPoint } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export type HealthByKind = Record<HealthKind, HealthPoint[]>;

/** Os registros de saúde dos últimos `days` dias, da própria pessoa (a RLS só alcança os dela). */
export async function loadHealth(supabase: SupabaseClient, userId: string, since: string): Promise<HealthByKind> {
  const { data, error } = await supabase
    .from("health_logs")
    .select("kind, day, value")
    .eq("owner_id", userId)
    .gte("day", since)
    .order("day", { ascending: true })
    .limit(500);
  if (error) throw new Error("health_unavailable");
  const byKind: HealthByKind = { water: [], sleep: [], mood: [] };
  for (const row of data ?? []) {
    if (isHealthKind(row.kind)) byKind[row.kind].push({ day: row.day as string, value: row.value as number });
  }
  return byKind;
}
