/**
 * Achar coisas: a busca geral, os filtros das tarefas e os primeiros passos de quem chega.
 * Tudo roda com o que já está no aparelho, então funciona sem internet.
 */
import { CATALOG, findExercises, MODALITIES, MUSCLES } from "./workout";
import { DAY_PERIODS, periodOf } from "./period";
import { hasTag } from "./task-extras";
import { LISTS, isFixedList, type TodayCard, type TodayData, type Task } from "./sync";

/** Sem acento nem maiúscula, para comparar. */
/** ", manhã": o período que a pessoa escolheu (ou o do horário), para achar o que é de cada parte do dia. */
const periodNote = (item: { period?: import("./period").DayPeriod | null; time?: string | null }) => {
  const period = periodOf(item);
  return period ? `, ${DAY_PERIODS[period].label.toLowerCase()}` : "";
};

export const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");

/** As palavras da busca. Todas precisam aparecer, em qualquer ordem. */
export const words = (query: string) => plain(query).split(" ").filter(Boolean);

/** A busca começa com 2 letras: com menos, quase tudo combina. */
export const MIN_SEARCH = 2;

export const matches = (text: string, query: string): boolean => {
  const wanted = words(query);
  const haystack = plain(text);
  return wanted.length > 0 && wanted.every((word) => haystack.includes(word));
};

export interface Hit {
  id: string;
  title: string;
  detail?: string;
  /** Para onde levar. */
  href: string;
}

export interface HitGroup {
  key: "tasks" | "habits" | "items" | "lists" | "plans" | "exercises" | "workouts";
  label: string;
  hits: Hit[];
  /** Quantos mais combinaram além dos mostrados. */
  more: number;
}

/** Quantos resultados mostrar por grupo. */
export const HITS_PER_GROUP = 6;

/** "05/12" a partir de AAAA-MM-DD. */
const dayLabel = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function group(
  key: HitGroup["key"],
  label: string,
  hits: Hit[],
): HitGroup | null {
  return hits.length === 0
    ? null
    : { key, label, hits: hits.slice(0, HITS_PER_GROUP), more: Math.max(0, hits.length - HITS_PER_GROUP) };
}

/**
 * Procura em tudo o que o aparelho tem: tarefas, hábitos, itens e listas, fichas e exercícios de
 * treino e os últimos treinos. Os lançamentos do Dinheiro vêm do servidor, à parte.
 */
export function searchLocal(
  data: TodayData,
  query: string,
  dayOf: (instant: string) => string,
): HitGroup[] {
  if (words(query).length === 0 || plain(query).length < MIN_SEARCH) return [];
  const found = (text: string) => matches(text, query);

  const listName = (key: string) =>
    isFixedList(key) ? LISTS[key] : (data.lists ?? []).find((list) => list.id === key)?.name;

  const tasks = data.tasks
    .filter((task) => found(`${task.title} ${(task.tags ?? []).join(" ")}`))
    .sort((a, b) => Number(Boolean(a.doneAt)) - Number(Boolean(b.doneAt)))
    .map(
      (task): Hit => ({
        id: task.id,
        title: task.title,
        detail:
          (task.doneAt ? "feita" : task.dueAt ? `vence ${dayLabel(dayOf(task.dueAt))}` : "sem data") +
          periodNote(task) +
          (task.tags?.length ? `, ${task.tags.map((tag) => `#${tag}`).join(" ")}` : ""),
        href: "/tarefas",
      }),
    );

  const habits = data.habits
    .filter((habit) => found(habit.title))
    .map(
      (habit): Hit => ({
        id: habit.id,
        title: habit.title,
        detail: (habit.tracker ? "meta" : "hábito") + periodNote(habit),
        href: habit.tracker ? `/habitos#meta-${habit.id}` : "/habitos",
      }),
    );

  const items = (data.listItems ?? [])
    .filter((item) => found(item.title))
    .sort((a, b) => Number(Boolean(a.doneAt)) - Number(Boolean(b.doneAt)))
    .map(
      (item): Hit => ({
        id: item.id,
        title: item.title,
        detail: `${listName(item.list) ?? "Lista"}${item.doneAt ? ", marcado" : ""}`,
        href: "/listas",
      }),
    );

  const lists = [
    ...Object.entries(LISTS).map(([id, name]) => ({ id, name })),
    ...(data.lists ?? []).map(({ id, name }) => ({ id, name })),
  ]
    .filter((list) => found(list.name))
    .map((list): Hit => ({ id: list.id, title: list.name, detail: "lista", href: "/listas" }));

  const workouts = data.workouts;
  const plans = (workouts?.plans ?? [])
    .filter((plan) => found(plan.name) || plan.entries.some((entry) => found(entry.name)))
    .map(
      (plan): Hit => ({
        id: plan.id,
        title: plan.name,
        detail: `${plan.entries.length} ${plan.entries.length === 1 ? "exercício" : "exercícios"}`,
        href: `/treinos/fichas/${plan.id}`,
      }),
    );

  const exercises = findExercises(
    [
      ...CATALOG,
      ...(workouts?.custom ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        muscles: [c.muscle],
        modalities: [c.modality],
        custom: true,
      })),
    ],
    { text: query },
  ).map(
    (exercise): Hit => ({
      id: exercise.id,
      title: exercise.name,
      detail: `${MUSCLES[exercise.muscles[0]!]} · ${MODALITIES[exercise.modalities[0]!]}`,
      href: `/treinos/exercicios?busca=${encodeURIComponent(exercise.name)}`,
    }),
  );

  const done = (workouts?.recent ?? [])
    .filter((workout) => found(workout.name) || workout.exercises.some((e) => found(e.name)))
    .map(
      (workout): Hit => ({
        id: workout.id,
        title: workout.name,
        detail: dayLabel(dayOf(workout.startedAt)),
        href: "/treinos/treinar",
      }),
    );

  return [
    group("tasks", "Tarefas", tasks),
    group("habits", "Hábitos e metas", habits),
    group("items", "Itens de lista", items),
    group("lists", "Listas", lists),
    group("plans", "Fichas de treino", plans),
    group("exercises", "Exercícios", exercises),
    group("workouts", "Treinos feitos", done),
  ].filter((entry): entry is HitGroup => entry !== null);
}

