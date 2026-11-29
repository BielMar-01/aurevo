/** Modo Kids: períodos e estado das missões (RN-083 e RN-089). */
import { z } from "zod";

export const MISSION_RECURRENCES = {
  daily: "Todo dia",
  weekly: "Toda semana",
  once: "Uma vez",
} as const;

export type MissionRecurrence = keyof typeof MISSION_RECURRENCES;

/** Teto de pontos por dia quando a Família não define outro (RN-085). */
export const DEFAULT_DAILY_POINT_CAP = 30;

const ONCE = "2000-01-01";

/** O período em que a missão vale. O banco repete esta regra em mission_period. */
export function missionPeriod(recurrence: MissionRecurrence, today: string): string {
  if (recurrence === "once") return ONCE;
  if (recurrence === "daily") return today;
  const date = new Date(`${today}T12:00:00Z`);
  // Semana começando na segunda-feira.
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export interface Mission {
  id: string;
  memberId: string;
  title: string;
  /** 0 numa obrigação (RN-082). */
  points: number;
  recurrence: MissionRecurrence;
}

export interface MissionCheck {
  missionId: string;
  period: string;
  status: "pending" | "approved" | "returned";
  granted: number;
  note: string | null;
  /** Dia (São Paulo) em que foi aprovada ou devolvida. */
  decidedDay: string | null;
}

export type MissionState = "todo" | "pending" | "approved" | "returned";

export interface MissionToday extends Mission {
  state: MissionState;
  granted: number;
  note: string | null;
}

/** O que vale hoje. Missão de uma vez só some no dia seguinte à aprovação. */
export function missionsToday(
  missions: Mission[],
  checks: MissionCheck[],
  today: string,
): MissionToday[] {
  return missions.flatMap((mission) => {
    const period = missionPeriod(mission.recurrence, today);
    const check = checks.find((c) => c.missionId === mission.id && c.period === period);
    if (
      mission.recurrence === "once" &&
      check?.status === "approved" &&
      check.decidedDay !== today
    ) {
      return [];
    }
    return [
      {
        ...mission,
        state: check?.status ?? "todo",
        granted: check?.granted ?? 0,
        note: check?.note ?? null,
      },
    ];
  });
}

/** Marcadas em períodos que já passaram: o responsável ainda pode aprovar. */
export function olderPending(missions: Mission[], checks: MissionCheck[], today: string) {
  return checks.flatMap((check) => {
    const mission = missions.find((m) => m.id === check.missionId);
    return mission &&
      check.status === "pending" &&
      check.period !== missionPeriod(mission.recurrence, today)
      ? [{ ...mission, period: check.period }]
      : [];
  });
}

/** O que a tela da criança mostra. Vem do servidor e fica guardado no aparelho. */
export interface KidsSnapshot {
  childId: string;
  childName: string;
  /** Dia (São Paulo) em que foi lido: os pontos de hoje só valem nele. */
  today: string;
  dailyCap: number;
  balance: number;
  earnedToday: number;
  missions: Mission[];
  checks: MissionCheck[];
  rewards: { id: string; title: string; cost: number }[];
}

export const kidsOperationSchema = z.object({
  id: z.uuid(),
  missionId: z.uuid(),
  done: z.boolean(),
  /** Dia em que a criança tocou: a marcação vale para aquele período. */
  day: z.iso.date(),
  markedAt: z.iso.datetime(),
});

/** Uma marcação feita no aparelho, esperando ser enviada (RN-102). */
export type KidsOperation = z.infer<typeof kidsOperationSchema>;

export const kidsSyncSchema = z.object({
  childId: z.uuid(),
  operations: z.array(kidsOperationSchema).max(50),
});

/** Resposta de /api/kids. "device" é o aparelho da própria criança, sem conta. */
export interface KidsResponse {
  mode: "guardian" | "device";
  snapshot: KidsSnapshot;
  /** Marcações que o servidor já resolveu, aceitas ou recusadas. */
  handled: string[];
  rejected: number;
}

/** Quantos dias uma marcação pode esperar para ser enviada. O banco repete este limite. */
export const KIDS_QUEUE_DAYS = 7;

/** Como a tela fica com o que ainda não foi enviado. O banco repete esta regra em kid_submit. */
export function applyKidsOperations(
  checks: MissionCheck[],
  missions: Mission[],
  operations: KidsOperation[],
): MissionCheck[] {
  let result = checks;
  for (const op of operations) {
    const mission = missions.find((m) => m.id === op.missionId);
    if (!mission) continue;
    const period = missionPeriod(mission.recurrence, op.day);
    const current = result.find((c) => c.missionId === op.missionId && c.period === period);
    const others = result.filter((c) => c !== current);
    if (op.done && (!current || current.status === "returned")) {
      result = [
        ...others,
        { missionId: op.missionId, period, status: "pending", granted: 0, note: null, decidedDay: null },
      ];
    } else if (!op.done && current?.status === "pending") {
      result = others;
    }
  }
  return result;
}
