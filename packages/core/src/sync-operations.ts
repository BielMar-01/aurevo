/** As operações que o aparelho envia ao servidor e o que se pode pedir na sincronização. */
import { z } from "zod";
import { JOURNAL_KINDS, JOURNAL_MAX } from "./journal";
import { TIME_PATTERN, timeInSaoPaulo, todayInSaoPaulo } from "./day";
import { MAX_CENTS } from "./money-input";
import { ART_KEYS, NO_ART, type ArtKey } from "./art";
import { loggedExercisesSchema, workoutLogSchema } from "./workout-session";
import { daysBetween, MAX_PAUSE_DAYS, MAX_TRACKER_DAYS } from "./habit";
import { DAY_PERIOD_KEYS, type DayPeriod } from "./period";
import {
  MAX_STEP_LENGTH,
  MAX_STEPS,
  MAX_TAG_LENGTH,
  MAX_TAGS,
  STEP_ID_PATTERN,
  TAG_PATTERN,
} from "./task-extras";
import { recipeStepsSchema } from "./recipe";
import { COUPLE_PARTS, type CouplePart } from "./couple-day";

/** RN-045. */
export const LISTS = { market: "Mercado", house: "Casa", wishes: "Desejos" } as const;
export type ListKey = keyof typeof LISTS;
export const isFixedList = (list: string): list is ListKey => Object.hasOwn(LISTS, list);
/** Listas em que cada item pode ter um preço estimado. */
export const PRICED_LISTS: readonly ListKey[] = ["market", "wishes"];

/** Espaços em que dá para compartilhar tarefas e listas. */
export const SHARED_SPACES = { couple: "Casal", family: "Família" } as const;
export type SharedSpace = keyof typeof SHARED_SPACES;

const sharedSpace = z.enum(["couple", "family"]);
const art = z.enum(ART_KEYS as [ArtKey, ...ArtKey[]]);
/** Uma das três fixas ou o id de uma lista criada pela pessoa. */
const listRef = z.union([z.enum(["market", "house", "wishes"]), z.guid()]);
const price = z.number().int().min(0).max(MAX_CENTS);
const title = z.string().trim().min(1).max(200);
const listName = z.string().trim().min(1).max(40);
const weekdays = z
  .array(z.number().int().min(0).max(6))
  .min(1)
  .max(7)
  .refine((days) => new Set(days).size === days.length, "dia repetido");

const tracker = z.object({
  target: z.number().int().min(1).max(100000),
  unit: z.string().trim().min(1).max(20).optional(),
  start: z.iso.date(),
  end: z.iso.date(),
  mode: z.enum(["each", "joint"]),
});

/**
 * Operações offline de Hoje e Listas (RN-101 e RN-104).
 * Cada uma descreve a intenção e pode ser reenviada sem mudar o resultado.
 */
const base = { id: z.guid(), itemId: z.guid() };
const instant = z.iso.datetime({ offset: true });

/** Campos que podem ser escolhidos ao criar e ao editar um item. */
const details = {
  /** Horário da tarefa. O dueAt já vem nesse horário. */
  time: z.string().regex(TIME_PATTERN).optional(),
  repeat: z.enum(["daily", "weekly", "monthly"]).optional(),
  every: z.number().int().min(2).max(99).optional(),
  weekdays: weekdays.optional(),
  until: z.iso.date().optional(),
  /** RN-048: de quem é a vez, só em tarefa compartilhada. */
  assignee: z.guid().optional(),
  rotation: z
    .array(z.guid())
    .min(2)
    .max(12)
    .refine((ids) => new Set(ids).size === ids.length, "pessoa repetida")
    .optional(),
  quantity: z.string().trim().min(1).max(20).optional(),
  /** RN-041: meta do hábito. Sem as duas, é todo dia. */
  habitDays: weekdays.optional(),
  timesPerWeek: z.number().int().min(1).max(6).optional(),
  /** Meta com quantidade e período. Não combina com a frequência acima. */
  tracker: tracker.optional(),
  /** Horário do lembrete do hábito ("HH:MM"). */
  reminder: z.string().regex(TIME_PATTERN).optional(),
  /** Etiquetas da tarefa, já limpas (minúsculas, sem repetição). */
  tags: z.array(z.string().min(1).max(MAX_TAG_LENGTH).regex(TAG_PATTERN)).max(MAX_TAGS).optional(),
  /** Etapas da tarefa. Não combinam com repetição. */
  steps: z
    .array(
      z.object({
        id: z.string().regex(STEP_ID_PATTERN),
        title: z.string().trim().min(1).max(MAX_STEP_LENGTH),
        done: z.boolean(),
      }),
    )
    .max(MAX_STEPS)
    .refine((steps) => new Set(steps.map((s) => s.id)).size === steps.length, "etapa repetida")
    .optional(),
  /** Pausa do hábito, com o primeiro e o último dia. */
  pause: z.object({ from: z.iso.date(), to: z.iso.date() }).optional(),
  /** Período do dia, só em tarefa e hábito. */
  period: z.enum(DAY_PERIOD_KEYS as [DayPeriod, ...DayPeriod[]]).optional(),
  /** Área de trabalho, só em tarefa e hábito; sem ela, é pessoal. */
  area: z.literal("work").optional(),
};

