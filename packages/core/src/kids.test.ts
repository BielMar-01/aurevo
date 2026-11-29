import { describe, expect, it } from "vitest";
import {
  applyKidsOperations,
  missionPeriod,
  missionsToday,
  olderPending,
  type KidsOperation,
  type Mission,
  type MissionCheck,
} from "./kids";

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

describe("fila do Modo Kids sem internet", () => {
  const missions: Mission[] = [
    { id: "d", memberId: "c", title: "Diária", points: 5, recurrence: "daily" },
    { id: "w", memberId: "c", title: "Semanal", points: 5, recurrence: "weekly" },
  ];
  const op = (missionId: string, done: boolean, day = "2026-12-02"): KidsOperation => ({
    id: `${missionId}-${day}-${done}`, missionId, done, day, markedAt: `${day}T12:00:00Z`,
  });
  const entry = (missionId: string, period: string, status: MissionCheck["status"]): MissionCheck => ({
    missionId, period, status, granted: 0, note: status === "returned" ? "de novo" : null, decidedDay: null,
  });

  it("marca no período do dia em que a criança tocou", () => {
    expect(applyKidsOperations([], missions, [op("d", true), op("w", true)])).toEqual([
      entry("d", "2026-12-02", "pending"),
      entry("w", "2026-11-30", "pending"),
    ]);
    const nextDay = missionsToday(missions, applyKidsOperations([], missions, [op("d", true)]), "2026-12-03");
    expect(nextDay[0]!.state).toBe("todo");
  });

  it("desmarcar só tira o que ainda espera resposta", () => {
    expect(applyKidsOperations([], missions, [op("d", true), op("d", false)])).toEqual([]);
    const approved = [entry("d", "2026-12-02", "approved")];
    expect(applyKidsOperations(approved, missions, [op("d", false), op("d", true)])).toEqual(approved);
  });

  it("marcar de novo o que voltou limpa o recado; missão que sumiu é ignorada", () => {
    const returned = [entry("d", "2026-12-02", "returned")];
    expect(applyKidsOperations(returned, missions, [op("d", true), op("x", true)])).toEqual([
      entry("d", "2026-12-02", "pending"),
    ]);
  });
});
