import { describe, expect, it } from "vitest";
import { doneBeforeToday } from "./done-history";
import type { Task } from "./today-data";

const task = (id: string, doneAt: string | null) => ({ id, title: id, doneAt }) as unknown as Task;

describe("tarefas feitas em dias anteriores", () => {
  const today = "2026-12-16";
  it("agrupa por dia, do mais recente ao mais antigo, e deixa de fora o que é de hoje e o que está aberto", () => {
    const days = doneBeforeToday(
      [
        task("hoje", "2026-12-16T15:00:00Z"),
        task("aberta", null),
        task("ontem-cedo", "2026-12-15T12:00:00Z"),
        task("ontem-tarde", "2026-12-15T20:00:00Z"),
        task("antes", "2026-12-12T12:00:00Z"),
      ],
      today,
    );
    expect(days.map((d) => d.day)).toEqual(["2026-12-15", "2026-12-12"]);
    expect(days[0]!.tasks.map((t) => t.id)).toEqual(["ontem-tarde", "ontem-cedo"]);
  });
  it("usa o dia de São Paulo, não o de Greenwich", () => {
    // 01:00 UTC do dia 16 ainda é dia 15 em São Paulo.
    expect(doneBeforeToday([task("a", "2026-12-16T01:00:00Z")], "2026-12-16").map((d) => d.day)).toEqual(["2026-12-15"]);
  });
  it("sem nada feito antes, vem vazio", () => {
    expect(doneBeforeToday([], today)).toEqual([]);
  });
});
