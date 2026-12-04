import { describe, expect, it } from "vitest";
import { formatHealth, healthAverage, isHealthValue, healthDays, parseSleep } from "./health";

describe("saúde leve", () => {
  it("lê o sono em horas com uma casa", () => {
    expect(parseSleep("7,5")).toBe(75);
    expect(parseSleep("8")).toBe(80);
    expect(parseSleep(" 6.5 ")).toBe(65);
    expect(parseSleep("0,4")).toBeNull();
    expect(parseSleep("25")).toBeNull();
    expect(parseSleep("7,55")).toBeNull();
    expect(parseSleep("abc")).toBeNull();
  });
  it("valida a faixa de cada tipo", () => {
    expect(isHealthValue("water", 0)).toBe(true);
    expect(isHealthValue("water", 41)).toBe(false);
    expect(isHealthValue("mood", 5)).toBe(true);
    expect(isHealthValue("mood", 0)).toBe(false);
    expect(isHealthValue("sleep", 7.5)).toBe(false);
  });
  it("escreve o valor por extenso", () => {
    expect(formatHealth("water", 1)).toBe("1 copo");
    expect(formatHealth("water", 8)).toBe("8 copos");
    expect(formatHealth("sleep", 75)).toBe("7,5 h");
    expect(formatHealth("sleep", 80)).toBe("8 h");
    expect(formatHealth("mood", 4)).toBe("Bem");
  });
  it("monta os últimos dias e a média só dos dias com registro", () => {
    const points = [
      { day: "2026-12-01", value: 6 },
      { day: "2026-12-03", value: 8 },
    ];
    const days = healthDays(points, "2026-12-03", 3);
    expect(days.map((d) => d.day)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(days.map((d) => d.value)).toEqual([6, null, 8]);
    expect(healthAverage(points, "2026-12-03", 7)).toBe(7);
    expect(healthAverage([], "2026-12-03", 7)).toBeNull();
    expect(healthAverage([{ day: "2026-11-01", value: 5 }], "2026-12-03", 7)).toBeNull();
  });
});
