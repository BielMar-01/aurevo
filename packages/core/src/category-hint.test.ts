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

describe("suggestCategory com descrição de extrato", () => {
  it("acha o lugar no meio do texto do banco, sem número nem prefixo", () => {
    expect(suggest("COMPRA CARTAO 4421 PAO DE ACUCAR SP")).toBe("Mercado");
    expect(suggest("PIX ENVIADO UBER *TRIP 9981")).toBe("Transporte");
    expect(suggest("Pagamento Farmacia Sao Joao Ltda")).toBe("Saúde");
  });
  it("só o ruído do banco não sugere nada", () => {
    expect(suggest("COMPRA CARTAO 1234 PIX")).toBeNull();
    expect(suggest("Lugar desconhecido XYZ")).toBeNull();
  });
  it("entre vários lugares, vence quem tem mais palavras em comum", () => {
    const history = [spent("Farmácia Popular", "Saúde"), spent("Popular Mercado", "Mercado")];
    expect(suggestCategory(history, "expense", "COMPRA POPULAR MERCADO CENTRO", ALLOWED)).toBe("Mercado");
  });
});
