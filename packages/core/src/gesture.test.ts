import { describe, expect, it } from "vitest";
import { swipeOf } from "./gesture";

describe("deslizar a linha", () => {
  it("reconhece deslize para os dois lados", () => {
    expect(swipeOf(120, 5)).toBe("right");
    expect(swipeOf(-120, -5)).toBe("left");
  });
  it("ignora gesto curto, torto ou de rolagem", () => {
    expect(swipeOf(40, 0)).toBeNull();
    expect(swipeOf(100, 60)).toBeNull();
    expect(swipeOf(80, 50)).toBeNull();
    expect(swipeOf(0, 200)).toBeNull();
  });
});
