import { describe, expect, it } from "vitest";
import { suggestCategory, type CategoryHint } from "./category-hint";

const spent = (description: string, category: string): CategoryHint => ({
  type: "expense",
  description,
  category,
});
const ALLOWED = ["Mercado", "Transporte", "Lazer", "Saúde"];
const HISTORY = [
  spent("Farmácia São João", "Saúde"),
  spent("Uber", "Lazer"),
  spent("Uber", "Transporte"),
  spent("Uber", "Transporte"),
  spent("Pão de Açúcar", "Mercado"),
  { type: "income", description: "Venda do sofá", category: "Outras" } satisfies CategoryHint,
];
const suggest = (typed: string) => suggestCategory(HISTORY, "expense", typed, ALLOWED);

describe("suggestCategory", () => {
  it("usa a categoria mais comum da mesma descrição, sem ligar para acento ou maiúscula", () => {
    expect(suggest("  UBER ")).toBe("Transporte");
    expect(suggest("pao de acucar")).toBe("Mercado");
  });

  it("aceita o começo da descrição e a mesma primeira palavra", () => {
    expect(suggest("farm")).toBe("Saúde");
    expect(suggest("farmácia do bairro")).toBe("Saúde");
  });

  it("no empate, vale a usada por último", () => {
    const tie = [spent("Cinema", "Lazer"), spent("Cinema", "Mercado")];
    expect(suggestCategory(tie, "expense", "cinema", ALLOWED)).toBe("Lazer");
  });

  it("não sugere com pouco texto, sem parecido ou por uma primeira palavra curta", () => {
    expect(suggest("ub")).toBeNull();
    expect(suggest("aluguel")).toBeNull();
    expect(suggest("pão francês")).toBeNull();
  });

  it("separa gasto de receita e ignora categoria que saiu das opções", () => {
    expect(suggest("venda do sofá")).toBeNull();
    expect(suggestCategory(HISTORY, "expense", "uber", ["Lazer"])).toBe("Lazer");
    expect(suggestCategory(HISTORY, "expense", "uber", [])).toBeNull();
  });
});
