import { describe, expect, it } from "vitest";
import { buildAlerts, type AlertInput } from "./alerts";
import { cardInvoices, dueAfter, lastClosing, nextClosing } from "./cards";
import {
  effectiveCategories,
  goalPercent,
  goalReserveCents,
  isGoalLate,
  monthsToGoal,
  plannedRemainingCents,
  type Goal,
} from "./planning";
import { monthSummary } from "./summary";

describe("datas da fatura", () => {
  it.each([
    ["2026-11-10", 20, "2026-10-20", "2026-11-20"],
    ["2026-11-20", 20, "2026-10-20", "2026-11-20"],
    ["2026-11-21", 20, "2026-11-20", "2026-12-20"],
    ["2026-01-05", 28, "2025-12-28", "2026-01-28"],
  ])("em %s com fechamento no dia %i", (today, day, last, next) => {
    expect(lastClosing(today, day)).toBe(last);
    expect(nextClosing(today, day)).toBe(next);
  });

  it.each([
    ["2026-11-20", 27, "2026-11-27"],
    ["2026-11-20", 5, "2026-12-05"],
    ["2026-01-28", 31, "2026-01-31"],
    ["2026-02-28", 31, "2026-03-31"],
    ["2026-12-20", 10, "2027-01-10"],
  ])("fechada em %s com vencimento no dia %i vence em %s", (closing, due, expected) => {
    expect(dueAfter(closing, due)).toBe(expected);
  });
});

describe("cardInvoices", () => {
  const base = {
    today: "2026-11-25",
    closingDay: 20,
    dueDay: 28,
    owedCents: 100_000,
    charges: [
      { day: "2026-11-22", cents: 10_000 }, // fatura aberta
      { day: "2026-12-22", cents: 30_000 }, // parcela futura
      { day: "2027-01-22", cents: 30_000 }, // parcela futura
    ],
  };

  it("separa fechada, aberta e parcelas futuras, somando o total devido", () => {
    expect(cardInvoices(base)).toEqual({
      closedCents: 30_000,
      closedDueDay: "2026-11-28",
      overdue: false,
      openCents: 10_000,
      closesOn: "2026-12-20",
      laterCents: 60_000,
    });
  });

  it("fechada passa a atrasada depois do vencimento", () => {
    expect(cardInvoices({ ...base, today: "2026-11-29" }).overdue).toBe(true);
  });

  it("pagamento abate primeiro a fatura fechada, depois a aberta", () => {
    const result = cardInvoices({ ...base, owedCents: 65_000 });
    expect(result).toMatchObject({ closedCents: 0, openCents: 5_000, laterCents: 60_000 });
    expect(result.closedDueDay).toBeNull();
  });

  it("crédito a favor não vira fatura", () => {
    expect(cardInvoices({ ...base, owedCents: -500, charges: [] })).toMatchObject({
      closedCents: 0,
      openCents: 0,
      laterCents: 0,
    });
  });
});

describe("metas", () => {
  const goal: Goal = {
    targetCents: 100_000,
    savedCents: 20_000,
    monthlyCents: 10_000,
    monthCents: 0,
    deadline: null,
  };

  it("aportar reduz o reservado na mesma medida (RN-075)", () => {
    expect(goalReserveCents(goal)).toBe(10_000);
    expect(goalReserveCents({ ...goal, savedCents: 24_000, monthCents: 4_000 })).toBe(6_000);
    expect(goalReserveCents({ ...goal, savedCents: 45_000, monthCents: 25_000 })).toBe(0);
  });

  it("não reserva mais do que falta", () => {
    expect(goalReserveCents({ ...goal, savedCents: 97_000 })).toBe(3_000);
    expect(goalReserveCents({ ...goal, savedCents: 150_000 })).toBe(0);
  });

  it("estima os meses (RN-074) e a porcentagem", () => {
    expect(monthsToGoal(goal)).toBe(8);
    expect(monthsToGoal({ ...goal, monthlyCents: 0 })).toBeNull();
    expect(monthsToGoal({ ...goal, savedCents: 100_000 })).toBe(0);
    expect(goalPercent({ ...goal, savedCents: 99_999 })).toBe(99);
    expect(goalPercent({ ...goal, savedCents: 300_000 })).toBe(100);
  });

  it("atrasada quando o ritmo não alcança o prazo", () => {
    // Faltam 8 aportes; de novembro/2026 a junho/2027 são 8, contando novembro.
    expect(isGoalLate({ ...goal, deadline: "2027-06-30" }, "2026-11-10")).toBe(false);
    expect(isGoalLate({ ...goal, deadline: "2027-05-31" }, "2026-11-10")).toBe(true);
    expect(isGoalLate({ ...goal, deadline: "2026-11-09" }, "2026-11-10")).toBe(true);
    expect(isGoalLate({ ...goal, monthlyCents: 0, deadline: "2030-01-01" }, "2026-11-10")).toBe(true);
    expect(isGoalLate({ ...goal, savedCents: 100_000, deadline: "2020-01-01" }, "2026-11-10")).toBe(false);
  });
});

