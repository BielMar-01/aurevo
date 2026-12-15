import { z } from "zod";
import { dueAtFromDay, startOfDay, TIME_PATTERN, timeInSaoPaulo, todayInSaoPaulo } from "./day";
import { MAX_CENTS } from "./money-input";
import { ART_KEYS, NO_ART, type ArtKey } from "./art";
import type { Modality, Muscle, SheetEntry } from "./workout";
import { lastSets, workoutLogSchema, type LastSets, type SavedWorkout } from "./workout-session";
import { daysBetween, MAX_PAUSE_DAYS, MAX_TRACKER_DAYS, type HabitGoal, type Tracker } from "./habit";
import { DAY_PERIOD_KEYS, type DayPeriod } from "./period";
import { nextTaskDay, type RepeatRule, type TaskRepeat } from "./recurrence";
import { MAX_STEP_LENGTH, MAX_STEPS, MAX_TAG_LENGTH, MAX_TAGS, STEP_ID_PATTERN, TAG_PATTERN, type TaskStep } from "./task-extras";
import { rememberBought, type BoughtItem } from "./shopping";
import { recipeStepsSchema, type RecipeStep } from "./recipe";
import { COUPLE_PARTS, type CouplePart, type CoupleMark } from "./couple-day";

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
  /** Dia do casal: cada pessoa marca a sua parte (o itemId é o id do espaço do Casal). */
  z.object({ ...base, type: z.literal("setCoupleDay"), day: z.iso.date(), part: z.enum(COUPLE_PARTS as [CouplePart, ...CouplePart[]]), done: z.boolean() }),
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
  /** Ícone da lista criada; nulo tira o ícone. */
  z.object({ ...base, type: z.literal("setListIcon"), art: art.nullable() }),
  z.object({ ...base, type: z.literal("setListShared"), to: sharedSpace.optional() }),
  z.object({ ...base, type: z.literal("deleteList"), deletedAt: instant }),
  // Nas operações de treino, itemId é o id do treino terminado.
  z.object({ ...base, type: z.literal("logWorkout"), log: workoutLogSchema }),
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

/** Presentes só quando o item é compartilhado. */
export interface Sharing {
  shared?: boolean;
  /** Ausente no que foi guardado quando só havia o Casal. */
  space?: SharedSpace;
  /** Quem criou, quando não foi a própria pessoa. */
  author?: string | null;
  canDelete?: boolean;
}

export interface Task extends Sharing {
  id: string;
  title: string;
  dueAt: string | null;
  /** "HH:MM" quando a tarefa tem horário. */
  time?: string | null;
  doneAt: string | null;
  createdAt: string;
  repeat?: TaskRepeat | null;
  every?: number | null;
  weekdays?: number[] | null;
  until?: string | null;
  /** Id de quem está com a vez. */
  assignee?: string | null;
  rotation?: string[] | null;
  /** Dia combinado de uma repetição mensal. */
  repeatDay?: number | null;
  /** Período do dia escolhido; sem ele, vale o do horário. */
  period?: DayPeriod | null;
  /** "work" para a área de trabalho; sem ela, pessoal. */
  area?: "work" | null;
  /** "photo:caminho" quando há uma foto anexada. */
  image?: string | null;
  /** Subtarefa: o id da tarefa mãe. */
  parentId?: string | null;
  tags?: string[] | null;
  steps?: TaskStep[] | null;
  /** A tarefa que gerou esta. */
  previousId?: string | null;
}

export interface ListItem extends Sharing {
  id: string;
  /** Chave de uma lista fixa ou id de uma lista criada. */
  list: string;
  title: string;
  quantity?: string | null;
  priceCents: number | null;
  /** "art:nome" ou "photo:caminho". */
  image?: string | null;
  doneAt: string | null;
  createdAt: string;
}

export interface UserList extends Sharing {
  id: string;
  name: string;
  /** Cada item pode ter um preço estimado. */
  priced: boolean;
  /** Chave da galeria; sem ela, a lista fica sem ícone. */
  icon?: ArtKey | null;
  /** Receita: tem passo a passo além dos ingredientes. */
  recipe?: boolean;
  steps?: RecipeStep[];
  createdAt: string;
}

export interface Person {
  id: string;
  name: string;
}

