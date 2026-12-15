import { describe, expect, it } from "vitest";
import { applyOperations, operationSchema, type Operation, type TodayData } from "./sync";
import { moveRecipeStep, nextStepTitle, recipeStepsSchema, saveRecipeStep, type RecipeStep } from "./recipe";

const step = (id: string, title = id, text = ""): RecipeStep => ({ id, title, text });
const A = step("aaaa1111", "Massa", "Misture tudo.");
const B = step("bbbb2222", "Recheio");
const C = step("cccc3333", "Cobertura");

describe("passo a passo da receita", () => {
  it("sobe e desce passos; nas pontas nada muda", () => {
    expect(moveRecipeStep([A, B, C], B.id, -1).map((s) => s.id)).toEqual([B.id, A.id, C.id]);
    expect(moveRecipeStep([A, B, C], B.id, 1).map((s) => s.id)).toEqual([A.id, C.id, B.id]);
    expect(moveRecipeStep([A, B, C], A.id, -1)).toEqual([A, B, C]);
    expect(moveRecipeStep([A, B, C], C.id, 1)).toEqual([A, B, C]);
    expect(moveRecipeStep([A, B, C], "nenhum", 1)).toEqual([A, B, C]);
  });

  it("salva trocando o passo conhecido ou acrescentando no fim", () => {
    expect(saveRecipeStep([A, B], { ...B, text: "Creme" })[1]!.text).toBe("Creme");
    expect(saveRecipeStep([A, B], C).map((s) => s.id)).toEqual([A.id, B.id, C.id]);
  });

  it("sugere o título do próximo passo", () => {
    expect(nextStepTitle([])).toBe("Passo 1");
    expect(nextStepTitle([A, B])).toBe("Passo 3");
  });

  it("valida título, tamanho, quantidade e ids repetidos", () => {
    expect(recipeStepsSchema.safeParse([A, B]).success).toBe(true);
    expect(recipeStepsSchema.safeParse([step("aaaa1111", "  ")]).success).toBe(false);
    expect(recipeStepsSchema.safeParse([A, A]).success).toBe(false);
    expect(recipeStepsSchema.safeParse([step("x", "Curto")]).success).toBe(false);
    expect(recipeStepsSchema.safeParse([step("aaaa1111", "ok", "x".repeat(2001))]).success).toBe(false);
    const many = Array.from({ length: 31 }, (_, n) => step(`id${String(n).padStart(4, "0")}`));
    expect(recipeStepsSchema.safeParse(many).success).toBe(false);
  });
});

describe("receita como operação offline", () => {
  const list = "00000000-0000-4000-8000-000000000601";
  const op = (n: number, rest: Record<string, unknown>) =>
    ({ id: `00000000-0000-4000-8000-0000000008${n}0`, itemId: list, ...rest }) as Operation;
  const data: TodayData = { tasks: [], habits: [] };
  const create = (recipe: boolean) =>
    op(1, { type: "createList", name: "Bolo", priced: false, createdAt: "2026-11-10T15:00:00Z", recipe });

  it("a receita guarda os passos na ordem enviada, e reenviar não duplica", () => {
    const queue = [
      create(true),
      op(2, { type: "setListSteps", steps: [A, B] }),
      op(3, { type: "setListSteps", steps: [B, A, C] }),
    ];
    const result = applyOperations(data, queue).lists![0]!;
    expect(result.recipe).toBe(true);
    expect(result.steps!.map((s) => s.id)).toEqual([B.id, A.id, C.id]);
    expect(applyOperations(data, [...queue, ...queue]).lists).toHaveLength(1);
  });

  it("uma lista comum ignora passos", () => {
    const result = applyOperations(data, [create(false), op(2, { type: "setListSteps", steps: [A] })]).lists![0]!;
    expect(result.steps).toBeUndefined();
  });

  it("a operação recusa passos inválidos", () => {
    expect(operationSchema.safeParse(op(2, { type: "setListSteps", steps: [step("aaaa1111", "")] })).success).toBe(false);
    expect(operationSchema.safeParse(op(2, { type: "setListSteps", steps: [] })).success).toBe(true);
  });
});

describe("converter lista em receita e voltar (RN-209)", () => {
  const list = "00000000-0000-4000-8000-000000000601";
  const op = (n: number, rest: Record<string, unknown>) =>
    ({ id: `00000000-0000-4000-8000-0000000009${n}0`, itemId: list, ...rest }) as Operation;
  const data: TodayData = { tasks: [], habits: [] };
  const plain = op(1, { type: "createList", name: "Jantar", priced: false, createdAt: "2026-11-10T15:00:00Z" });

  it("a lista comum vira receita sem passos, com os itens como ingredientes", () => {
    const result = applyOperations(data, [plain, op(2, { type: "setListRecipe", recipe: true })]).lists![0]!;
    expect(result.recipe).toBe(true);
    expect(result.steps).toEqual([]);
    expect(result.name).toBe("Jantar");
  });

  it("depois de virar receita, aceita passos", () => {
    const result = applyOperations(data, [plain, op(2, { type: "setListRecipe", recipe: true }), op(3, { type: "setListSteps", steps: [A, B] })]).lists![0]!;
    expect(result.steps!.map((s) => s.id)).toEqual([A.id, B.id]);
  });

  it("voltar a ser lista comum apaga os passos e a marca", () => {
    const queue = [plain, op(2, { type: "setListRecipe", recipe: true }), op(3, { type: "setListSteps", steps: [A] }), op(4, { type: "setListRecipe", recipe: false })];
    const result = applyOperations(data, queue).lists![0]!;
    expect(result.recipe).toBeUndefined();
    expect(result.steps).toBeUndefined();
  });

  it("ligar de novo não apaga os passos que já existem (reenvio da fila)", () => {
    const queue = [plain, op(2, { type: "setListRecipe", recipe: true }), op(3, { type: "setListSteps", steps: [A] })];
    const result = applyOperations(data, [...queue, op(4, { type: "setListRecipe", recipe: true })]).lists![0]!;
    expect(result.steps).toHaveLength(1);
  });

  it("numa lista que não existe, não faz nada; e o formato é conferido", () => {
    expect(applyOperations(data, [op(2, { type: "setListRecipe", recipe: true })]).lists ?? []).toEqual([]);
    expect(operationSchema.safeParse(op(2, { type: "setListRecipe", recipe: true })).success).toBe(true);
    expect(operationSchema.safeParse(op(2, { type: "setListRecipe" })).success).toBe(false);
    expect(operationSchema.safeParse(op(2, { type: "setListRecipe", recipe: "sim" })).success).toBe(false);
  });
});