describe("orçamentos e categorias", () => {
  it("gasto consome a previsão e o excedente não a deixa negativa (RN-065)", () => {
    const budgets = [
      { category: "Mercado", monthlyCents: 60_000 },
      { category: "Lazer", monthlyCents: 20_000 },
    ];
    expect(plannedRemainingCents(budgets, new Map())).toBe(80_000);
    expect(
      plannedRemainingCents(budgets, new Map([["Mercado", 45_000], ["Lazer", 90_000], ["Outros", 5]])),
    ).toBe(15_000);
  });

  it("junta padrão e criadas, sem as escondidas, com Outros no fim", () => {
    expect(
      effectiveCategories(
        ["Mercado", "Lazer", "Outros"],
        [{ name: "Mercado", hidden: true }, { name: "Pet", hidden: false }],
      ),
    ).toEqual(["Lazer", "Pet", "Outros"]);
  });
});

describe("monthSummary", () => {
  it("ignora transferências e recebimentos e conta só a minha parte do dividido", () => {
    expect(
      monthSummary([
        { kind: "income", amountCents: 500_000, category: "Salário" },
        { kind: "expense", amountCents: -12_000, category: "Mercado", otherCents: 6_000 },
        { kind: "expense", amountCents: -30_000, category: "Lazer" },
        { kind: "reimbursement", amountCents: 6_000, category: null },
        { kind: "transfer", amountCents: -100_000, category: null },
      ]),
    ).toEqual({
      incomeCents: 500_000,
      expenseCents: 36_000,
      resultCents: 464_000,
      byCategory: [
        { category: "Lazer", cents: 30_000 },
        { category: "Mercado", cents: 6_000 },
      ],
    });
  });
});

describe("buildAlerts", () => {
  const base: AlertInput = {
    today: "2026-11-10",
    muted: [],
    bills: [],
    cards: [],
    freeCents: 1_000,
    safetyMarginCents: 30_000,
    lateGoals: [],
    expenses: [],
  };
  const types = (input: Partial<AlertInput>) => buildAlerts({ ...base, ...input }).map((a) => a.type);

  it("sem motivo, não há alerta", () => {
    expect(types({})).toEqual([]);
  });

  it("conta atrasada ou até 3 dias", () => {
    const bill = (dueDay: string) => ({ id: dueDay, title: "Luz", dueDay, amountCents: 100 });
    const result = buildAlerts({
      ...base,
      bills: ["2026-11-01", "2026-11-10", "2026-11-13", "2026-11-14"].map(bill),
    });
    expect(result.map((a) => a.message)).toEqual([
      "Luz (R$ 1,00) está atrasada desde 01/11.",
      "Luz (R$ 1,00) vence hoje.",
      "Luz (R$ 1,00) vence em 13/11.",
    ].map((m) => expect.stringContaining(m.slice(-18))));
  });

  it("fatura só acima de 70% do limite", () => {
    const card = (invoiceCents: number) => ({ id: "c", name: "Nubank", invoiceCents, limitCents: 1_000 });
    expect(types({ cards: [card(700)] })).toEqual([]);
    expect(types({ cards: [card(701)] })).toEqual(["card_limit"]);
  });

  it("explica se está usando a margem ou se falta dinheiro", () => {
    expect(buildAlerts({ ...base, freeCents: -10_000 })[0]!.message).toContain("margem de segurança");
    expect(buildAlerts({ ...base, freeCents: -40_000 })[0]!.message).toContain("Faltam");
  });

  it("gasto fora do comum: mais que o dobro, com pelo menos 3 antes para comparar", () => {
    const spend = (id: string, day: string, cents: number) => ({ id, day, cents, category: "Lazer", title: id });
    const history = [spend("a", "2026-09-01", 100), spend("b", "2026-10-01", 100), spend("c", "2026-10-20", 100)];
    expect(types({ expenses: [...history, spend("x", "2026-11-09", 200)] })).toEqual([]);
    expect(types({ expenses: [...history, spend("x", "2026-11-09", 201)] })).toEqual(["unusual"]);
    expect(types({ expenses: [...history.slice(1), spend("x", "2026-11-09", 999)] })).toEqual([]);
    // Uma parcela futura não é um gasto desta semana.
    expect(types({ expenses: [...history, spend("x", "2026-12-09", 999)] })).toEqual([]);
  });

  it("tipo silenciado não aparece (RN-079)", () => {
    expect(types({ freeCents: -1, muted: ["free_money"] })).toEqual([]);
  });
});
