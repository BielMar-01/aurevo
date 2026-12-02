import { describe, expect, it } from "vitest";
import { groupByPeriod, type DayPeriod, isDayPeriod, periodOf, periodOfTime, worthSplitting } from "./period";

type Item = { id: number; period?: DayPeriod | null; time?: string | null };
const items = (...list: Item[]) => list;

describe("períodos do dia", () => {
  it("o horário cai no período certo, inclusive nas bordas", () => {
    expect(periodOfTime("00:00")).toBe("morning");
    expect(periodOfTime("11:59")).toBe("morning");
    expect(periodOfTime("12:00")).toBe("afternoon");
    expect(periodOfTime("17:59")).toBe("afternoon");
    expect(periodOfTime("18:00")).toBe("evening");
    expect(periodOfTime("23:59")).toBe("evening");
  });

  it("o período escolhido vale mais que o horário", () => {
    expect(periodOf({ period: "evening", time: "08:00" })).toBe("evening");
    expect(periodOf({ time: "08:00" })).toBe("morning");
    expect(periodOf({ period: null, time: null })).toBeNull();
    expect(periodOf({})).toBeNull();
  });

  it("reconhece só os três períodos", () => {
    expect(isDayPeriod("morning")).toBe(true);
    expect(isDayPeriod("night")).toBe(false);
    expect(isDayPeriod(undefined)).toBe(false);
    expect(isDayPeriod("toString")).toBe(false);
  });

  it("agrupa na ordem do dia, mantém a ordem de dentro e deixa o sem período por último", () => {
    const items = [
      { id: 1 },
      { id: 2, time: "19:00" },
      { id: 3, period: "morning" as const },
      { id: 4, time: "13:30" },
      { id: 5, period: "morning" as const, time: "20:00" },
    ];
    const groups = groupByPeriod(items);
    expect(groups.map((g) => [g.key, g.items.map((i) => i.id)])).toEqual([
      ["morning", [3, 5]],
      ["afternoon", [4]],
      ["evening", [2]],
      ["none", [1]],
    ]);
  });

  it("não mostra grupos vazios e só separa quando ajuda", () => {
    expect(groupByPeriod(items())).toEqual([]);
    expect(worthSplitting(groupByPeriod(items()))).toBe(false);
    expect(worthSplitting(groupByPeriod(items({ id: 1 }, { id: 2 })))).toBe(false);
    expect(worthSplitting(groupByPeriod(items({ id: 1, period: "evening" })))).toBe(true);
    expect(worthSplitting(groupByPeriod(items({ id: 1 }, { id: 2, time: "09:00" })))).toBe(true);
  });
});
