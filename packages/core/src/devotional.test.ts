import { describe, expect, it } from "vitest";
import { VERSES, verseOfDay } from "./devotional";

const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

describe("versículo do dia", () => {
  it("é o mesmo no mesmo dia", () => {
    expect(verseOfDay("2026-12-07")).toEqual(verseOfDay("2026-12-07"));
  });

  it("muda de um dia para o outro e não repete antes de acabar a lista", () => {
    const refs = Array.from({ length: VERSES.length }, (_, n) => verseOfDay(addDays("2026-12-01", n)).ref);
    expect(new Set(refs).size).toBe(VERSES.length);
  });

  it("funciona antes e depois do começo da contagem", () => {
    expect(verseOfDay("2025-06-15").ref).toBeTruthy();
    expect(verseOfDay("2031-03-01").ref).toBeTruthy();
  });

  it("todo versículo tem referência e texto, e nenhum se repete", () => {
    for (const verse of VERSES) {
      expect(verse.ref.length).toBeGreaterThan(3);
      expect(verse.text.length).toBeGreaterThan(10);
    }
    expect(new Set(VERSES.map((v) => v.ref)).size).toBe(VERSES.length);
  });
});