type Details = z.infer<z.ZodObject<typeof details>> & {
  kind: "task" | "habit" | "list_item";
  dueAt?: string | null;
};

function checkDetails(op: Details, context: z.RefinementCtx) {
  const fail = (message: string) => context.addIssue({ code: "custom", message });
  const hasRule = op.every !== undefined || op.weekdays || op.until;
  if (op.repeat && !(op.kind === "task" && op.dueAt)) fail("repetição pede data");
  if (op.time && !(op.kind === "task" && op.dueAt && timeInSaoPaulo(op.dueAt) === op.time)) {
    fail("o horário pede uma tarefa com data nele");
  }
  if (hasRule && !op.repeat) fail("falta a repetição");
  if (op.weekdays && op.repeat !== "weekly") fail("dias da semana só na repetição semanal");
  if (op.until && op.dueAt && op.until < todayInSaoPaulo(new Date(op.dueAt))) {
    fail("o fim vem antes do começo");
  }
  if ((op.assignee || op.rotation) && op.kind !== "task") fail("responsável só em tarefa");
  if (op.rotation && !(op.assignee && op.rotation.includes(op.assignee))) {
    fail("a vez precisa ser de alguém do rodízio");
  }
  if (op.quantity && op.kind !== "list_item") fail("quantidade só em item de lista");
  if (op.period && op.kind === "list_item") fail("período só em tarefa e hábito");
  if (op.area && op.kind === "list_item") fail("área só em tarefa e hábito");
  if (op.reminder && op.kind !== "habit") fail("lembrete só em hábito");
  if ((op.tags?.length || op.steps?.length) && op.kind !== "task") fail("etiquetas e etapas só em tarefa");
  if (op.steps?.length && op.repeat) fail("etapas não combinam com repetição");
  if (op.tags && new Set(op.tags).size !== op.tags.length) fail("etiqueta repetida");
  if (op.pause) {
    if (op.kind !== "habit") fail("pausa só em hábito");
    else if (op.pause.to < op.pause.from) fail("o fim da pausa vem antes do começo");
    else if (daysBetween(op.pause.from, op.pause.to) > MAX_PAUSE_DAYS) fail("pausa longa demais");
  }
  if ((op.habitDays || op.timesPerWeek) && op.kind !== "habit") fail("meta só em hábito");
  if (op.habitDays && op.timesPerWeek) fail("escolha um tipo de meta");
  if (op.tracker) {
    if (op.kind !== "habit") fail("meta só em hábito");
    if (op.habitDays || op.timesPerWeek) fail("escolha um tipo de meta");
    const length = daysBetween(op.tracker.start, op.tracker.end);
    if (length < 1) fail("o fim vem antes do começo");
    if (length > MAX_TRACKER_DAYS) fail("a meta é longa demais");
  }
}

