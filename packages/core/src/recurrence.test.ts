import { describe, expect, it } from "vitest";
import { freeMoneyOverview } from "./overview";
import { simulatePurchase } from "./purchase";
import { nextMonthlyDay, occurrencesUntil } from "./recurrence";

describe("conta mensal", () => {
  it.each([
    ["2026-11-10", 10, "2026-12-10"],
    ["2026-12-05", 5, "2027-01-05"],
    ["2027-01-31", 31, "2027-02-28"],
    ["2027-02-28", 31, "2027-03-31"],
    ["2028-01-30", 30, "2028-02-29"],
  ])("depois de %s (dia %i) vem %s", (day, anchor, next) => {
    expect(nextMonthlyDay(day, anchor)).toBe(next);
  });

  it("conta todos os vencimentos em aberto até o fim do período", () => {
    expect(occurrencesUntil("2026-12-05", 5, "2026-11-30")).toBe(0);
    expect(occurrencesUntil("2026-11-30", 30, "2026-11-30")).toBe(1);
    expect(occurrencesUntil("2026-09-05", 5, "2026-11-30")).toBe(3);
    expect(occurrencesUntil("1900-01-01", 1, "2026-11-30")).toBe(120);
  });

  it("atraso de uma conta mensal não esconde os meses seguintes do dinheiro livre", () => {
    const pending = (repeatDay: number | null) =>
      freeMoneyOverview({
        today: "2026-11-10",
        accounts: [{ kind: "checking", balanceCents: 100_000 }],
        unpaidBills: [{ amountCents: 10_000, dueDay: "2026-10-05", repeatDay }],
        reservedForGoalsCents: 0,
        plannedExpensesCents: 0,
        fixedSafetyMarginCents: 0,
        incomes: [],
      }).freeCents;
    expect(pending(5)).toBe(80_000); // outubro e novembro
    expect(pending(null)).toBe(90_000);
  });
});

describe("simulatePurchase", () => {
  it("reproduz o exemplo do design: R$ 3.000 em 6x sobre R$ 1.400", () => {
    expect(simulatePurchase(140_000, 300_000, 6)).toEqual({
      installmentCents: 50_000,
      evenSplit: true,
      resultCents: 90_000,
      fits: true,
      totalCents: 300_000,
    });
  });

  it("à vista pesa o valor todo; sobrar zero ainda cabe", () => {
    expect(simulatePurchase(140_000, 140_000, 1).fits).toBe(true);
    expect(simulatePurchase(140_000, 140_001, 1)).toMatchObject({ fits: false, resultCents: -1 });
  });

  it("divisão que não é exata usa a maior parcela", () => {
    expect(simulatePurchase(0, 10_000, 3)).toMatchObject({
      installmentCents: 3_334,
      evenSplit: false,
    });
  });

  it("com dinheiro livre negativo nada cabe", () => {
    expect(simulatePurchase(-100, 100, 24).fits).toBe(false);
  });

  it.each([
    [0, 1],
    [100, 0],
    [100, 25],
    [100, 1.5],
  ])("recusa valor %i em %d parcelas", (total, n) => {
    expect(() => simulatePurchase(1_000, total, n)).toThrow(RangeError);
  });
});
