import { describe, expect, it } from "vitest";
import { ingredientsForMarket } from "./shopping";

const ing = (title: string, quantity: string | null = null, doneAt: string | null = null) => ({ title, quantity, doneAt });

describe("ingredientes da receita para o Mercado (RN-207)", () => {
  it("leva o que falta, com a quantidade", () => {
    expect(ingredientsForMarket([ing("Farinha", "2 xícaras"), ing("Ovos", "3")], [])).toEqual([
      { title: "Farinha", quantity: "2 xícaras" },
      { title: "Ovos", quantity: "3" },
    ]);
  });

  it("o que já está aberto no Mercado não entra de novo, sem ligar para maiúsculas e acentos", () => {
    expect(ingredientsForMarket([ing("Açúcar"), ing("Leite")], [{ title: "acucar" }])).toEqual([{ title: "Leite", quantity: null }]);
  });

  it("ingrediente repetido na receita vale uma vez; o já marcado fica de fora", () => {
    expect(ingredientsForMarket([ing("Sal"), ing("sal"), ing("Manteiga", null, "2026-12-15T10:00:00Z")], [])).toEqual([
      { title: "Sal", quantity: null },
    ]);
  });

  it("sem ingredientes ou com tudo já no Mercado, não sobra nada", () => {
    expect(ingredientsForMarket([], [])).toEqual([]);
    expect(ingredientsForMarket([ing("Ovos")], [{ title: "ovos" }])).toEqual([]);
  });
});
