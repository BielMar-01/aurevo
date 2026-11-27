import { describe, expect, it } from "vitest";
import { formatBRL } from "./money";

describe("formatBRL", () => {
  it.each([
    [0, "R$ 0,00"],
    [5, "R$ 0,05"],
    [140_000, "R$ 1.400,00"],
    [123_456_789, "R$ 1.234.567,89"],
    [-8_990, "-R$ 89,90"],
  ])("%i vira %s", (cents, expected) => {
    expect(formatBRL(cents)).toBe(expected);
  });
});
