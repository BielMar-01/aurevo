import { describe, expect, it } from "vitest";
import { HABIT_ARTS, suggestArt } from "./art";
import type { Tracker } from "./habit";
import { applyOperations, operationSchema, type Operation, type TodayData } from "./sync";
import { addByDay, cumulative, forecast, monthlyStages, repeatPeriod, yearSummary } from "./tracker-year";

const BOOK: Tracker = { target: 156, unit: "capítulos", start: "2027-01-01", end: "2027-12-31", mode: "each" };

describe("etapas por mês", () => {
  it("divide a meta pelos meses e a soma fecha em 156", () => {
    const stages = monthlyStages(BOOK, {}, "2026-11-30");
    expect(stages).toHaveLength(12);
    expect(stages.reduce((total, s) => total + s.expected, 0)).toBe(156);
    expect(stages[0]).toMatchObject({ month: "2027-01", expected: 13, expectedSoFar: 0, state: "future" });
    expect(stages[1]!.expected).toBe(12);
  });

  it("mostra o feito de cada mês e, no atual, o esperado até hoje", () => {
    const byDay = { "2027-01-05": 14, "2027-02-10": 12, "2027-03-02": 5 };
    const stages = monthlyStages(BOOK, byDay, "2027-03-10");
    expect(stages.slice(0, 3).map((s) => [s.done, s.state])).toEqual([[14, "past"], [12, "past"], [5, "current"]]);
    expect(stages[2]!.expectedSoFar).toBeLessThan(stages[2]!.expected);
    expect(stages[2]!.expectedSoFar).toBe(4);
  });

  it("começa e termina no meio do mês", () => {
    const stages = monthlyStages({ ...BOOK, target: 10, start: "2027-01-20", end: "2027-02-08" }, { "2027-01-19": 9 }, "2027-01-25");
    expect(stages.map((s) => [s.month, s.expected, s.done])).toEqual([["2027-01", 6, 0], ["2027-02", 4, 0]]);
  });
});

describe("previsão", () => {
  it("diz quando termina, se for dentro do prazo", () => {
    // 31 feitos em 59 dias: faltam 125, mais 238 dias.
    expect(forecast(BOOK, 31, "2027-02-28")).toEqual({ kind: "finishes", day: "2027-10-24" });
  });

  it("ou até quanto chega no ritmo atual", () => {
    expect(forecast(BOOK, 20, "2027-03-31")).toEqual({ kind: "reaches", amount: 81 });
  });

  it("não chuta no começo, sem nada feito, cumprida ou encerrada", () => {
    expect(forecast(BOOK, 5, "2027-01-06")).toBeNull();
    expect(forecast(BOOK, 0, "2027-03-01")).toBeNull();
    expect(forecast(BOOK, 156, "2027-03-01")).toBeNull();
    expect(forecast(BOOK, 100, "2028-01-02")).toBeNull();
    expect(forecast(BOOK, 1, "2026-12-01")).toBeNull();
  });
});

describe("gráfico, resumo e repetição", () => {
  it("acumula por semana até hoje", () => {
    const points = cumulative(BOOK, { "2027-01-02": 2, "2027-01-09": 3 }, "2027-01-16");
    expect(points).toEqual([
      { day: "2027-01-07", total: 2 },
      { day: "2027-01-14", total: 5 },
      { day: "2027-01-16", total: 5 },
    ]);
    expect(cumulative(BOOK, {}, "2026-12-31")).toEqual([]);
  });

  it("soma o meu e o das outras pessoas", () => {
    expect(addByDay({ a: 1, b: 2 }, { b: 3, c: 4 })).toEqual({ a: 1, b: 5, c: 4 });
  });

  it("resume o ano", () => {
    const byDay = { "2026-12-31": 9, "2027-01-01": 2, "2027-01-02": 1, "2027-01-03": 1, "2027-02-10": 9 };
    expect(yearSummary(byDay, 2027)).toEqual({ total: 13, days: 4, bestMonth: "2027-02", longestRun: 3 });
    expect(yearSummary({}, 2027)).toEqual({ total: 0, days: 0, bestMonth: null, longestRun: 0 });
  });

  it("repete no ano seguinte, sem cair no passado, e acerta o 29 de fevereiro", () => {
    expect(repeatPeriod(BOOK, "2028-01-02")).toMatchObject({ start: "2028-01-01", end: "2028-12-31", target: 156 });
    expect(repeatPeriod(BOOK, "2027-06-01")).toMatchObject({ start: "2028-01-01" });
    expect(repeatPeriod(BOOK, "2030-05-01")).toMatchObject({ start: "2030-01-01", end: "2030-12-31" });
    expect(repeatPeriod({ ...BOOK, start: "2028-02-29", end: "2028-03-31" }, "2028-04-01")).toMatchObject({ start: "2029-02-28" });
  });
});

describe("galeria", () => {
  it("sugere pela palavra, sem acento, e não adivinha o que não conhece", () => {
    expect(suggestArt("Ler 1 capítulo")).toBe("book");
    expect(suggestArt("Beber ÁGUA")).toBe("water");
    expect(suggestArt("Estudar inglês")).toBe("language");
    expect(suggestArt("Valer a pena")).toBeNull();
    expect(HABIT_ARTS.length).toBeGreaterThanOrEqual(20);
  });
});

const ID = "00000000-0000-4000-8000-000000000001";
const OP = "00000000-0000-4000-8000-000000000002";
const base: TodayData = {
  tasks: [],
  habits: [{ id: ID, title: "Ler", days: [], amounts: {}, notes: {}, createdAt: "2027-01-01T12:00:00Z" }],
};
const check = (extra: object) => ({ id: OP, itemId: ID, type: "setCheck", day: "2027-01-02", checked: true, ...extra }) as Operation;

describe("anotação e imagem na fila", () => {
  it("guarda, mantém quando não vem, apaga com texto vazio e some ao desmarcar", () => {
    const noted = applyOperations(base, [check({ amount: 1, note: "Dom Casmurro, cap. 1" })]);
    expect(noted.habits[0]!.notes).toEqual({ "2027-01-02": "Dom Casmurro, cap. 1" });
    expect(applyOperations(noted, [check({ amount: 2 })]).habits[0]!.notes).toEqual(noted.habits[0]!.notes);
    expect(applyOperations(noted, [check({ amount: 2, note: "" })]).habits[0]!.notes).toEqual({});
    expect(applyOperations(noted, [check({ checked: false })]).habits[0]!.notes).toEqual({});
  });

  it("troca e tira a imagem", () => {
    const set = (art: string | null) => ({ id: OP, itemId: ID, type: "setImage", art }) as Operation;
    expect(applyOperations(base, [set("book")]).habits[0]!.image).toBe("art:book");
    expect(applyOperations(base, [set("book"), set(null)]).habits[0]!.image).toBeNull();
  });

  it("valida a ilustração, a anotação e a quantidade junto dela", () => {
    expect(operationSchema.safeParse({ id: OP, itemId: ID, type: "setImage", art: "book" }).success).toBe(true);
    expect(operationSchema.safeParse({ id: OP, itemId: ID, type: "setImage", art: "photo:x" }).success).toBe(false);
    expect(operationSchema.safeParse(check({ amount: 1, note: "x".repeat(201) })).success).toBe(false);
    expect(operationSchema.safeParse(check({ note: "sem quantidade" })).success).toBe(false);
  });
});
