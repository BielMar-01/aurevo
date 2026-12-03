import { describe, expect, it } from "vitest";
import { formatChange, formatMeasure, measureChange, measureSeries, parseMeasure } from "./measure";

describe("parseMeasure", () => {
  it.each([
    ["72,5", 725], ["72.5", 725], [" 72 ", 720], ["0,1", 1], ["1000", 10000], ["85", 850],
  ])("lê %s como %i", (text, expected) => expect(parseMeasure(text)).toBe(expected));

  it.each(["", "abc", "72,55", "-5", "0", "0,0", "1001", "1e3", "72,", ",5", "7 2"])("recusa %j", (text) =>
    expect(parseMeasure(text)).toBeNull());
});

describe("formatMeasure e formatChange", () => {
  it("mostra a unidade e só mostra a casa decimal quando existe", () => {
    expect(formatMeasure(725, "weight")).toBe("72,5 kg");
    expect(formatMeasure(720, "weight")).toBe("72 kg");
    expect(formatMeasure(855, "waist")).toBe("85,5 cm");
    expect(formatChange(-15, "weight")).toBe("−1,5 kg");
    expect(formatChange(20, "arm")).toBe("+2 cm");
    expect(formatChange(0, "arm")).toBe("sem mudança");
  });
});

describe("série e mudança", () => {
  const series = measureSeries([
    { day: "2026-11-20", valueX10: 730 },
    { day: "2026-10-01", valueX10: 760 },
    { day: "2026-12-01", valueX10: 715 },
    { day: "2026-12-01", valueX10: 710 },
  ]);

  it("ordena do mais antigo ao mais novo e fica com uma medida por dia", () => {
    expect(series.map((p) => p.day)).toEqual(["2026-10-01", "2026-11-20", "2026-12-01"]);
    expect(series.at(-1)!.valueX10).toBe(710);
  });

  it("compara a primeira com a última", () => {
    expect(measureChange(series)).toEqual({ from: 760, to: 710, deltaX10: -50, days: 61 });
  });

  it("num período, compara com a última antes dele, se houver", () => {
    expect(measureChange(series, "2026-11-25")).toEqual({ from: 730, to: 710, deltaX10: -20, days: 11 });
    expect(measureChange(series, "2026-12-01")).toEqual({ from: 730, to: 710, deltaX10: -20, days: 11 });
  });

  it("sem duas medidas não há o que comparar", () => {
    expect(measureChange([])).toBeNull();
    expect(measureChange([{ day: "2026-12-01", valueX10: 710 }])).toBeNull();
    expect(measureChange(series.slice(0, 1), "2026-09-01")).toBeNull();
  });
});
