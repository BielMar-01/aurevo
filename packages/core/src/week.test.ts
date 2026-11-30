import { describe, expect, it } from "vitest";
import { describeActivity, groupActivity, type ActivityRow } from "./activity";
import { dueAtFromDay } from "./day";
import type { Habit, Task, TodayData } from "./sync";
import { weekReview } from "./week";

const TODAY = "2026-11-15";
const ME = "eu";

describe("resumo da semana", () => {
  const task = (title: string, due: string | null, extra: Partial<Task> = {}): Task => ({
    id: title, title, dueAt: due && dueAtFromDay(due), doneAt: null, createdAt: "2026-11-01T12:00:00Z", ...extra,
  });
  const habit = (title: string, days: string[], extra: Partial<Habit> = {}): Habit => ({
    id: title, title, days, createdAt: "2026-01-01T12:00:00Z", ...extra,
  });
  const data: TodayData = {
    tasks: [
      task("Feita no sábado", null, { doneAt: "2026-11-14T15:00:00Z" }),
      // 23h em São Paulo do dia 8 já é dia 9 em UTC: continua fora dos 7 dias.
      task("Feita há 7 dias", null, { doneAt: "2026-11-09T01:00:00Z" }),
      task("Feita no primeiro dia", null, { doneAt: "2026-11-09T15:00:00Z" }),
      task("Atrasada", "2026-11-10"),
      task("Daqui a 7", "2026-11-22"),
      task("Daqui a 8", "2026-11-23"),
      task("Sem data", null),
      task("Da outra pessoa", "2026-11-16", { assignee: "outra" }),
      task("Minha vez", "2026-11-16", { assignee: ME }),
    ],
    habits: [
      habit("Correr", ["2026-11-08", "2026-11-09", "2026-11-15"]),
      habit("Parado", ["2026-11-01"]),
      habit("Ler", ["2026-11-10"], {
        amounts: { "2026-11-10": 3 },
        tracker: { target: 100, start: "2026-11-01", end: "2026-11-30", mode: "joint" },
        others: [{ name: "Bia", total: 40 }],
      }),
      habit("Meta antiga", [], { tracker: { target: 5, start: "2026-01-01", end: "2026-02-01", mode: "each" } }),
    ],
  };
  const review = weekReview(data, TODAY, ME);

  it("junta o feito nos 7 dias que terminam hoje", () => {
    expect(review.from).toBe("2026-11-09");
    expect(review.done.map((t) => t.title)).toEqual(["Feita no sábado", "Feita no primeiro dia"]);
    expect(review.habits.map((h) => [h.habit.title, h.days, h.amount])).toEqual([
      ["Correr", 2, null],
      ["Ler", 1, 3],
    ]);
  });

  it("mostra as metas em andamento, somando as outras pessoas quando é em conjunto", () => {
    expect(review.goals).toHaveLength(1);
    expect([review.goals[0]!.progress.done, review.goals[0]!.daysLeft]).toEqual([43, 16]);
  });

  it("o que vem pela frente é o que é comigo, com o atrasado", () => {
    expect(review.upcoming.map((t) => t.title)).toEqual(["Atrasada", "Minha vez", "Daqui a 7"]);
  });
});

describe("histórico", () => {
  let id = 100;
  const row = (title: string, minutesAgo: number, extra: Partial<ActivityRow> = {}): ActivityRow => ({
    id: id--, spaceId: "casal", actorId: "bia", action: "created", kind: "list_item", title,
    list: "market", targetId: null, at: new Date(Date.parse("2026-11-15T18:00:00Z") - minutesAgo * 60_000).toISOString(),
    ...extra,
  });
  const names = { actor: "Bia", lists: new Map([["abc", "Viagem"]]) };
  const say = (rows: ActivityRow[], extra: object = {}) =>
    groupActivity(rows).map((group) => describeActivity(group, { ...names, ...extra }));

  it("junta o que é igual e próximo no tempo", () => {
    const groups = groupActivity([
      row("Café", 0), row("Pão", 30), row("Café", 80),
      row("Leite", 200),
      row("Detergente", 201, { list: "house" }),
    ]);
    expect(groups.map((g) => g.titles)).toEqual([["Café", "Pão"], ["Leite"], ["Detergente"]]);
    expect(say([row("Café", 0), row("Pão", 1)])).toEqual(["Bia pôs 2 itens no Mercado"]);
  });

  it("escreve cada caso em português", () => {
    expect(say([row("Leite", 0)])).toEqual(["Bia pôs “Leite” no Mercado"]);
    expect(say([row("Leite", 0, { action: "deleted" })])).toEqual(["Bia tirou “Leite” do Mercado"]);
    expect(say([row("Mala", 0, { action: "done", list: "abc" })])).toEqual(["Bia marcou “Mala” na lista “Viagem”"]);
    expect(say([row("Lixo", 0, { kind: "task", action: "done", list: null })])).toEqual(["Bia concluiu a tarefa “Lixo”"]);
    expect(say([row("Ler", 0, { kind: "habit", action: "checked", list: null })])).toEqual(["Bia marcou o hábito “Ler”"]);
    expect(say([row("Luz", 0, { kind: "bill", action: "done", list: null })])).toEqual(["Bia pagou a conta “Luz”"]);
    expect(say([row("Obra", 0, { kind: "list", action: "deleted", list: null })])).toEqual(["Bia excluiu a lista “Obra”"]);
    expect(say([row("Gás", 0, { kind: "task", list: null, targetId: "eu" })], { actor: "Bia", target: "você" })).toEqual([
      "Bia deixou a tarefa “Gás” com você",
    ]);
  });
});