export const operationSchema = z.discriminatedUnion("type", [
  z
    .object({
      ...base,
      ...details,
      type: z.literal("create"),
      kind: z.enum(["task", "habit", "list_item"]),
      title,
      /** Ilustração. Depois de criado, muda por setImage, para uma edição não a apagar. */
      art: art.optional(),
      dueAt: instant.nullable(),
      createdAt: instant,
      // Opcionais: filas salvas por versões anteriores não os têm.
      list: listRef.optional(),
      priceCents: price.optional(),
      /** Criado já compartilhado. Sem isso, nasce "Só você" (RN-031). */
      shared: z.boolean().optional(),
      /** Em qual espaço; filas antigas só conheciam o Casal. */
      to: sharedSpace.optional(),
      /** Subtarefa: o id da tarefa mãe. */
      parentId: z.guid().optional(),
    })
    .superRefine(checkDetails)
    .refine((op) => !op.parentId || (op.kind === "task" && !op.repeat && op.parentId !== op.itemId), "subtarefa só em tarefa, sem repetição")
    .refine((op) => !op.assignee || op.shared || op.to, "responsável só em tarefa compartilhada")
    .refine((op) => (op.kind === "list_item") === Boolean(op.list), "lista só em item de lista")
    .refine(
      (op) =>
        op.priceCents === undefined ||
        (op.list && (!isFixedList(op.list) || PRICED_LISTS.includes(op.list))),
      "esta lista não tem preço",
    ),
  /** Substitui o que dá para editar: o que não vier fica vazio. */
  z
    .object({
      ...base,
      ...details,
      type: z.literal("edit"),
      kind: z.enum(["task", "habit", "list_item"]),
      title,
      dueAt: instant.nullable().optional(),
    })
    .superRefine(checkDetails),
  z.object({
    ...base,
    type: z.literal("setDone"),
    doneAt: instant.nullable(),
    /** Id da próxima tarefa, caso esta se repita. Vem do aparelho para valer offline. */
    nextId: z.guid().optional(),
  }),
  z.object({ ...base, type: z.literal("setPrice"), priceCents: price.nullable() }),
  /** RN-035: passa entre "Só você" e um espaço compartilhado. */
  z.object({ ...base, type: z.literal("setShared"), shared: z.boolean(), to: sharedSpace.optional() }),
  z.object({ ...base, type: z.literal("delete"), deletedAt: instant }),
  /** Desfaz uma exclusão. */
  z.object({ ...base, type: z.literal("restore") }),
  /** Adia: muda o dia e mantém o horário, a repetição e o responsável. */
  z.object({ ...base, type: z.literal("setDue"), day: z.iso.date() }),
  z
    .object({
      ...base,
      type: z.literal("setCheck"),
      day: z.iso.date(),
      checked: z.boolean(),
      /** Quanto foi feito no dia. Sem isso, marcar não muda a quantidade que já houver. */
      amount: z.number().int().min(1).max(100000).optional(),
      /** Anotação do dia, só de quem escreve. Ausente mantém; vazia apaga. */
      note: z.string().trim().max(200).optional(),
    })
    .refine(
      (op) => op.note === undefined || (op.checked && op.amount !== undefined),
      "anotação pede o dia feito",
    ),
  /** "none" tira a ilustração e impede a sugerida pelo nome. */
  z.object({ ...base, type: z.literal("setImage"), art: art.or(z.literal(NO_ART)).nullable() }),
  /** Marca ou desmarca um dia do devocional (o itemId só identifica a operação). */
  z.object({ ...base, type: z.literal("setDevotional"), day: z.iso.date(), done: z.boolean() }),
  /** Diário e reflexão do devocional: grava o texto do dia; vazio apaga (o itemId só identifica a operação). */
  z.object({ ...base, type: z.literal("saveJournal"), day: z.iso.date(), kind: z.enum(JOURNAL_KINDS), body: z.string().max(JOURNAL_MAX) }),
  /** Dia do casal: cada pessoa marca a sua parte (o itemId é o id do espaço do Casal). */
  z.object({ ...base, type: z.literal("setCoupleDay"), day: z.iso.date(), part: z.enum(COUPLE_PARTS as [CouplePart, ...CouplePart[]]), done: z.boolean() }),
  /** Dia do casal: a resposta escrita da pergunta do dia; nula ou vazia apaga (itemId é o id do espaço do Casal). */
  z.object({ ...base, type: z.literal("setCoupleAnswer"), day: z.iso.date(), answer: z.string().max(500).nullable() }),
  /** Marca ou desmarca uma etapa da tarefa. */
  z.object({ ...base, type: z.literal("setStep"), stepId: z.string().regex(STEP_ID_PATTERN), done: z.boolean() }),
  // Nas operações de lista, itemId é o id da lista.
  z.object({
    ...base,
    type: z.literal("createList"),
    name: listName,
    priced: z.boolean(),
    createdAt: instant,
    to: sharedSpace.optional(),
    /** Receita: os itens são os ingredientes e a lista ganha o passo a passo. */
    recipe: z.boolean().optional(),
  }),
  /** Troca o passo a passo da receita inteiro: reordenar, editar e apagar mandam a lista nova. */
  z.object({ ...base, type: z.literal("setListSteps"), steps: recipeStepsSchema }),
  z.object({ ...base, type: z.literal("renameList"), name: listName }),
  /** Liga ou desliga "é uma receita" numa lista criada. Desligar apaga o passo a passo. */
  z.object({ ...base, type: z.literal("setListRecipe"), recipe: z.boolean() }),
  /** Ícone da lista criada; nulo tira o ícone. */
  z.object({ ...base, type: z.literal("setListIcon"), art: art.nullable() }),
  z.object({ ...base, type: z.literal("setListShared"), to: sharedSpace.optional() }),
  z.object({ ...base, type: z.literal("deleteList"), deletedAt: instant }),
  // Nas operações de treino, itemId é o id do treino terminado.
  z.object({ ...base, type: z.literal("logWorkout"), log: workoutLogSchema }),
  /** Troca os exercícios e séries de um treino já guardado (RN-215). O dia, a duração e o nome não mudam. */
  z.object({ ...base, type: z.literal("editWorkout"), exercises: loggedExercisesSchema }),
  z.object({ ...base, type: z.literal("deleteWorkout") }),
]);

export type Operation = z.infer<typeof operationSchema>;

export const SYNC_BATCH_SIZE = 50;

export const syncRequestSchema = z.object({
  /** Dono da fila: o servidor recusa se a sessão for de outra pessoa. */
  userId: z.guid(),
  /** Validadas uma a uma, para uma operação inválida não travar as outras. */
  operations: z.array(z.looseObject({ id: z.guid() })).max(SYNC_BATCH_SIZE),
});

export interface SyncResult {
  id: string;
  status: "applied" | "rejected";
}
