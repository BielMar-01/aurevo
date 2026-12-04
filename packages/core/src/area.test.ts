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
