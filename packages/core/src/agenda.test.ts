import { describe, expect, it } from "vitest";
import { agendaByDay, cellOf, monthWeeks, overdueTasks, shiftMonthKey, upcomingDays } from "./agenda";
import type { Habit, Task, TodayData } from "./sync";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const task = (n: number, title: string, dueAt: string | null, more: Partial<Task> = {}): Task => ({
  id: id(n), title, dueAt, doneAt: null, createdAt: `2026-12-01T10:0${n % 10}:00Z`, ...more,
});
const habit = (n: number, title: string, end?: string): Habit => ({
  id: id(n), title, createdAt: "2026-12-01T00:00:00Z", days: [],
  ...(end ? { tracker: { target: 10, start: "2026-01-01", end, mode: "each" as const } } : {}),
});

const data: TodayData = {
  tasks: [
    task(1, "Reunião", "2026-12-10T17:00:00Z", { time: "14:00" }),
    task(2, "Dentista", "2026-12-10T12:00:00Z", { time: "09:00" }),
    task(3, "Comprar presente", "2026-12-10T15:00:00Z"),
    task(4, "Pagar boleto", "2026-12-03T15:00:00Z"),
    task(5, "Feita ontem", "2026-12-04T15:00:00Z", { doneAt: "2026-12-04T18:00:00Z" }),
    task(6, "Sem data", null),
    task(7, "Aniversário da Ana", "2026-12-25T15:00:00Z"),
  ],
  habits: [habit(10, "Ler 1 capítulo", "2026-12-31"), habit(11, "Beber água")],
};

describe("agenda por dia", () => {
  const days = agendaByDay(data);

  it("agrupa pelo dia de Brasília e ordena pelo horário, com os sem horário no fim", () => {
    expect(days.get("2026-12-10")!.tasks.map((t) => t.title)).toEqual(["Dentista", "Reunião", "Comprar presente"]);
    expect(days.has("2026-12-02")).toBe(false);
    // Às 02h de Brasília ainda é o dia anterior em UTC.
    const late = agendaByDay({ tasks: [task(8, "Madrugada", "2026-12-11T02:00:00Z")], habits: [] });
    expect([...late.keys()]).toEqual(["2026-12-10"]);
  });

  it("tarefa sem data não entra, e o fim de uma meta marca o dia", () => {
    expect([...days.values()].flatMap((d) => d.tasks).some((t) => t.title === "Sem data")).toBe(false);
    expect(days.get("2026-12-31")!.goals.map((g) => g.title)).toEqual(["Ler 1 capítulo"]);
  });

  it("as atrasadas são as abertas com dia anterior a hoje, da mais antiga para a mais nova", () => {
    expect(overdueTasks(data, "2026-12-10").map((t) => t.title)).toEqual(["Pagar boleto"]);
    expect(overdueTasks(data, "2026-12-05").map((t) => t.title)).toEqual(["Pagar boleto"]);
    expect(overdueTasks(data, "2026-12-03")).toEqual([]);
  });

  it("os próximos dias vão de hoje até o limite, em ordem", () => {
    expect(upcomingDays(data, "2026-12-10", 15).map((d) => d.day)).toEqual(["2026-12-10", "2026-12-25"]);
    expect(upcomingDays(data, "2026-12-10", 30).map((d) => d.day)).toEqual(["2026-12-10", "2026-12-25", "2026-12-31"]);
    expect(upcomingDays(data, "2026-12-11", 5)).toEqual([]);
  });

  it("conta o que cada dia tem para a grade", () => {
    expect(cellOf(days, "2026-12-10")).toEqual({ day: "2026-12-10", open: 3, done: 0, goals: 0 });
    expect(cellOf(days, "2026-12-04")).toEqual({ day: "2026-12-04", open: 0, done: 1, goals: 0 });
    expect(cellOf(days, "2026-12-31")).toEqual({ day: "2026-12-31", open: 0, done: 0, goals: 1 });
    expect(cellOf(days, "2026-12-20")).toEqual({ day: "2026-12-20", open: 0, done: 0, goals: 0 });
  });
});

describe("o mês", () => {
  it("começa no dia da semana certo, em semanas de domingo a sábado", () => {
    // 1º de dezembro de 2026 é terça-feira.
    const weeks = monthWeeks("2026-12");
    expect(weeks[0]).toEqual([null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.at(-1)!.at(-1)).toBeNull();
  });

  it("fevereiro de ano bissexto e mês que começa no domingo", () => {
    expect(monthWeeks("2028-02").flat().filter(Boolean)).toHaveLength(29);
    // 1º de fevereiro de 2026 é domingo: sem vazios no começo.
    expect(monthWeeks("2026-02")[0]![0]).toBe("2026-02-01");
    expect(monthWeeks("2026-02")).toHaveLength(4);
  });

  it("anda de mês em mês, virando o ano", () => {
    expect(shiftMonthKey("2026-12", 1)).toBe("2027-01");
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12");
    expect(shiftMonthKey("2026-06", 0)).toBe("2026-06");
    expect(shiftMonthKey("2026-12", 25)).toBe("2029-01");
  });
});
