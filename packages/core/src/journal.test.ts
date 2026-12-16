import { describe, expect, it } from "vitest";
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