export interface Habit extends HabitGoal, Sharing {
  id: string;
  title: string;
  /** Os dias que a própria pessoa marcou. */
  days: string[];
  tracker?: Tracker | null;
  /** Período do dia escolhido. */
  period?: DayPeriod | null;
  /** "work" para a área de trabalho; sem ela, pessoal. */
  area?: "work" | null;
  /** Horário do lembrete ("HH:MM"). */
  reminder?: string | null;
  /** "art:nome" ou "photo:caminho". */
  image?: string | null;
  /** Anotações da própria pessoa, por dia. */
  notes?: Record<string, string>;
  /** Numa meta compartilhada: quanto as outras pessoas fizeram em cada dia do período. */
  othersByDay?: Record<string, number>;
  /** Quanto a própria pessoa fez em cada dia marcado. */
  amounts?: Record<string, number>;
  /** Numa meta compartilhada: quanto cada outra pessoa fez no período. */
  others?: { name: string; total: number }[];
  /** Nome de quem mais marcou hoje, num hábito compartilhado. */
  doneToday?: string[];
  createdAt: string;
}

/** Os blocos de Hoje que dá para esconder. */
export const TODAY_CARDS = {
  tasks: { label: "Tarefas de hoje", hint: "O atrasado, o do dia e o que não tem data." },
  habits: { label: "Hábitos de hoje", hint: "O que vale marcar hoje e as metas em andamento." },
  money: { label: "Dinheiro livre", hint: "O valor realmente livre e os alertas. Esconda se não quiser ele à vista." },
  bills: { label: "Contas a vencer", hint: "As atrasadas e as dos próximos 7 dias." },
  lists: { label: "Listas", hint: "Quantos itens faltam em cada uma." },
  workouts: { label: "Treinos", hint: "O atalho para treinar. Um treino em andamento aparece mesmo assim." },
  week: { label: "Resumo da semana", hint: "O atalho para os últimos e os próximos 7 dias." },
} as const;
export type TodayCard = keyof typeof TODAY_CARDS;

/** O que é preciso para treinar sem internet. */
export interface WorkoutData {
  plans: {
    id: string;
    name: string;
    entries: SheetEntry[];
    space?: SharedSpace | null;
    author?: string | null;
    /** Ficha mãe: só guarda subfichas. Ausente no que foi guardado antes. */
    group?: boolean;
    /** Subficha: o id da ficha mãe. */
    parentId?: string | null;
  }[];
  custom: { id: string; name: string; muscle: Muscle; modality: Modality; description?: string | null }[];
  /** A última vez de cada exercício, para já vir com a carga. */
  last: LastSets;
  /** Os treinos mais recentes da própria pessoa, do mais novo para o mais antigo. */
  recent: SavedWorkout[];
  /** Os treinos dos últimos dias, para o resumo da semana. Ausente no que foi guardado antes. */
  week?: { id: string; startedAt: string; seconds: number }[];
  /** O hábito marcado ao guardar um treino; null ou ausente: nenhum. */
  habitId?: string | null;
}

export const RECENT_WORKOUTS = 10;

export interface TodayData {
  /** Já passou pela recepção. Ausente no que foi guardado antes dela: vale como já recebida. */
  welcomed?: boolean;
  /** Dispensou os primeiros passos. */
  checklistHidden?: boolean;
  /** Tem pelo menos uma conta no Dinheiro. */
  hasAccounts?: boolean;
  /** Ausente no que foi guardado antes dos treinos. */
  workouts?: WorkoutData;
  /** O que a pessoa escolheu não ver em Hoje. Ausente no que foi guardado antes. */
  hiddenToday?: TodayCard[];
  /** Separar tarefas e hábitos por manhã, tarde e noite. Ausente no que foi guardado antes: desligado. */
  dayPeriods?: boolean;
  /** Mini devocional ligado (recurso opcional). Ausente ou false: nada dele aparece. */
  devotional?: boolean;
  /** Os dias em que a pessoa fez o devocional. Só vem com o devocional ligado. */
  devotionalDays?: string[];
  /** Só em quem está num espaço de Casal: o que cada um já marcou no Dia do casal. */
  coupleDay?: { spaceId: string; mine: CoupleMark[]; partner: CoupleMark[] } | null;
  tasks: Task[];
  habits: Habit[];
  /** Ausente no que foi guardado antes das listas. */
  listItems?: ListItem[];
  lists?: UserList[];
  /** O que já foi comprado antes, para sugerir. Ausente no que foi guardado antes. */
  bought?: BoughtItem[];
  /** null: a pessoa não tem espaço de Casal. partnerName null: ainda sem a outra pessoa. */
  couple?: { partnerName: string | null; people?: Person[] } | null;
  /** null: a pessoa não está numa Família. */
  family?: { otherNames: string[]; people?: Person[] } | null;
  /** Missões do Modo Kids esperando a aprovação desta pessoa. */
  awaitingMissions?: number;
  /** O primeiro nome, para a saudação. Ausente no que foi guardado antes. */
  firstName?: string;
  /** Onde nasce o que é novo. null: a pessoa não escolheu. */
  defaultShare?: SharedSpace | "personal" | null;
}

