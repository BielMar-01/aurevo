import { z } from "zod";

/** Receitas: uma lista criada marcada como receita tem ingredientes (os itens) e o passo a passo. */
export const MAX_RECIPE_STEPS = 30;
export const MAX_RECIPE_STEP_TITLE = 80;
export const MAX_RECIPE_STEP_TEXT = 2000;
export const RECIPE_STEP_ID = /^[a-z0-9]{4,12}$/;

export const recipeStepSchema = z.object({
  id: z.string().regex(RECIPE_STEP_ID),
  title: z.string().trim().min(1).max(MAX_RECIPE_STEP_TITLE),
  text: z.string().max(MAX_RECIPE_STEP_TEXT),
});

/** Cada id aparece uma vez. */
export const recipeStepsSchema = z
  .array(recipeStepSchema)
  .max(MAX_RECIPE_STEPS)
  .refine((steps) => new Set(steps.map((step) => step.id)).size === steps.length, "passo repetido");

export type RecipeStep = z.infer<typeof recipeStepSchema>;

/** O id vem do aparelho, para a operação valer sem rede. */
export const newRecipeStepId = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

/** O nome sugerido para o próximo passo: "Passo 3". */
export const nextStepTitle = (steps: RecipeStep[]) => `Passo ${steps.length + 1}`;

/** Sobe (-1) ou desce (1) um passo. No começo ou no fim, nada muda. */
export function moveRecipeStep(steps: RecipeStep[], id: string, direction: -1 | 1): RecipeStep[] {
  const from = steps.findIndex((step) => step.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= steps.length) return steps;
  const next = [...steps];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

/** Troca ou acrescenta um passo, mantendo a ordem. */
export function saveRecipeStep(steps: RecipeStep[], step: RecipeStep): RecipeStep[] {
  const known = steps.some((other) => other.id === step.id);
  return known ? steps.map((other) => (other.id === step.id ? step : other)) : [...steps, step];
}
