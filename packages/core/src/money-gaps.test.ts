import { describe, expect, it } from "vitest";
import { cardInvoices, invoiceForecast, lastClosing, nextClosing } from "./cards";
import { billCount, freeMoneyOverview } from "./overview";
import { goalReserveCents } from "./planning";
import { installmentWithInterest, purchaseOutlook, simulatePurchase } from "./purchase";
import { billDaysUntil, describeBillRule, nextBillDay } from "./recurrence";
import { monthSummary } from "./summary";

describe("fechamento até o dia 31", () => {
  it.each([
    ["2026-02-28", 31, "2026-01-31", "2026-02-28"],
    ["2026-03-01", 31, "2026-02-28", "2026-03-31"],
    ["2026-04-30", 30, "2026-03-30", "2026-04-30"],
    ["2026-05-01", 30, "2026-04-30", "2026-05-30"],
    ["2028-02-29", 29, "2028-01-29", "2028-02-29"],
    ["2027-01-05", 31, "2026-12-31", "2027-01-31"],
  ])("em %s com fechamento %i", (today, day, last, next) => {
    expect(lastClosing(today, day)).toBe(last);
    expect(nextClosing(today, day)).toBe(next);
  });

  it("prevê o que já está comprometido em cada fatura seguinte", () => {
    const charges = [
      { day: "2026-11-20", cents: 100 }, // fatura aberta: não entra
      { day: "2026-12-20", cents: 300 },
      { day: "2026-12-02", cents: 200 },
      { day: "2027-01-20", cents: 400 },
    ];
    const input = { today: "2026-11-29", closingDay: 1, dueDay: 10, charges };
    expect(invoiceForecast({ ...input, closingDay: 28, today: "2026-11-20" })).toEqual([
      { closesOn: "2026-12-28", dueDay: "2027-01-10", cents: 500 },
      { closesOn: "2027-01-28", dueDay: "2027-02-10", cents: 400 },
    ]);
    expect(cardInvoices({ ...input, closingDay: 28, today: "2026-11-20", owedCents: 1000 }).laterCents).toBe(900);
  });
});

describe("contas que se repetem", () => {
  it.each([
    ["2026-11-10", { repeat: "weekly" }, "2026-11-17"],
    ["2026-11-10", { repeat: "weekly", every: 2 }, "2026-11-24"],
    ["2026-01-31", { repeat: "monthly" }, "2026-02-28"],
    ["2026-11-30", { repeat: "monthly", every: 3 }, "2027-02-28"],
    ["2028-02-29", { repeat: "yearly" }, "2029-02-28"],
    ["2026-11-10", { repeat: "monthly", until: "2026-12-10" }, "2026-12-10"],
    ["2026-12-10", { repeat: "monthly", until: "2026-12-31" }, null],
  ] as const)("%s %j → %s", (due, rule, next) => {
    expect(nextBillDay(due, rule, Number(due.slice(8)))).toBe(next);
  });

  it("conta os vencimentos do período, inclusive os atrasados e até o fim da regra", () => {
    expect(billDaysUntil("2026-11-03", { repeat: "weekly" }, 3, "2026-11-30")).toHaveLength(4);
    expect(billDaysUntil("2026-11-03", { repeat: "weekly", until: "2026-11-12" }, 3, "2026-11-30")).toHaveLength(2);
    expect(billDaysUntil("2026-11-03", null, 3, "2026-11-30")).toEqual(["2026-11-03"]);
    expect(billCount({ dueDay: "2026-09-05", repeatDay: 5 }, "2026-11-30")).toBe(3);
    expect(billCount({ dueDay: "2026-11-03", rule: { repeat: "weekly" } }, "2026-11-30")).toBe(4);
  });

  it("uma conta semanal pesa todas as vezes no dinheiro livre", () => {
    const free = freeMoneyOverview({
      today: "2026-11-01",
      accounts: [{ kind: "checking", balanceCents: 100_000 }],
      unpaidBills: [{ amountCents: 10_000, dueDay: "2026-11-03", rule: { repeat: "weekly" } }],
      reservedForGoalsCents: 0,
      plannedExpensesCents: 0,
      fixedSafetyMarginCents: 0,
      incomes: [],
    }).freeCents;
    expect(free).toBe(60_000);
  });

  it("descreve a regra", () => {
    expect(describeBillRule({ repeat: "yearly" })).toBe("Todo ano");
    expect(describeBillRule({ repeat: "weekly", every: 2, until: "2027-01-02" })).toBe("A cada 2 semanas até 02/01/2027");
  });
});

describe("estorno e retirada", () => {
  it("o estorno abate o gasto e a categoria, sem virar receita", () => {
    expect(
      monthSummary([
        { kind: "expense", amountCents: -10_000, category: "Compras" },
        { kind: "reimbursement", amountCents: 10_000, category: "Compras", isRefund: true },
        { kind: "expense", amountCents: -5_000, category: "Lazer" },
        { kind: "reimbursement", amountCents: 2_000, category: "Lazer", isRefund: true },
        { kind: "reimbursement", amountCents: 7_000, category: null },
      ]),
    ).toEqual({
      incomeCents: 0,
      expenseCents: 3_000,
      resultCents: -3_000,
      byCategory: [{ category: "Lazer", cents: 3_000 }],
    });
  });

  it("retirar da meta não faz o mês reservar mais que o planejado", () => {
    const goal = { targetCents: 100_000, savedCents: 10_000, monthlyCents: 5_000, monthCents: -8_000, deadline: null };
    expect(goalReserveCents(goal)).toBe(5_000);
  });
});

describe("Posso comprar? com juros e meses seguintes", () => {
  it("calcula a parcela com juros e mostra o total pago", () => {
    expect(installmentWithInterest(100_000, 10, 0)).toBe(10_000);
    expect(installmentWithInterest(100_000, 10, 2)).toBe(11_133);
    expect(simulatePurchase(50_000, 100_000, 10, 2)).toMatchObject({ installmentCents: 11_133, totalCents: 111_330 });
    // À vista não tem juros.
    expect(simulatePurchase(200_000, 100_000, 1, 2)).toMatchObject({ installmentCents: 100_000, totalCents: 100_000 });
    expect(() => simulatePurchase(0, 100, 2, -1)).toThrow(RangeError);
    expect(() => simulatePurchase(0, 100, 2, 31)).toThrow(RangeError);
  });

  it("a nova parcela só pesa enquanto durar", () => {
    const months = ["2026-12-01", "2027-01-01", "2027-02-01"].map((month) => ({ month, committedCents: 30_000 }));
    expect(purchaseOutlook(100_000, months, 20_000, 3).map((m) => m.leftCents)).toEqual([50_000, 50_000, 70_000]);
  });
});