/**
 * Onde nasce uma tarefa, um hábito ou um item de lista (null: "Só você"). Sem escolha, vale o
 * Casal ou, sem ele, a Família. Quem escolheu um espaço que deixou de ter volta para "Só você":
 * nada vai sozinho para outro grupo de pessoas.
 */
export function defaultSpace(data: TodayData): SharedSpace | null {
  const has = (space: SharedSpace) => Boolean(data[space]);
  const chosen = data.defaultShare;
  if (chosen === "personal") return null;
  if (chosen) return has(chosen) ? chosen : null;
  return has("couple") ? "couple" : has("family") ? "family" : null;
}

/** Em qual espaço compartilhado o item está; null quando é só da pessoa. */
export const spaceOf = (item: Sharing): SharedSpace | null =>
  item.shared ? (item.space ?? "couple") : null;

/** O espaço pedido numa operação, aceitando o formato antigo. */
export const targetOf = (op: { shared?: boolean; to?: SharedSpace }): SharedSpace | null =>
  op.to && op.shared !== false ? op.to : op.shared ? "couple" : null;

const sharingFor = (target: SharedSpace | null) =>
  target ? { shared: true, space: target } : {};

const repeatDayOf = (dueAt: string) => Number(todayInSaoPaulo(new Date(dueAt)).slice(8));

export const ruleOf = (task: Task): RepeatRule | null =>
  task.repeat
    ? { repeat: task.repeat, every: task.every, weekdays: task.weekdays, until: task.until }
    : null;

/** De quem é a vez na próxima repetição. */
function nextAssignee(task: Task): string | null {
  const { rotation, assignee } = task;
  if (!rotation?.length) return assignee ?? null;
  return rotation[(rotation.indexOf(assignee ?? "") + 1) % rotation.length]!;
}

type DetailedOp = Extract<Operation, { type: "create" | "edit" }>;

/** Os campos de repetição e responsável como ficam guardados numa tarefa. */
function taskDetails(op: DetailedOp, dueAt: string | null, anchorDay: number | null) {
  return {
    time: op.time ?? null,
    repeat: op.repeat ?? null,
    every: op.every ?? null,
    weekdays: op.weekdays ?? null,
    until: op.until ?? null,
    repeatDay: op.repeat === "monthly" && dueAt ? (anchorDay ?? repeatDayOf(dueAt)) : null,
    assignee: op.assignee ?? null,
    rotation: op.rotation ?? null,
    period: op.period ?? null,
    area: op.area ?? null,
    tags: op.tags ?? null,
    steps: op.steps ?? null,
  };
}

/** Concluir uma repetida cria a próxima; reabrir remove a que ninguém usou. */
function repeatTask(tasks: Map<string, Task>, task: Task, doneAt: string | null, nextId?: string) {
  const successor = [...tasks.values()].find((other) => other.previousId === task.id);
  if (!doneAt) {
    const used =
      !successor ||
      successor.doneAt ||
      [...tasks.values()].some((other) => other.previousId === successor.id);
    if (!used) tasks.delete(successor.id);
    return;
  }
  const rule = ruleOf(task);
  if (successor || !nextId || !rule || !task.dueAt) return;
  const dueDay = todayInSaoPaulo(new Date(task.dueAt));
  const day = nextTaskDay(
    dueDay,
    rule,
    task.repeatDay ?? repeatDayOf(task.dueAt),
    todayInSaoPaulo(new Date(doneAt)),
  );
  if (!day) return;
  tasks.set(nextId, {
    ...task,
    id: nextId,
    dueAt: dueAtFromDay(day, task.time),
    doneAt: null,
    createdAt: doneAt,
    previousId: task.id,
    assignee: nextAssignee(task),
  });
}

