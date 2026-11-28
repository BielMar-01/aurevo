import { describe, expect, it } from "vitest";
import { habitStreak } from "./habit";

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
