import { describe, expect, it } from "vitest";
import { formatBRL } from "./money";
import { budgetLines } from "./planning";

describe("formatBRL", () => {
  it.each([
    [0, "R$ 0,00"],
    [5, "R$ 0,05"],
    [140_000, "R$ 1.400,00"],
    [123_456_789, "R$ 1.234.567,89"],
    [-8_990, "-R$ 89,90"],
  ])("%i vira %s", (cents, expected) => {
    expect(formatBRL(cents)).toBe(expected);
  });
});

describe("orçamento por categoria", () => {
  it("ordena do mais apertado ao mais folgado e marca o que passou", () => {
    const lines = budgetLines(
      [
        { category: "Lazer", monthlyCents: 20000 },
        { category: "Mercado", monthlyCents: 80000 },
        { category: "Transporte", monthlyCents: 10000 },
        { category: "Sem valor", monthlyCents: 0 },
      ],
      new Map([["Mercado", 60000], ["Transporte", 12500], ["Lazer", 0], ["Sem valor", 5000]]),
    );
    expect(lines.map((l) => l.category)).toEqual(["Transporte", "Mercado", "Lazer"]);
    expect(lines[0]).toMatchObject({ over: true, leftCents: -2500, percent: 100 });
    expect(lines[1]).toMatchObject({ over: false, leftCents: 20000, percent: 75 });
    expect(lines[2]).toMatchObject({ spentCents: 0, percent: 0 });
  });

  it("estorno maior que o gasto não deixa o gasto negativo", () => {
    const [line] = budgetLines([{ category: "Mercado", monthlyCents: 1000 }], new Map([["Mercado", -300]]));
    expect(line).toMatchObject({ spentCents: 0, leftCents: 1000 });
  });
});
