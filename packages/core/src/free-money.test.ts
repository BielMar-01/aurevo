import { describe, expect, it } from "vitest";
import { calculateFreeMoney, safetyMarginCents } from "./free-money";

// Exemplo da seção 5.1 do documento mestre.
const example = {
  balanceCents: 500_000,
  pendingBillsCents: 120_000,
  cardInvoiceCents: 100_000,
  reservedForGoalsCents: 50_000,
  plannedExpensesCents: 60_000,
  safetyMarginCents: 30_000,
};

describe("calculateFreeMoney", () => {
  it("reproduz o exemplo do documento mestre", () => {
    const result = calculateFreeMoney(example);
    expect(result.freeCents).toBe(140_000);
    expect(result.shortfallCents).toBe(0);
  });

  it("explica o resultado: a soma das linhas é o valor livre", () => {
    const { lines, freeCents } = calculateFreeMoney(example);
    expect(lines).toHaveLength(6);
    expect(lines.reduce((sum, l) => sum + l.amountCents, 0)).toBe(freeCents);
  });

  it("informa quanto falta quando o livre é negativo", () => {
    const result = calculateFreeMoney({ ...example, balanceCents: 300_000 });
    expect(result.freeCents).toBe(-60_000);
    expect(result.shortfallCents).toBe(60_000);
  });

  it("recusa centavos fracionados e dedução negativa", () => {
    expect(() => calculateFreeMoney({ ...example, balanceCents: 10.5 })).toThrow(RangeError);
    expect(() => calculateFreeMoney({ ...example, cardInvoiceCents: -1 })).toThrow(RangeError);
  });
});

describe("safetyMarginCents", () => {
  it("usa o maior entre o fixo e 5% da renda", () => {
    expect(safetyMarginCents(30_000, 400_000)).toBe(30_000);
    expect(safetyMarginCents(30_000, 1_000_000)).toBe(50_000);
  });
});