/**
 * Uma exclusão desfeita antes de subir não pode sumir com o item na tela: o par se anula.
 * Se a exclusão já subiu, o item volta na próxima sincronização.
 */
function withoutUndone(operations: Operation[]): Operation[] {
  const undone = new Set<Operation>();
  const deletions = new Map<string, Operation>();
  for (const op of operations) {
    if (op.type === "delete") deletions.set(op.itemId, op);
    if (op.type !== "restore") continue;
    const deletion = deletions.get(op.itemId);
    if (deletion) undone.add(deletion);
    deletions.delete(op.itemId);
  }
  return operations.filter((op) => !undone.has(op));
}

/** Aplica a fila sobre o último estado recebido do servidor. Não altera a entrada. */
export function applyOperations(data: TodayData, operations: Operation[]): TodayData {
  const tasks = new Map(data.tasks.map((task) => [task.id, task]));
  const habits = new Map(data.habits.map((habit) => [habit.id, habit]));
  const listItems = new Map((data.listItems ?? []).map((item) => [item.id, item]));
  const lists = new Map((data.lists ?? []).map((list) => [list.id, list]));
  let bought = data.bought;
  let workouts = data.workouts;
  let devotionalDays = data.devotionalDays ?? [];
  let coupleDay = data.coupleDay;

  for (const op of withoutUndone(operations)) {
    switch (op.type) {
      case "create": {
        const { itemId: id, title, createdAt } = op;
        if (op.kind === "task") {
          if (!tasks.has(id)) {
            tasks.set(id, {
              id,
              title,
              createdAt,
              dueAt: op.dueAt,
              doneAt: null,
              previousId: null,
              parentId: op.parentId ?? null,
              image: op.art ? `art:${op.art}` : null,
              ...taskDetails(op, op.dueAt, null),
              ...sharingFor(targetOf(op)),
            });
          }
        } else if (op.kind === "list_item") {
          if (!listItems.has(id)) {
            const priceCents = op.priceCents ?? null;
            listItems.set(id, {
              id,
              title,
              createdAt,
              list: op.list!,
              quantity: op.quantity ?? null,
              priceCents,
              image: op.art ? `art:${op.art}` : null,
              doneAt: null,
              ...sharingFor(targetOf(op)),
            });
          }
        } else if (!habits.has(id)) {
          habits.set(id, {
            id,
            title,
            createdAt,
            days: [],
            amounts: {},
            weekdays: op.habitDays ?? null,
            timesPerWeek: op.timesPerWeek ?? null,
            tracker: op.tracker ?? null,
            period: op.period ?? null,
            area: op.area ?? null,
            reminder: op.reminder ?? null,
            pause: op.pause ?? null,
            image: op.art ? `art:${op.art}` : null,
            notes: {},
            ...sharingFor(targetOf(op)),
          });
        }
        break;
      }
      case "edit": {
        const { title } = op;
        const task = tasks.get(op.itemId);
        if (task) {
          const dueAt = op.dueAt ?? null;
          // Sem mudar a data, o dia combinado continua: 31 não vira 28 depois de fevereiro.
          const sameDay = Boolean(
            dueAt && task.dueAt && Date.parse(dueAt) === Date.parse(task.dueAt),
          );
          tasks.set(task.id, {
            ...task,
            title,
            dueAt,
            ...taskDetails(op, dueAt, sameDay ? (task.repeatDay ?? null) : null),
          });
        }
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, title, quantity: op.quantity ?? null });
        const habit = habits.get(op.itemId);
        if (habit) {
          habits.set(habit.id, {
            ...habit,
            title,
            weekdays: op.habitDays ?? null,
            timesPerWeek: op.timesPerWeek ?? null,
            tracker: op.tracker ?? null,
            period: op.period ?? null,
            area: op.area ?? null,
            reminder: op.reminder ?? null,
            pause: op.pause ?? null,
          });
        }
        break;
      }
      case "logWorkout": {
        if (!workouts || workouts.recent.some((w) => w.id === op.itemId)) break;
        const saved = { id: op.itemId, ...op.log };
        // O banco faz a mesma marcação quando o treino sobe (mark_workout_habit).
        const linked = workouts.habitId ? habits.get(workouts.habitId) : undefined;
        if (linked) {
          const day = todayInSaoPaulo(new Date(op.log.startedAt));
          if (!linked.days.includes(day)) {
            habits.set(linked.id, {
              ...linked,
              days: [...linked.days, day],
              amounts: { ...linked.amounts, [day]: 1 },
            });
          }
        }
        workouts = {
          ...workouts,
          week: [
            { id: saved.id, startedAt: saved.startedAt, seconds: saved.seconds },
            ...(workouts.week ?? []),
          ],
          recent: [saved, ...workouts.recent]
            .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
            .slice(0, RECENT_WORKOUTS),
          last: { ...workouts.last, ...lastSets([saved]) },
        };
        break;
      }
      case "deleteWorkout":
        if (workouts) {
          workouts = {
            ...workouts,
            recent: workouts.recent.filter((w) => w.id !== op.itemId),
            week: (workouts.week ?? []).filter((w) => w.id !== op.itemId),
          };
        }
        break;
      case "createList": {
        if (lists.has(op.itemId)) break;
        const { itemId: id, name, priced, createdAt } = op;
        lists.set(id, {
          id,
          name,
          priced,
          createdAt,
          ...(op.recipe ? { recipe: true, steps: [] } : {}),
          ...sharingFor(op.to ?? null),
        });
        break;
      }
      case "renameList": {
        const list = lists.get(op.itemId);
        if (list) lists.set(list.id, { ...list, name: op.name });
        break;
      }
      case "setListSteps": {
        const list = lists.get(op.itemId);
        if (list?.recipe) lists.set(list.id, { ...list, steps: op.steps });
        break;
      }
      case "setListIcon": {
        const list = lists.get(op.itemId);
        if (list) lists.set(list.id, { ...list, icon: op.art });
        break;
      }
      case "setListShared": {
        const list = lists.get(op.itemId);
        if (!list) break;
        const change = { shared: Boolean(op.to), space: op.to };
        lists.set(list.id, { ...list, ...change });
        for (const item of listItems.values()) {
          if (item.list === list.id) listItems.set(item.id, { ...item, ...change });
        }
        break;
      }
      case "deleteList":
        lists.delete(op.itemId);
        for (const item of listItems.values()) {
          if (item.list === op.itemId) listItems.delete(item.id);
        }
        break;
      case "setDone": {
        const task = tasks.get(op.itemId);
        if (task) {
          tasks.set(task.id, { ...task, doneAt: op.doneAt });
          repeatTask(tasks, task, op.doneAt, op.nextId);
        }
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, doneAt: op.doneAt });
        break;
      }
      case "setDevotional": {
        // Desligado, nada do devocional existe: a operação não muda nada.
        if (!data.devotional) break;
        const days = new Set(devotionalDays);
        if (op.done) days.add(op.day);
        else days.delete(op.day);
        devotionalDays = [...days].sort();
        break;
      }
      case "setCoupleDay": {
        // Sem espaço de Casal, nada acontece; e só vale no espaço que a tela mostra.
        if (!coupleDay || coupleDay.spaceId !== op.itemId) break;
        const others = coupleDay.mine.filter((mark) => mark.day !== op.day || mark.part !== op.part);
        coupleDay = { ...coupleDay, mine: op.done ? [...others, { day: op.day, part: op.part }] : others };
        break;
      }
      case "setPrice": {
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, priceCents: op.priceCents });
        break;
      }
      case "setShared": {
        const target = targetOf(op);
        const change = { shared: Boolean(target), space: target ?? undefined };
        const task = tasks.get(op.itemId);
        if (task) {
          // Mudando quem vê, o responsável deixa de fazer sentido.
          const moved = spaceOf(task) !== target;
          tasks.set(task.id, {
            ...task,
            ...change,
            ...(moved ? { assignee: null, rotation: null } : {}),
          });
        }
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, ...change });
        const habit = habits.get(op.itemId);
        if (habit) habits.set(habit.id, { ...habit, ...change });
        break;
      }
      case "setDue": {
        const task = tasks.get(op.itemId);
        if (task) tasks.set(task.id, { ...task, dueAt: dueAtFromDay(op.day, task.time) });
        break;
      }
      case "setStep": {
        const task = tasks.get(op.itemId);
        if (task?.steps) {
          tasks.set(task.id, {
            ...task,
            steps: task.steps.map((step) => (step.id === op.stepId ? { ...step, done: op.done } : step)),
          });
        }
        break;
      }
      case "setImage": {
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, image: op.art ? `art:${op.art}` : null });
        const habit = habits.get(op.itemId);
        if (habit) habits.set(habit.id, { ...habit, image: op.art ? `art:${op.art}` : null });
        // Numa tarefa, sem ilustração a imagem some; "none" não faz sentido nela.
        const task = tasks.get(op.itemId);
        if (task) tasks.set(task.id, { ...task, image: op.art && op.art !== NO_ART ? `art:${op.art}` : null });
        break;
      }
      case "delete": {
        // Um item comprado continua sendo sugerido depois de sair da lista.
        const item = listItems.get(op.itemId);
        if (item?.doneAt) bought = rememberBought(bought, item);
        tasks.delete(op.itemId);
        // As subtarefas saem junto com a tarefa mãe.
        for (const [childId, child] of tasks) if (child.parentId === op.itemId) tasks.delete(childId);
        habits.delete(op.itemId);
        listItems.delete(op.itemId);
        break;
      }
      case "setCheck": {
        const habit = habits.get(op.itemId);
        if (!habit) break;
        const days = new Set(habit.days);
        const amounts = { ...habit.amounts };
        if (op.checked) {
          days.add(op.day);
          amounts[op.day] = op.amount ?? amounts[op.day] ?? 1;
        } else {
          days.delete(op.day);
          delete amounts[op.day];
        }
        const notes = { ...habit.notes };
        if (!op.checked || op.note === "") delete notes[op.day];
        else if (op.note) notes[op.day] = op.note;
        habits.set(habit.id, { ...habit, days: [...days], amounts, notes });
        break;
      }
    }
  }

  return {
    // O que a fila não muda (espaços, avisos, escolhas) passa como veio.
    ...data,
    tasks: [...tasks.values()],
    habits: [...habits.values()],
    listItems: [...listItems.values()],
    ...(bought ? { bought } : {}),
    ...(workouts ? { workouts } : {}),
    ...(data.devotional ? { devotionalDays } : {}),
    ...(coupleDay ? { coupleDay } : {}),
    ...(data.lists === undefined && lists.size === 0 ? {} : { lists: [...lists.values()] }),
  };
}

