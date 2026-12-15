import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Rede de segurança do design system: lê os tokens de cor de globals.css e confere o contraste dos
 * pares que a interface usa (marca-e-design-system.md: 4,5:1 para texto e 3:1 para bordas de
 * controle, ícones e anel de foco), nos dois temas. Se uma troca de cor quebrar um par, o teste falha.
 */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));

type Theme = "light" | "dark";
const tokens: Record<string, { light: string; dark: string }> = {};
for (const match of root.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
  const [, name, value] = match;
  const pair = /^light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)$/i.exec(value!.trim());
  if (pair) tokens[name!] = { light: pair[1]!, dark: pair[2]! };
  else if (/^#[0-9a-f]{6}$/i.test(value!.trim())) tokens[name!] = { light: value!.trim(), dark: value!.trim() };
}

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
const ratio = (theme: Theme, fore: string, back: string) => {
  const f = tokens[fore]?.[theme];
  const b = tokens[back]?.[theme];
  if (!f || !b) throw new Error(`token ausente: ${fore} ou ${back}`);
  return contrast(f, b);
};

/** Texto: 4,5:1. [primeiro plano, fundo]. */
const TEXT: [string, string][] = [
  ["ink", "surface-100"],
  ["ink", "surface-200"],
  ["ink", "surface-300"],
  ["ink-muted", "surface-100"],
  ["ink-muted", "surface-200"],
  ["ink-muted", "surface-300"],
  ["ink-subtle", "surface-200"],
  ["brand", "surface-100"],
  ["brand", "surface-200"],
  ["brand-soft-ink", "brand-soft"],
  ["on-brand", "brand"],
  ["on-brand-deep", "brand-deep"],
  ["on-brand-deep-muted", "brand-deep"],
  ["on-aura", "aura"],
  ["aura", "brand-deep"],
  ["positive", "surface-200"],
  ["negative", "surface-200"],
  ["warning", "warning-soft"],
  ["info", "info-soft"],
  ["space-couple", "space-couple-soft"],
  ["space-family", "space-family-soft"],
  ["ink", "note"],
];

/** Bordas de controle, ícones com significado e anel de foco: 3:1. */
const NON_TEXT: [string, string][] = [
  ["line-strong", "surface-200"],
  ["line-strong", "surface-100"],
  ["brand", "surface-100"],
  ["brand", "surface-200"],
];

describe("contraste dos tokens de cor", () => {
  it("lê os tokens esperados de globals.css", () => {
    for (const name of ["ink", "surface-100", "brand", "aura", "note", "line-strong"]) {
      expect(tokens[name], name).toBeDefined();
    }
  });

  for (const theme of ["light", "dark"] as const) {
    describe(theme === "light" ? "tema claro" : "tema escuro", () => {
      it.each(TEXT)("texto %s sobre %s tem pelo menos 4,5:1", (fore, back) => {
        expect(ratio(theme, fore, back)).toBeGreaterThanOrEqual(4.5);
      });
      it.each(NON_TEXT)("%s sobre %s tem pelo menos 3:1", (fore, back) => {
        expect(ratio(theme, fore, back)).toBeGreaterThanOrEqual(3);
      });
    });
  }
});
