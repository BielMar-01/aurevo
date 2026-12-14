import { describe, expect, it } from "vitest";
import { devotionalStats, VERSES, verseOfDay } from "./devotional";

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

describe("ofensiva do devocional", () => {
  const TODAY = "2026-12-07";

  it("sem dias marcados, tudo zerado", () => {
    expect(devotionalStats([], TODAY)).toMatchObject({ streak: 0, best: 0, total: 0, doneToday: false });
  });

  it("conta os dias seguidos até hoje, em qualquer ordem e sem repetir", () => {
    const stats = devotionalStats(["2026-12-07", "2026-12-05", "2026-12-06", "2026-12-06"], TODAY);
    expect(stats).toMatchObject({ streak: 3, best: 3, total: 3, doneToday: true });
  });

  it("enquanto hoje não foi marcado, a sequência de ontem continua", () => {
    expect(devotionalStats(["2026-12-06", "2026-12-05"], TODAY)).toMatchObject({ streak: 2, doneToday: false });
  });

  it("um dia em branco quebra a sequência, mas a melhor fica guardada", () => {
    const days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-12-06", "2026-12-07"];
    expect(devotionalStats(days, TODAY)).toMatchObject({ streak: 2, best: 4, total: 6 });
    expect(devotionalStats(["2026-12-04"], TODAY).streak).toBe(0);
  });

  it("atravessa a virada do mês e do ano", () => {
    expect(devotionalStats(["2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-01").streak).toBe(3);
  });

  it("dias de depois de hoje não contam", () => {
    expect(devotionalStats(["2026-12-08"], TODAY)).toMatchObject({ total: 0, streak: 0 });
  });

  it("desenha os últimos dias, do mais antigo para hoje", () => {
    const { recent } = devotionalStats(["2026-12-07", "2026-12-05"], TODAY, 5);
    expect(recent.map((r) => r.day)).toEqual(["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(recent.map((r) => r.done)).toEqual([false, false, true, false, true]);
  });
});

import { applyOperations, operationSchema, type Operation, type TodayData } from "./sync";

describe("devocional na fila sem internet", () => {
  const op = (n: number, rest: Record<string, unknown>) =>
    ({ id: `00000000-0000-4000-8000-0000000009${n}0`, itemId: `00000000-0000-4000-8000-0000000009${n}1`, ...rest }) as Operation;
  const on: TodayData = { tasks: [], habits: [], devotional: true, devotionalDays: ["2026-12-05"] };

  it("marca e desmarca o dia, sem repetir", () => {
    const marked = applyOperations(on, [op(1, { type: "setDevotional", day: "2026-12-06", done: true })]);
    expect(marked.devotionalDays).toEqual(["2026-12-05", "2026-12-06"]);
    const again = applyOperations(on, [
      op(1, { type: "setDevotional", day: "2026-12-06", done: true }),
      op(2, { type: "setDevotional", day: "2026-12-06", done: true }),
    ]);
    expect(again.devotionalDays).toEqual(["2026-12-05", "2026-12-06"]);
    const cleared = applyOperations(on, [op(3, { type: "setDevotional", day: "2026-12-05", done: false })]);
    expect(cleared.devotionalDays).toEqual([]);
  });

  it("desligado, a operação não cria nada", () => {
    const off: TodayData = { tasks: [], habits: [] };
    const result = applyOperations(off, [op(1, { type: "setDevotional", day: "2026-12-06", done: true })]);
    expect(result).not.toHaveProperty("devotionalDays");
    expect(result).not.toHaveProperty("devotional");
  });

  it("aceita só dia válido", () => {
    expect(operationSchema.safeParse(op(1, { type: "setDevotional", day: "ontem", done: true })).success).toBe(false);
    expect(operationSchema.safeParse(op(1, { type: "setDevotional", day: "2026-12-06", done: true })).success).toBe(true);
  });
});
