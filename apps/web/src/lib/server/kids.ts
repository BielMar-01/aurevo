import {
  DEFAULT_DAILY_POINT_CAP,
  todayInSaoPaulo,
  type KidsSnapshot,
  type Mission,
  type MissionCheck,
} from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SharedSpaceInfo } from "./couple";
import { fetchAll } from "./fetch-all";

export interface LedgerEntry {
  id: string;
  memberId: string;
  delta: number;
  reason: string;
  moneyCents: number;
  paidAt: string | null;
  day: string;
}

export interface Reward {
  id: string;
  title: string;
  cost: number;
  moneyCents: number;
}

type Row = Record<string, unknown>;
type Page = PromiseLike<{ data: Row[] | null; error: unknown }>;

/** Tudo do Modo Kids de uma Família. A RLS garante que só quem é dela lê. */
export async function loadKids(supabase: SupabaseClient, family: SharedSpaceInfo) {
  const today = todayInSaoPaulo();
  const [items, ledgerRows, rewards, space] = await Promise.all([
    supabase
      .from("items")
      .select("id, title, data")
      .eq("space_id", family.spaceId)
      .eq("kind", "kid_mission")
      .is("deleted_at", null)
      .order("created_at")
      .limit(500),
    // O saldo soma o razão inteiro: um pedaço faltando daria pontos errados.
    fetchAll<Row>(
      (from, to) =>
        supabase
          .from("point_ledger")
          .select("id, member_id, delta, reason, money_cents, paid_at, created_at")
          .eq("space_id", family.spaceId)
          .order("created_at")
          .order("id")
          .range(from, to) as unknown as Page,
    ),
    supabase
      .from("rewards")
      .select("id, title, cost, money_cents")
      .eq("space_id", family.spaceId)
      .is("deleted_at", null)
      .order("cost"),
    supabase.from("spaces").select("settings").eq("id", family.spaceId).single(),
  ]);
  if (items.error || rewards.error || space.error) throw new Error("kids_unavailable");

  const missions: Mission[] = items.data.map((row) => ({
    id: row.id,
    title: row.title,
    memberId: row.data.member_id,
    points: Number(row.data.points),
    recurrence: row.data.recurrence,
  }));

  let checks: MissionCheck[] = [];
  if (missions.length > 0) {
    // O que falta decidir, de qualquer época, e o que aconteceu nas últimas semanas.
    const since = new Date(`${today}T12:00:00Z`);
    since.setUTCDate(since.getUTCDate() - 14);
    const { data, error } = await supabase
      .from("mission_checks")
      .select("mission_id, period, status, granted, note, decided_at")
      .in("mission_id", missions.map((m) => m.id))
      .or(`status.eq.pending,period.eq.2000-01-01,period.gte.${since.toISOString().slice(0, 10)}`)
      .limit(1000);
    if (error) throw new Error("kids_unavailable");
    checks = data.map((row) => ({
      missionId: row.mission_id,
      period: row.period,
      status: row.status,
      granted: row.granted,
      note: row.note,
      decidedDay: row.decided_at ? todayInSaoPaulo(new Date(row.decided_at)) : null,
    }));
  }

  const ledger: LedgerEntry[] = ledgerRows.map((row) => ({
    id: row.id as string,
    memberId: row.member_id as string,
    delta: Number(row.delta),
    reason: row.reason as string,
    moneyCents: Number(row.money_cents),
    paidAt: row.paid_at as string | null,
    day: todayInSaoPaulo(new Date(row.created_at as string)),
  }));

  return {
    today,
    missions,
    checks,
    ledger,
    rewards: rewards.data.map(
      (r): Reward => ({ id: r.id, title: r.title, cost: r.cost, moneyCents: Number(r.money_cents) }),
    ),
    dailyCap: Number(space.data.settings?.daily_point_cap ?? DEFAULT_DAILY_POINT_CAP),
  };
}

/** Só o que a tela da criança mostra, quando quem está logado é o responsável. */
export function snapshotOf(
  kids: Awaited<ReturnType<typeof loadKids>>,
  child: { memberId: string; name: string },
): KidsSnapshot {
  const missions = kids.missions.filter((m) => m.memberId === child.memberId);
  const ids = new Set(missions.map((m) => m.id));
  return {
    childId: child.memberId,
    childName: child.name,
    today: kids.today,
    dailyCap: kids.dailyCap,
    balance: balanceOf(kids.ledger, child.memberId),
    earnedToday: earnedOn(kids.ledger, child.memberId, kids.today),
    missions,
    checks: kids.checks.filter((c) => ids.has(c.missionId)),
    rewards: kids.rewards.map(({ id, title, cost }) => ({ id, title, cost })),
  };
}

export const balanceOf = (ledger: LedgerEntry[], memberId: string) =>
  ledger.reduce((sum, e) => sum + (e.memberId === memberId ? e.delta : 0), 0);

export const earnedOn = (ledger: LedgerEntry[], memberId: string, day: string) =>
  ledger.reduce(
    (sum, e) => sum + (e.memberId === memberId && e.day === day && e.delta > 0 ? e.delta : 0),
    0,
  );
