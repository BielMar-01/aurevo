import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Rede de segurança dos tokens estruturais (docs/redesign/02-design-system.md): fontes, ponto de
 * quebra, alvo de toque, movimento e áreas seguras ficam num lugar só (globals.css). As cores têm o
 * seu teste (contrast.test.ts).
 */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
const has = (re: RegExp) => re.test(css);

describe("tokens estruturais", () => {
  it("fontes do Lab: Georgia nos títulos e Segoe UI no texto, com alternativas do sistema", () => {
    expect(has(/--font-display:\s*Georgia,[^;]*serif;/)).toBe(true);
    expect(has(/--font-sans:\s*"Segoe UI",[^;]*system-ui[^;]*sans-serif;/)).toBe(true);
  });

  it("sem fonte baixada: o app abre offline com a mesma letra", () => {
    expect(layout).not.toMatch(/next\/font/);
  });

  it("ponto de virada do menu em 1000px e da folha de baixo em 560px", () => {
    expect(has(/--breakpoint-nav:\s*1000px;/)).toBe(true);
    expect(has(/--breakpoint-sheet:\s*560px;/)).toBe(true);
  });

  it("alvo de toque de 44px", () => {
    expect(has(/--size-touch:\s*2\.75rem;/)).toBe(true);
  });

  it("movimento com duração e curva únicas, e respeito a prefers-reduced-motion", () => {
    for (const name of ["--duration-fast", "--duration-base", "--duration-slow", "--ease-out-soft"]) {
      expect(css).toContain(`${name}:`);
    }
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("áreas seguras nomeadas nos quatro lados", () => {
    for (const side of ["top", "bottom", "left", "right"]) {
      expect(css).toContain(`--safe-${side}: env(safe-area-inset-${side}`);
    }
  });
});
