import { describe, expect, it } from "vitest";
import { applyOperations } from "./apply-operations";
import type { TodayData } from "./today-data";
import type { Operation } from "./sync-operations";
import { JOURNAL_MAX, cleanJournal, journalKey } from "./journal";
import { operationSchema } from "./sync-operations";

const op = (extra: Record<string, unknown>) => ({
  id: "11111111-1111-4111-8111-111111111111",
  itemId: "22222222-2222-4222-8222-222222222222",
  ...extra,
});

describe("diário", () => {
  it("limpa as pontas e corta no limite", () => {
    expect(cleanJournal("  oi  ")).toBe("oi");
    expect(cleanJournal("a".repeat(JOURNAL_MAX + 10))).toHaveLength(JOURNAL_MAX);
    expect(cleanJournal("   ")).toBe("");
  });

  it("o rascunho tem uma chave por tipo e dia", () => {
    expect(journalKey("diary", "2026-12-16")).not.toBe(journalKey("devotional", "2026-12-16"));
  });

  it("a operação aceita texto, inclusive vazio (apaga), e recusa tipo ou dia inválido", () => {
    const ok = { type: "saveJournal", day: "2026-12-16", kind: "diary", body: "Oi" };
    expect(operationSchema.safeParse(op(ok)).success).toBe(true);
    expect(operationSchema.safeParse(op({ ...ok, body: "" })).success).toBe(true);
    expect(operationSchema.safeParse(op({ ...ok, body: "a".repeat(JOURNAL_MAX + 1) })).success).toBe(false);
    expect(operationSchema.safeParse(op({ ...ok, kind: "outro" })).success).toBe(false);
    expect(operationSchema.safeParse(op({ ...ok, day: "ontem" })).success).toBe(false);
  });
});

describe("diário no aparelho (sem internet)", () => {
  const base: TodayData = {
    tasks: [],
    habits: [],
    journal: [{ kind: "diary", day: "2026-12-15", body: "ontem", updatedAt: "2026-12-15T22:00:00Z" }],
  };
  const save = (day: string, kind: "diary" | "devotional", body: string) =>
    operationSchema.parse(op({ type: "saveJournal", day, kind, body })) as Operation;

  it("o texto na fila já aparece, sem trocar o dos outros dias nem o do outro tipo", () => {
    const view = applyOperations(base, [save("2026-12-16", "diary", "hoje"), save("2026-12-16", "devotional", "fé")]);
    expect(view.journal?.map((e) => [e.kind, e.day, e.body])).toEqual([
      ["diary", "2026-12-15", "ontem"],
      ["diary", "2026-12-16", "hoje"],
      ["devotional", "2026-12-16", "fé"],
    ]);
  });

  it("escrever de novo no mesmo dia troca o texto; vazio apaga", () => {
    const twice = applyOperations(base, [save("2026-12-16", "diary", "a"), save("2026-12-16", "diary", "b")]);
    expect(twice.journal?.filter((e) => e.day === "2026-12-16").map((e) => e.body)).toEqual(["b"]);
    const erased = applyOperations(base, [save("2026-12-15", "diary", "")]);
    expect(erased.journal).toEqual([]);
  });

  it("dados guardados antes do diário no aparelho seguem sem o campo", () => {
    expect(applyOperations({ tasks: [], habits: [] }, [save("2026-12-16", "diary", "x")]).journal).toBeUndefined();
  });
});
