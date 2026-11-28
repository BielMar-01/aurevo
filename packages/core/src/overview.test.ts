import { describe, expect, it } from "vitest";
import { parseBRL } from "./money-input";
import { averageMonthlyIncome, endOfMonth, freeMoneyOverview, startOfMonth } from "./overview";

describe("parseBRL", () => {
  it.each([
    ["1.400,00", 140_000],
    ["R$ 89,90", 8_990],
    ["89.90", 8_990],
    ["1400", 140_000],
    ["1.400", 140_000],
    ["0,5", 50],
    ["-250,75", -25_075],
    ["-0", 0],
    ["1.234.567,89", 123_456_789],
  ])("lê %j", (text, cents) => {
    expect(parseBRL(text)).toBe(cents);
  });

  it.each(["", "abc", "1,400.00", "1.4", "10,999", "1..000", "12.34.56", "2000000000"])(
    "recusa %j",
    (text) => expect(parseBRL(text)).toBeNull(),
  );
});

describe("meses", () => {
  it("acha o fim e o começo, atravessando o ano", () => {
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(endOfMonth("2026-12-01")).toBe("2026-12-31");
    expect(startOfMonth("2026-02-20", 3)).toBe("2025-11-01");
  });

  it("média só dos 3 meses completos que têm receita", () => {
    const incomes = [
      { day: "2026-07-05", amountCents: 999_999 }, // fora da janela
      { day: "2026-09-05", amountCents: 400_000 },
      { day: "2026-10-05", amountCents: 500_000 },
      { day: "2026-10-20", amountCents: 100_000 },
      { day: "2026-11-05", amountCents: 999_999 }, // mês atual
    ];
    expect(averageMonthlyIncome(incomes, "2026-11-27")).toBe(500_000);
    expect(averageMonthlyIncome([], "2026-11-27")).toBe(0);
  });
});

describe("freeMoneyOverview", () => {
  const base = {
    today: "2026-11-10",
    accounts: [
      { kind: "checking" as const, balanceCents: 450_000 },
      { kind: "wallet" as const, balanceCents: 50_000 },
      { kind: "savings" as const, balanceCents: 900_000 },
      { kind: "credit_card" as const, balanceCents: -100_000 },
      { kind: "credit_card" as const, balanceCents: 20_000 },
    ],
    unpaidBills: [
      { amountCents: 20_000, dueDay: "2026-10-30" }, // atrasada
      { amountCents: 100_000, dueDay: "2026-11-30" },
      { amountCents: 777_000, dueDay: "2026-12-01" }, // mês que vem
    ],
    reservedForGoalsCents: 50_000,
    plannedExpensesCents: 60_000,
    fixedSafetyMarginCents: 30_000,
    incomes: [],
  };

  it("reproduz o exemplo do documento mestre a partir dos cadastros", () => {
    const result = freeMoneyOverview(base);
    expect(result.freeCents).toBe(140_000);
    expect(result.until).toBe("2026-11-30");
  });

  it("usa 5% da renda média quando é maior que a margem fixa", () => {
    const result = freeMoneyOverview({
      ...base,
      incomes: [{ day: "2026-10-05", amountCents: 1_000_000 }],
    });
    expect(result.freeCents).toBe(120_000);
  });
});
