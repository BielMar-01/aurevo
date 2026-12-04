import type { Program } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Os programas da pessoa, do mais novo ao mais antigo. A RLS só alcança os dela. */
export async function loadPrograms(supabase: SupabaseClient, userId: string): Promise<Program[]> {
  const { data, error } = await supabase
    .from("workout_programs")
    .select("id, name, weeks, start_day, slots, progress_pct")
    .eq("owner_id", userId)
    .order("start_day", { ascending: false })
    .limit(20);
  if (error) throw new Error("programs_unavailable");
  return (data ?? []).map((row) => {
    const slots: Program["slots"] = {};
    for (const [day, id] of Object.entries((row.slots ?? {}) as Record<string, unknown>)) {
      if (/^[0-6]$/.test(day) && typeof id === "string") slots[Number(day)] = id;
    }
    return {
      id: row.id as string,
      name: row.name as string,
      weeks: row.weeks as number,
      startDay: row.start_day as string,
      slots,
      progressPct: row.progress_pct as number,
    };
  });
}
