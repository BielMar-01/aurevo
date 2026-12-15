import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { BOTTOM_ITEMS, INDEX_CHAPTERS, NAV_GROUPS, isActive, locate } from "./nav-items";

const APP = join(__dirname, "..", "app");

/** Endereços de todas as telas (page.tsx) de uma pasta do app, sem os grupos entre parênteses. */
function pages(dir: string): string[] {
  const found: string[] = [];
  const walk = (current: string) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name === "page.tsx") {
        const parts = relative(dir, current).split(sep).filter((part) => part && !/^\(.*\)$/.test(part));
        found.push(`/${parts.join("/")}`);
      }
    }
  };
  walk(dir);
  return found;
}

const indexed = INDEX_CHAPTERS.flatMap((chapter) => chapter.routes.map((route) => route.href));

describe("navegação", () => {
  it("toda tela de quem está conectado está no Índice (as com parâmetro abrem pela tela-mãe)", () => {
    const real = [...pages(join(APP, "(app)")), "/kids", "/kids/parear", "/offline"].filter(
      (href) => !href.includes("["),
    );
    const missing = real.filter((href) => !indexed.includes(href));
    expect(missing).toEqual([]);
  });

  it("o Índice não aponta para tela que não existe", () => {
    const real = new Set([...pages(join(APP, "(app)")), "/kids", "/kids/parear", "/offline"]);
    expect(indexed.filter((href) => !real.has(href))).toEqual([]);
  });

  it("todo item do menu e da barra de baixo está no Índice", () => {
    for (const { href } of [...NAV_GROUPS.flatMap((group) => group.items), ...BOTTOM_ITEMS]) {
      expect(indexed, href).toContain(href);
    }
  });

  it("a barra de baixo tem 3 destinos (mais Criar e Menu, 5 lugares)", () => {
    expect(BOTTOM_ITEMS).toHaveLength(3);
  });

  it("não repete destino no Índice nem no menu", () => {
    expect(new Set(indexed).size).toBe(indexed.length);
    const menu = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href));
    expect(new Set(menu).size).toBe(menu.length);
  });

  it("o caminho do cabeçalho acha o capítulo mais específico", () => {
    expect(locate("/dinheiro/cartoes")).toEqual({ chapter: "Finanças", label: "Cartões" });
    expect(locate("/treinos/fichas/abc")).toEqual({ chapter: "Treino e saúde", label: "Treinos" });
    expect(locate("/nao-existe")).toBeUndefined();
  });

  it("o item do menu fica ativo nas telas filhas, sem confundir prefixos", () => {
    expect(isActive("/tarefas", "/tarefas/rotinas")).toBe(true);
    expect(isActive("/hoje", "/hojeamanha")).toBe(false);
  });
});
