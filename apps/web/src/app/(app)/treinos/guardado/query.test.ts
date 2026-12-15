import { describe, expect, it } from "vitest";
import { parseQuery, savedHref } from "./query";

describe("endereço da tela de fichas e exercícios guardados", () => {
  it("sem pedido, abre a lista de fichas", () => {
    expect(parseQuery("")).toEqual({ tab: "fichas", plan: null, exercise: null });
  });

  it("lê a aba, a ficha e o exercício", () => {
    expect(parseQuery("?aba=exercicios&exercicio=supino-reto")).toEqual({ tab: "exercicios", plan: null, exercise: "supino-reto" });
    expect(parseQuery("?ficha=abc")).toEqual({ tab: "fichas", plan: "abc", exercise: null });
  });

  it("uma aba desconhecida volta para as fichas e um valor enorme é cortado", () => {
    expect(parseQuery("?aba=outra").tab).toBe("fichas");
    expect(parseQuery(`?ficha=${"x".repeat(500)}`).plan).toHaveLength(80);
  });

  it("monta o endereço de cada visão", () => {
    expect(savedHref({})).toBe("/treinos/guardado");
    expect(savedHref({ aba: "exercicios" })).toBe("/treinos/guardado?aba=exercicios");
    expect(savedHref({ ficha: "a b" })).toBe("/treinos/guardado?ficha=a+b");
  });
});
