import { describe, expect, it } from "vitest";
import { skipTarget } from "./task-skip";
import { dueAtFromDay } from "./day";
import type { Task } from "./today-data";

const task = (more: Partial<Task> & { due: string }): Task => {
  const { due, ...rest } = more;
  return {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Regar as plantas",
    dueAt: dueAtFromDay(due, rest.time ?? null),
    time: null,
    doneAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    ...rest,
  } as Task;
};

describe("pular esta vez (RN-208)", () => {
  it("diária: vai para o dia seguinte", () => {
    expect(skipTarget(task({ due: "2026-12-15", repeat: "daily" }), "2026-12-15")).toBe("2026-12-16");
  });

  it("semanal em dias escolhidos: vai para o próximo dia da regra, não para qualquer dia", () => {
    // 15/12/2026 é terça; a regra é terça e sexta.
    const weekly = task({ due: "2026-12-15", repeat: "weekly", weekdays: [2, 5] });
    expect(skipTarget(weekly, "2026-12-15")).toBe("2026-12-18");
  });

  it("a cada 2 semanas: respeita o intervalo", () => {
    expect(skipTarget(task({ due: "2026-12-15", repeat: "weekly", every: 2 }), "2026-12-15")).toBe("2026-12-29");
  });

  it("mensal ancorada no dia 31: cai no último dia do mês curto", () => {
    const monthly = task({ due: "2026-12-31", repeat: "monthly", repeatDay: 31 });
    expect(skipTarget(monthly, "2026-12-31")).toBe("2027-01-31");
    expect(skipTarget(task({ due: "2027-01-31", repeat: "monthly", repeatDay: 31 }), "2027-01-31")).toBe("2027-02-28");
  });

  it("atrasada: vai para a primeira data depois de hoje, e não para o passado", () => {
    expect(skipTarget(task({ due: "2026-12-10", repeat: "daily" }), "2026-12-15")).toBe("2026-12-16");
  });

  it("não dá para pular o que não repete, o que já foi feito ou o que ainda não venceu", () => {
    expect(skipTarget(task({ due: "2026-12-15" }), "2026-12-15")).toBeNull();
    expect(skipTarget(task({ due: "2026-12-15", repeat: "daily", doneAt: "2026-12-15T12:00:00.000Z" }), "2026-12-15")).toBeNull();
    expect(skipTarget(task({ due: "2026-12-20", repeat: "daily" }), "2026-12-15")).toBeNull();
    expect(skipTarget({ ...task({ due: "2026-12-15", repeat: "daily" }), dueAt: null }, "2026-12-15")).toBeNull();
  });

  it("se a repetição termina antes da próxima data, não há para onde pular", () => {
    expect(skipTarget(task({ due: "2026-12-15", repeat: "daily", until: "2026-12-15" }), "2026-12-15")).toBeNull();
    expect(skipTarget(task({ due: "2026-12-15", repeat: "daily", until: "2026-12-16" }), "2026-12-15")).toBe("2026-12-16");
  });
});

describe("pular a vez num rodízio (RN-208)", () => {
  it("pular não passa a vez: quem era o responsável continua, com a regra do rodízio intacta", async () => {
    const { applyOperations } = await import("./apply-operations");
    const A = "00000000-0000-4000-8000-0000000000a1";
    const B = "00000000-0000-4000-8000-0000000000b1";
    const t = task({ due: "2026-12-15", repeat: "daily", assignee: A, rotation: [A, B] });
    const after = applyOperations({ tasks: [t], habits: [] }, [
      { id: "00000000-0000-4000-8000-0000000000c1", itemId: t.id, type: "setDue", day: "2026-12-16" },
    ]);
    expect(after.tasks).toHaveLength(1);
    expect(after.tasks[0]).toMatchObject({ assignee: A, rotation: [A, B], repeat: "daily" });
    expect(after.tasks[0]!.doneAt).toBeNull();
  });
});
