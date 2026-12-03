/** Etiquetas e etapas de uma tarefa (RN-150 e RN-151). */

export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 20;
export const MAX_STEPS = 20;
export const MAX_STEP_LENGTH = 100;

/** Letra ou número no começo; depois também espaço e hífen. */
export const TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} -]*$/u;
export const STEP_ID_PATTERN = /^[a-z0-9]{4,12}$/;

export interface TaskStep {
  id: string;
  title: string;
  done: boolean;
}

/**
 * "Casa, #Saúde  , casa" vira ["casa", "saúde"]: minúscula, sem "#", sem repetição. O que não
 * serve (símbolos, passa de 20 letras) é ignorado, e só as primeiras 5 ficam.
 */
export function parseTags(text: string): string[] {
  const tags: string[] = [];
  for (const part of text.split(/[,;\n]/)) {
    const tag = part.trim().replace(/^#+/, "").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
    if (!tag || tag.length > MAX_TAG_LENGTH || !TAG_PATTERN.test(tag) || tags.includes(tag)) continue;
    tags.push(tag);
    if (tags.length === MAX_TAGS) break;
  }
  return tags;
}

/** Sem acento nem maiúscula, para comparar etiquetas. */
const flat = (tag: string) => tag.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const hasTag = (tags: readonly string[] | null | undefined, wanted: string) =>
  Boolean(tags?.some((tag) => flat(tag) === flat(wanted)));

/** Todas as etiquetas em uso, da mais usada à menos, para oferecer como filtro. */
export function tagsInUse(lists: ReadonlyArray<readonly string[] | null | undefined>): string[] {
  const counts = new Map<string, number>();
  for (const tags of lists) for (const tag of tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR")).map(([tag]) => tag);
}

/**
 * As linhas escritas viram etapas. Uma linha com o mesmo texto de uma etapa que já existia
 * mantém o id e se estava feita; as outras nascem abertas. Linhas vazias saem e o excesso é cortado.
 */
export function buildSteps(
  text: string,
  existing: readonly TaskStep[],
  newId: () => string,
): TaskStep[] {
  const unused = [...existing];
  const steps: TaskStep[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const title = raw.trim().replace(/^[-*•]\s+/, "").slice(0, MAX_STEP_LENGTH).trim();
    if (!title) continue;
    const at = unused.findIndex((step) => step.title === title);
    const kept = at >= 0 ? unused.splice(at, 1)[0]! : null;
    steps.push(kept ?? { id: newId(), title, done: false });
    if (steps.length === MAX_STEPS) break;
  }
  return steps;
}

/** As etapas de volta em linhas, para editar. */
export const stepsText = (steps: readonly TaskStep[] | null | undefined) =>
  (steps ?? []).map((step) => step.title).join("\n");

export function stepsProgress(steps: readonly TaskStep[] | null | undefined) {
  const total = steps?.length ?? 0;
  const done = steps?.filter((step) => step.done).length ?? 0;
  return { done, total, complete: total > 0 && done === total };
}

/** Um id curto e legível para uma etapa nova. */
export function newStepId(random: () => number = Math.random): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 8 }, () => chars[Math.floor(random() * chars.length)]).join("");
}