/** Ordem do prazo: por dia; no mesmo dia, quem tem horário vem primeiro, na ordem dele. */
const dueKey = (task: Task) =>
  task.dueAt ? `${todayInSaoPaulo(new Date(task.dueAt))} ${task.time ?? "99:99"}` : "9999";

/**
 * Abertas mais as concluídas hoje, com prazo mais próximo primeiro e sem data no fim.
 * Filtrado na tela porque o cache pode ter sido salvo em outro dia.
 */
export function visibleTasks(tasks: Task[], today: string): Task[] {
  const dayStart = Date.parse(startOfDay(today));
  return tasks
    .filter((task) => !task.doneAt || Date.parse(task.doneAt) >= dayStart)
    // Subtarefa sem data vive dentro da tarefa mãe; com data, aparece também sozinha.
    .filter((task) => !task.parentId || Boolean(task.dueAt))
    .sort(
      (a, b) =>
        dueKey(a).localeCompare(dueKey(b)) || Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
}

/** Repetidas que só vencem depois de hoje ficam à parte, para não encher o dia. */
export function splitTasks(tasks: Task[], today: string): { now: Task[]; later: Task[] } {
  const isLater = (task: Task) =>
    Boolean(task.repeat && !task.doneAt && task.dueAt) &&
    todayInSaoPaulo(new Date(task.dueAt!)) > today;
  return { now: tasks.filter((t) => !isLater(t)), later: tasks.filter(isLater) };
}

/** Itens de uma lista: o que falta primeiro, na ordem em que foi anotado. */
export function itemsOfList(items: ListItem[], list: string): ListItem[] {
  return items
    .filter((item) => item.list === list)
    .sort(
      (a, b) =>
        Number(Boolean(a.doneAt)) - Number(Boolean(b.doneAt)) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
}

/** RN-045: total estimado do que falta e do que já foi marcado. */
export function listTotals(items: ListItem[]) {
  const sum = (some: ListItem[]) => some.reduce((total, i) => total + (i.priceCents ?? 0), 0);
  const open = items.filter((i) => !i.doneAt);
  return {
    openCount: open.length,
    openCents: sum(open),
    doneCents: sum(items.filter((i) => i.doneAt)),
    openWithoutPrice: open.filter((i) => i.priceCents === null).length,
  };
}

export function sortHabits(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}
