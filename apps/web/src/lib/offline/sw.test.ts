import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const SOURCE = readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8");
const PLAN = "11111111-2222-4333-8444-555555555555";

/**
 * Roda o service worker de verdade num sandbox: sem rede, com um conjunto de telas guardadas.
 * Devolve o que o navigate() respondeu: "redirect:<destino>", "cached:<tela>" ou "erro".
 */
async function offline(pathname: string, cached: string[]) {
  const pages = { match: async (path: string) => (cached.includes(path) ? { cached: path } : undefined) };
  const context: Record<string, unknown> = {
    self: { addEventListener() {}, location: { origin: "https://aurevo.test" } },
    caches: { open: async () => pages },
    fetch: async () => {
      throw new Error("sem rede");
    },
    Response: { redirect: (to: string) => ({ redirect: to }) },
    URL,
  };
  runInNewContext(SOURCE, context);
  const navigate = context.navigate as (request: { url: string }) => Promise<{ redirect?: string; cached?: string }>;
  try {
    const result = await navigate({ url: `https://aurevo.test${pathname}` });
    return result.redirect ? `redirect:${result.redirect}` : `cached:${result.cached}`;
  } catch {
    return "erro";
  }
}

const ALL = ["/treinos/treinar", "/treinos/guardado", "/offline"];

describe("service worker: Treinos sem internet (RN-203)", () => {
  it("Fichas e Exercícios abrem a tela de leitura guardada", async () => {
    expect(await offline("/treinos", ALL)).toBe("redirect:/treinos/guardado");
    expect(await offline("/treinos/exercicios", ALL)).toBe("redirect:/treinos/guardado?aba=exercicios");
    expect(await offline(`/treinos/fichas/${PLAN}`, ALL)).toBe(`redirect:/treinos/guardado?ficha=${PLAN}`);
  });

  it("a própria tela guardada e a de treinar abrem direto", async () => {
    expect(await offline("/treinos/guardado", ALL)).toBe("cached:/treinos/guardado");
    expect(await offline("/treinos/treinar", ALL)).toBe("cached:/treinos/treinar");
  });

  it("Programa, Evolução e uma ficha de id estranho levam para treinar", async () => {
    expect(await offline("/treinos/programa", ALL)).toBe("redirect:/treinos/treinar");
    expect(await offline("/treinos/evolucao", ALL)).toBe("redirect:/treinos/treinar");
    expect(await offline("/treinos/fichas/abc/extra", ALL)).toBe("redirect:/treinos/treinar");
    expect(await offline("/treinos/fichas/nao-e-id", ALL)).toBe("redirect:/treinos/treinar");
  });

  it("se a tela de leitura ainda não foi guardada, cai na de treinar como antes", async () => {
    expect(await offline("/treinos/exercicios", ["/treinos/treinar", "/offline"])).toBe("redirect:/treinos/treinar");
  });

  it("sem nenhuma tela de treinos guardada, mostra o aviso de sem conexão", async () => {
    expect(await offline("/treinos", ["/offline"])).toBe("cached:/offline");
  });
});
