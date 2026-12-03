import { describe, expect, it } from "vitest";
import { isPasswordTooLong, isPlausibleEmail, isStrongPassword } from "./password";

describe("isStrongPassword", () => {
  it("aceita senha que cumpre todas as regras", () => {
    expect(isStrongPassword("Clareza#2026")).toBe(true);
  });

  it.each(["Ab1#", "clareza#2026", "CLAREZA#2026", "Clareza#abc", "Clareza2026"])(
    "recusa %s",
    (value) => expect(isStrongPassword(value)).toBe(false),
  );
});

describe("limites de senha e e-mail", () => {
  it("a senha tem no máximo 72 bytes, e letras acentuadas pesam mais de um", () => {
    expect(isPasswordTooLong("a".repeat(72))).toBe(false);
    expect(isPasswordTooLong("a".repeat(73))).toBe(true);
    expect(isPasswordTooLong("é".repeat(36))).toBe(false);
    expect(isPasswordTooLong("é".repeat(37))).toBe(true);
  });
  it("e-mail precisa de forma mínima, sem espaço nem caractere de controle, e até 254 letras", () => {
    for (const ok of ["a@b.co", "nome.sobrenome+tag@exemplo.com.br"]) expect(isPlausibleEmail(ok)).toBe(true);
    for (const bad of ["", "semarroba", "a@b", "a b@c.com", "a@b.c\u0000", "a@@b.com", "x'; drop--@e.com".replace("@", " @"), "a".repeat(250) + "@b.com"]) {
      expect(isPlausibleEmail(bad), JSON.stringify(bad)).toBe(false);
    }
  });
});
