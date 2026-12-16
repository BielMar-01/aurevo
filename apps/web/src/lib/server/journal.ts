import type { JournalKind } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface JournalEntry {
  day: string;
  body: string;
  updatedAt: string;
}

/** Os textos mais recentes da pessoa (mais novo primeiro); a RLS só entrega os dela. */
export async function loadJournal(supabase: SupabaseClient, userId: string, kind: JournalKind, limit = 30) {
  const { data } = await supabase
    .from("journal_entries")
    .select("day, body, updated_at")
    .eq("user_id", userId)
    .eq("kind", kind)
    .order("day", { ascending: false })
    .limit(limit);
  return (data ?? []).map((row): JournalEntry => ({ day: String(row.day), body: String(row.body), updatedAt: String(row.updated_at) }));
}

/** Os dias do devocional feitos nos últimos 30 dias, para a ofensiva. */
export async function loadDevotionalDays(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from("devotional_days")
    .select("day")
    .eq("user_id", userId)
    .order("day", { ascending: false })
    .limit(400);
  return (data ?? []).map((row) => String(row.day));
}
