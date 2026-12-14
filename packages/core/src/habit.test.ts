import { describe, expect, it } from "vitest";
import { daysCount, habitStreak, isHabitDay, isPaused } from "./habit";

const TODAY = "2026-03-02";

describe("habitStreak", () => {
  it("é zero sem nenhum dia marcado", () => {
    expect(habitStreak([], TODAY)).toBe(0);
  });

  it("conta dias seguidos atravessando o mês, em qualquer ordem", () => {
    expect(habitStreak(["2026-02-28", TODAY, "2026-03-01"], TODAY)).toBe(3);
  });

  it("mantém a sequência enquanto hoje ainda não foi marcado", () => {
    expect(habitStreak(["2026-02-28", "2026-03-01"], TODAY)).toBe(2);
  });

  it("reinicia depois de um dia sem marcar", () => {
    expect(habitStreak(["2026-02-27", "2026-02-28"], TODAY)).toBe(0);
    expect(habitStreak(["2026-02-28", TODAY], TODAY)).toBe(1);
  });
});

describe("pausa do hábito", () => {
  const pause = { from: "2026-02-20", to: "2026-02-27" };

  it("a sequência continua depois da pausa, sem contar os dias pausados", () => {
    // Marcou até 19/02, pausou de 20 a 27, voltou em 28/02.
    const days = ["2026-02-18", "2026-02-19", "2026-02-28", "2026-03-01", TODAY];
    expect(habitStreak(days, TODAY)).toBe(3);
    expect(habitStreak(days, TODAY, { pause })).toBe(5);
  });

  it("durante a pausa a sequência de antes se mantém", () => {
    expect(habitStreak(["2026-02-18", "2026-02-19"], "2026-02-24", { pause })).toBe(2);
    expect(habitStreak(["2026-02-18", "2026-02-19"], "2026-02-24")).toBe(0);
  });

  it("o dia pausado não vale como dia do hábito", () => {
    expect(isHabitDay("2026-02-22", { pause })).toBe(false);
    expect(isHabitDay("2026-02-28", { pause })).toBe(true);
    expect(isPaused("2026-02-20", pause)).toBe(true);
    expect(isPaused("2026-02-19", pause)).toBe(false);
    expect(isPaused("2026-02-19", null)).toBe(false);
  });

  it("com vezes por semana, a semana inteira pausada não conta nem quebra", () => {
    // Semanas (segunda a domingo): 09/02, 16/02 (cheia de pausa de 16 a 22) e 23/02.
    const week = { timesPerWeek: 2, pause: { from: "2026-02-16", to: "2026-02-22" } };
    const days = ["2026-02-09", "2026-02-10", "2026-02-23", "2026-02-24"];
    expect(habitStreak(days, "2026-02-25", week)).toBe(2);
    expect(habitStreak(days, "2026-02-25", { timesPerWeek: 2 })).toBe(1);
  });

  it("com vezes por semana, uma pausa parcial reduz a meta ao que cabia na semana", () => {
    // Só sobra a sexta, sábado e domingo livres: a meta de 4 vira 3 e marcar os 3 cumpre.
    const goal = { timesPerWeek: 4, pause: { from: "2026-02-16", to: "2026-02-19" } };
    expect(habitStreak(["2026-02-20", "2026-02-21", "2026-02-22"], "2026-02-23", goal)).toBe(1);
    expect(habitStreak(["2026-02-20", "2026-02-21"], "2026-02-23", goal)).toBe(0);
  });
});


describe("daysCount", () => {
  it("conta os dias feitos contra todos os dias do período", () => {
    const checked = ["2026-03-01", "2026-03-02", "2026-03-02", "2026-02-27"];
    expect(daysCount(checked, "2026-03-01", "2026-03-07")).toEqual({ done: 2, goal: 7 });
  });

  it("só os dias da semana escolhidos entram na meta", () => {
    // 2026-03-02 é segunda-feira: de segunda a domingo há uma segunda e uma quarta.
    expect(daysCount([], "2026-03-02", "2026-03-08", { weekdays: [1, 3] })).toEqual({ done: 0, goal: 2 });
  });

  it("com vezes por semana, a meta é o menor entre as vezes e os dias da semana dentro do período", () => {
    expect(daysCount([], "2026-03-02", "2026-03-15", { timesPerWeek: 3 }).goal).toBe(6);
    // Período curto: só 2 dias da semana cabem, então a meta é 2.
    expect(daysCount([], "2026-03-02", "2026-03-03", { timesPerWeek: 3 }).goal).toBe(2);
  });

  it("dias em pausa não entram na meta", () => {
    const pause = { from: "2026-03-03", to: "2026-03-05" };
    expect(daysCount([], "2026-03-02", "2026-03-08", { pause }).goal).toBe(4);
    expect(daysCount([], "2026-03-02", "2026-03-08", { timesPerWeek: 7, pause }).goal).toBe(4);
  });

  it("período invertido é zero", () => {
    expect(daysCount(["2026-03-02"], "2026-03-05", "2026-03-01")).toEqual({ done: 0, goal: 0 });
  });
});