// ---------- Tarefas ----------

export const TASK_STATUS = {
  all: "Abertas e feitas hoje",
  open: "Só abertas",
  done: "Feitas hoje",
} as const;
export type TaskStatus = keyof typeof TASK_STATUS;

/** Filtra as tarefas por texto e situação. Texto vazio e "todas" não tiram nada. */
export function filterTasks(
  tasks: Task[],
  filter: { text?: string; status?: TaskStatus; tag?: string },
): Task[] {
  const text = filter.text?.trim() ?? "";
  return tasks.filter(
    (task) =>
      (!text || matches(task.title, text)) &&
      (!filter.tag || hasTag(task.tags, filter.tag)) &&
      (filter.status === "open" ? !task.doneAt : filter.status === "done" ? Boolean(task.doneAt) : true),
  );
}

// ---------- Primeiro acesso ----------

export interface FirstStep {
  key: "tasks" | "habits" | "lists" | "money" | "workouts" | "spaces";
  label: string;
  href: string;
  done: boolean;
}

/** O que a pessoa escolhe acompanhar na recepção, e o que cada escolha mostra em Hoje. */
export const WELCOME_CHOICES = [
  { key: "tasks", label: "Tarefas do dia a dia", cards: ["tasks"] },
  { key: "habits", label: "Hábitos e metas", cards: ["habits"] },
  { key: "lists", label: "Listas, como a de compras", cards: ["lists"] },
  { key: "money", label: "Dinheiro e contas a pagar", cards: ["money", "bills"] },
  { key: "workouts", label: "Treinos", cards: ["workouts"] },
] as const satisfies readonly { key: string; label: string; cards: readonly TodayCard[] }[];

/** Os blocos de Hoje que ficam escondidos: os de tudo o que a pessoa não escolheu. */
export function hiddenFor(chosen: readonly string[]): TodayCard[] {
  return WELCOME_CHOICES.filter((choice) => !chosen.includes(choice.key)).flatMap(
    (choice) => choice.cards,
  );
}

/**
 * Os primeiros passos, só do que a pessoa escolheu ver. Cada um se marca sozinho, pelo que já
 * existe no aparelho.
 */
export function firstSteps(data: TodayData): FirstStep[] {
  const shows = (card: TodayCard) => !data.hiddenToday?.includes(card);
  const steps: (FirstStep | false)[] = [
    shows("tasks") && { key: "tasks", label: "Criar a primeira tarefa", href: "/tarefas", done: data.tasks.length > 0 },
    shows("habits") && { key: "habits", label: "Criar um hábito ou uma meta", href: "/habitos", done: data.habits.length > 0 },
    shows("lists") && { key: "lists", label: "Anotar um item de lista", href: "/listas", done: (data.listItems ?? []).length > 0 },
    shows("money") && { key: "money", label: "Cadastrar a primeira conta", href: "/dinheiro", done: Boolean(data.hasAccounts) },
    shows("workouts") && { key: "workouts", label: "Fazer o primeiro treino", href: "/treinos/treinar", done: (data.workouts?.recent.length ?? 0) > 0 },
    { key: "spaces", label: "Convidar alguém para dividir", href: "/espacos", done: Boolean(data.couple || data.family) },
  ];
  return steps.filter((step): step is FirstStep => step !== false);
}

/** O cartão de primeiros passos só aparece depois da recepção, até acabar ou ser dispensado. */
export function showFirstSteps(data: TodayData): boolean {
  if (data.welcomed !== true || data.checklistHidden) return false;
  return firstSteps(data).some((step) => !step.done);
}
