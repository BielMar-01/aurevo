import { describe, expect, it } from "vitest";
import { dueAfter, nextClosing } from "./cards";
import { creditSummary, installmentPlans, installmentSchedule, type InstallmentRow } from "./credit";
import { freeMoneyHorizon, freeMoneyOverview, type OverviewInput } from "./overview";

const TODAY = "2026-11-30";
const rows = (group: string, count: number, first: string, cents: number, extra: Partial<InstallmentRow> = {}) =>
  Array.from({ length: count }, (_, i): InstallmentRow => {
    const date = new Date(`${first}T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + i);
    return {
      id: `${group}-${i + 1}`, group, no: i + 1, count, day: date.toISOString().slice(0, 10), cents,
      accountId: "roxo", category: "Compras", description: group, ...extra,
    };
  });

describe("compras parceladas", () => {
  const tv = rows("Televisão", 6, "2026-10-11", 39990);
  const old = rows("Fogão", 2, "2026-08-05", 25000);
  const phone = rows("Celular", 3, "2026-11-20", 20000);

  it("diz quantas parcelas faltam, o valor do mês, o total e o que falta", () => {
    const [first] = installmentPlans(tv, TODAY);
    expect(first).toMatchObject({
      title: "Televisão", count: 6, boughtOn: "2026-10-11", totalCents: 239940, monthlyCents: 39990,
      enteredCount: 2, remainingCount: 4, remainingCents: 159960, nextDay: "2026-12-11", lastDay: "2027-03-11",
    });
    expect(first!.parts.map((p) => p.no)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("as que ainda têm parcela vêm antes, pela próxima; quitadas ficam no fim", () => {
    const plans = installmentPlans([...old, ...tv, ...phone], TODAY);
    expect(plans.map((p) => p.title)).toEqual(["Televisão", "Celular", "Fogão"]);
    expect(plans[2]).toMatchObject({ remainingCount: 0, remainingCents: 0, nextDay: null, enteredCount: 2 });
    expect(creditSummary(plans)).toEqual({ remainingCents: 159960 + 40000, activeCount: 2, endsIn: "2027-03" });
    expect(creditSummary([])).toEqual({ remainingCents: 0, activeCount: 0, endsIn: null });
  });

  it("antecipada conta como já entrada, e a próxima é a de data mais próxima", () => {
    const anticipated = tv.map((r) => (r.no === 6 ? { ...r, day: TODAY } : r));
    const [plan] = installmentPlans(anticipated, TODAY);
    expect([plan!.enteredCount, plan!.remainingCount, plan!.lastDay]).toEqual([3, 3, "2027-02-11"]);
  });

  it("a parcela com o resto da divisão não muda o valor mensal mostrado depois dela", () => {
    const uneven = rows("Sofá", 3, "2026-11-01", 3333).map((r) => (r.no === 1 ? { ...r, cents: 3334 } : r));
    expect(installmentPlans(uneven, TODAY)[0]).toMatchObject({ monthlyCents: 3333, totalCents: 10000 });
  });

  it("pelo vencimento da fatura, uma compra no fim do mês não deixa mês vazio nem em dobro", () => {
    // Comprada depois do fechamento: em fevereiro não há dia 30, e a parcela vai para 1º de março.
    const days = ["2026-11-30", "2026-12-30", "2027-01-30", "2027-03-01", "2027-03-30", "2027-04-30"];
    const parts = rows("Notebook", 6, "2026-11-30", 10000).map((r, i) => ({ ...r, day: days[i]! }));
    expect(installmentSchedule(parts, TODAY).map((m) => m.count)).toEqual([1, 1, 1, 2, 1]);
    const due = (row: InstallmentRow) => dueAfter(nextClosing(row.day, 28), 10);
    const byInvoice = installmentSchedule(parts, TODAY, due);
    expect(byInvoice.map((m) => [m.month, m.count])).toEqual([
      ["2027-01", 1], ["2027-02", 1], ["2027-03", 1], ["2027-04", 1], ["2027-05", 1], ["2027-06", 1],
    ]);
    // Uma fatura que já venceu não é "o que vem".
    expect(installmentSchedule(parts, "2027-01-11", due)[0]!.month).toBe("2027-02");
  });

  it("mostra o que pesa em cada mês, do atual em diante", () => {
    const schedule = installmentSchedule([...old, ...tv, ...phone], TODAY);
    expect(schedule.slice(0, 3)).toEqual([
      { month: "2026-11", cents: 39990 + 20000, count: 2 },
      { month: "2026-12", cents: 39990 + 20000, count: 2 },
      { month: "2027-01", cents: 39990 + 20000, count: 2 },
    ]);
    expect(schedule.at(-1)).toEqual({ month: "2027-03", cents: 39990, count: 1 });
  });
});

describe("até onde vai o dinheiro livre", () => {
  const income = (dueDay: string, title = "Salário", extra = {}) => ({ dueDay, title, ...extra });

  it("vai até a próxima receita depois de hoje, incluindo o dia dela", () => {
    expect(freeMoneyHorizon("next_income", TODAY, [income("2026-12-20", "Freela"), income("2026-12-05")])).toEqual({
      until: "2026-12-05", kind: "income", title: "Salário",
    });
    // A de hoje ainda não entrou: vale a seguinte.
    expect(freeMoneyHorizon("next_income", TODAY, [income(TODAY), income("2026-12-05")]).until).toBe("2026-12-05");
  });

  it("uma receita mensal atrasada aponta para o próximo mês", () => {
    const late = income("2026-11-05", "Salário", { rule: { repeat: "monthly" }, repeatDay: 5 });
    expect(freeMoneyHorizon("next_income", TODAY, [late])).toMatchObject({ until: "2026-12-05", kind: "income" });
  });

  it("sem receita anotada, ou muito longe, cobre os próximos 30 dias contando hoje", () => {
    const thirty = { until: "2026-12-29", kind: "days" };
    expect(freeMoneyHorizon("next_income", TODAY, [])).toEqual(thirty);
    expect(freeMoneyHorizon("next_income", TODAY, [income("2027-04-01")])).toEqual(thirty);
    expect(freeMoneyHorizon("30_days", TODAY, [income("2026-12-05")])).toEqual(thirty);
    expect(freeMoneyHorizon("month_end", TODAY, [income("2026-12-05")])).toEqual({ until: TODAY, kind: "month_end" });
  });

  it("no último dia do mês, as contas do começo do mês que vem passam a pesar", () => {
    const base: OverviewInput = {
      today: TODAY, accounts: [{ kind: "checking", balanceCents: 500000 }],
      unpaidBills: [
        { dueDay: "2026-12-03", amountCents: 12000 },
        { dueDay: "2026-12-10", amountCents: 180000 },
      ],
      reservedForGoalsCents: 0, plannedExpensesCents: 0, fixedSafetyMarginCents: 0, incomes: [],
    };
    expect(freeMoneyOverview(base).freeCents).toBe(500000);
    const next = freeMoneyOverview({ ...base, horizon: "next_income", expectedIncome: [income("2026-12-05")] });
    expect([next.freeCents, next.until, next.horizon.kind]).toEqual([488000, "2026-12-05", "income"]);
    expect(freeMoneyOverview({ ...base, horizon: "30_days" }).freeCents).toBe(308000);
  });
});
