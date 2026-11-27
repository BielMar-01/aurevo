import { describe, expect, it } from "vitest";
import { isStrongPassword } from "./password";

describe("isStrongPassword", () => {
  it("aceita senha que cumpre todas as regras", () => {
    expect(isStrongPassword("Clareza#2026")).toBe(true);
  });

  it.each(["Ab1#", "clareza#2026", "CLAREZA#2026", "Clareza#abc", "Clareza2026"])(
    "recusa %s",
    (value) => expect(isStrongPassword(value)).toBe(false),
  );
});
