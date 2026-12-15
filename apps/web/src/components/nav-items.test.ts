import { describe, expect, it } from "vitest";
import { MOBILE_SHORTCUTS, NAV_ITEMS } from "./nav-items";

// No celular o topo tem o ícone de Buscar, de Ajustes e de Perfil (mobile-bar.tsx).
const TOP_BAR = ["/busca", "/configuracoes", "/perfil"];

describe("navegação", () => {
  it("todo destino é alcançável no celular: barra de baixo, ícones do topo ou faixa de atalhos", () => {
    const shortcuts = MOBILE_SHORTCUTS.map((item) => item.href);
    for (const { href, wide } of NAV_ITEMS) {
      expect(!wide || TOP_BAR.includes(href) || shortcuts.includes(href), href).toBe(true);
    }
  });

  it("a barra de baixo tem 5 lugares, com o Criar no centro", () => {
    const bar = NAV_ITEMS.filter((item) => !item.wide);
    expect(bar).toHaveLength(5);
    expect(bar[2]?.launch).toBe(true);
  });

  it("não repete destino", () => {
    const hrefs = NAV_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
