import { describe, expect, it } from "vitest";
import { missionPeriod, missionsToday, olderPending, type Mission, type MissionCheck } from "./kids";

const mission = (id: string, recurrence: Mission["recurrence"]): Mission => ({
  id,
  memberId: "m",
  title: id,
  points: 5,
  recurrence,
});
const check = (missionId: string, period: string, extra: Partial<MissionCheck> = {}): MissionCheck => ({
  missionId,
  period,
  status: "pending",
  granted: 0,
  note: null,
  decidedDay: null,
  ...extra,
});

describe("missionPeriod", () => {
  it.each([
    ["daily", "2026-11-28", "2026-11-28"],
    ["weekly", "2026-11-23", "2026-11-23"], // segunda
    ["weekly", "2026-11-29", "2026-11-23"], // domingo
    ["weekly", "2027-01-01", "2026-12-28"],
    ["once", "2026-11-28", "2000-01-01"],
  ] as const)("%s em %s", (recurrence, today, period) => {
    expect(missionPeriod(recurrence, today)).toBe(period);
  });
});

describe("missões de hoje", () => {
  const missions = [mission("d", "daily"), mission("w", "weekly"), mission("o", "once")];

  it("a diária volta a fazer no dia seguinte, sem acumular; a semanal continua", () => {
    const checks = [
      check("d", "2026-11-27", { status: "approved", granted: 5, decidedDay: "2026-11-27" }),
      check("w", "2026-11-23", { status: "approved", granted: 5, decidedDay: "2026-11-24" }),
    ];
    expect(missionsToday(missions, checks, "2026-11-28").map((m) => m.state)).toEqual([
      "todo",
      "approved",
      "todo",
    ]);
  });

  it("a de uma vez só some no dia seguinte à aprovação", () => {
    const checks = [
      check("o", "2000-01-01", { status: "approved", granted: 5, decidedDay: "2026-11-27" }),
    ];
    expect(missionsToday(missions, checks, "2026-11-27")).toHaveLength(3);
    expect(missionsToday(missions, checks, "2026-11-28").map((m) => m.id)).toEqual(["d", "w"]);
  });

  it("marcada em outro período continua podendo ser aprovada", () => {
    const checks = [check("d", "2026-11-27"), check("w", "2026-11-23"), check("o", "2000-01-01")];
    expect(olderPending(missions, checks, "2026-11-28")).toMatchObject([
      { id: "d", period: "2026-11-27" },
    ]);
  });
});
