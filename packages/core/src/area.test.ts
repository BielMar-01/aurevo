import { describe, expect, it } from "vitest";
import { areaOf, inArea, isAreaFilter } from "./area";

const items = [{ id: "a" }, { id: "b", area: "work" as const }, { id: "c", area: null }];

describe("área de trabalho", () => {
  it("o que não tem área é pessoal", () => {
    expect(areaOf(items[0]!)).toBe("personal");
    expect(areaOf(items[1]!)).toBe("work");
    expect(areaOf(items[2]!)).toBe("personal");
  });
  it("filtra por área, ou mostra tudo", () => {
    expect(inArea(items, "all").map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(inArea(items, "work").map((i) => i.id)).toEqual(["b"]);
    expect(inArea(items, "personal").map((i) => i.id)).toEqual(["a", "c"]);
  });
  it("só aceita filtros conhecidos", () => {
    expect(isAreaFilter("work")).toBe(true);
    expect(isAreaFilter("casa")).toBe(false);
  });
});

import { areaForNow, parseSchedule } from "./area";

describe("expediente", () => {
  const on = { on: true, from: "09:00", to: "18:00", days: [1, 2, 3, 4, 5] };
  it("trabalho dentro do horário e dos dias", () => {
    expect(areaForNow(on, 3, "10:30")).toBe("work");
    expect(areaForNow(on, 3, "09:00")).toBe("work");
    expect(areaForNow(on, 3, "18:00")).toBe("personal");
    expect(areaForNow(on, 3, "08:59")).toBe("personal");
    expect(areaForNow(on, 6, "10:30")).toBe("personal");
  });
  it("desligado, é sempre pessoal", () => {
    expect(areaForNow({ ...on, on: false }, 3, "10:30")).toBe("personal");
  });
  it("lê o que veio torto sem quebrar", () => {
    expect(parseSchedule("lixo").on).toBe(false);
    expect(parseSchedule(JSON.stringify({ on: true, from: "9h", to: "18:00", days: [1, 9, "a"] }))).toEqual({
      on: true,
      from: "09:00",
      to: "18:00",
      days: [1],
    });
    expect(parseSchedule(null).on).toBe(false);
  });
});

import { orderSections, TODAY_SECTIONS } from "./area";

describe("ordem dos blocos de Hoje", () => {
  it("sem nada guardado, a ordem de fábrica", () => {
    expect(orderSections(null)).toEqual([...TODAY_SECTIONS]);
  });
  it("respeita a escolha e completa o que faltou", () => {
    expect(orderSections(["week", "tasks"]).slice(0, 2)).toEqual(["week", "tasks"]);
    expect(orderSections(["week", "tasks"])).toHaveLength(TODAY_SECTIONS.length);
  });
  it("ignora o que não existe e o que repete", () => {
    const order = orderSections(["x", "money", "money", 3]);
    expect(order[0]).toBe("money");
    expect(new Set(order).size).toBe(TODAY_SECTIONS.length);
  });
});
