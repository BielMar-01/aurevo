/** Modo Kids: períodos e estado das missões (RN-083 e RN-089). */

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
