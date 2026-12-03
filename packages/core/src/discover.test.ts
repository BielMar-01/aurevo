import { describe, expect, it } from "vitest";
import {
  filterTasks,
  firstSteps,
  hiddenFor,
  HITS_PER_GROUP,
  matches,
  plain,
  searchLocal,
  showFirstSteps,
  WELCOME_CHOICES,
} from "./discover";
import { TODAY_CARDS, type Habit, type Task, type TodayData } from "./sync";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const task = (n: number, title: string, more: Partial<Task> = {}): Task => ({
  id: id(n), title, dueAt: null, doneAt: null, createdAt: "2026-12-01T12:00:00Z", ...more,
});
const habit = (n: number, title: string, more: Partial<Habit> = {}): Habit => ({
  id: id(n), title, createdAt: "2026-12-01T12:00:00Z", days: [], ...more,
});
const dayOf = (instant: string) => instant.slice(0, 10);

const data: TodayData = {
  tasks: [
    task(1, "Mandar e-mail para o contador", { dueAt: "2026-12-05T15:00:00Z" }),
    task(2, "Comprar pão", { doneAt: "2026-12-01T12:00:00Z" }),
    task(3, "Comprar presente da Ana"),
  ],
  habits: [habit(10, "Ler um capítulo", { tracker: { target: 156, start: "2027-01-01", end: "2027-12-31", mode: "each" } }), habit(11, "Beber água")],
  listItems: [
    { id: id(20), list: "market", title: "Pão de forma", priceCents: null, doneAt: null, createdAt: "2026-12-01T12:00:00Z" },
    { id: id(21), list: id(30), title: "Pão sírio", priceCents: null, doneAt: "2026-12-01T12:00:00Z", createdAt: "2026-12-01T12:00:00Z" },
  ],
  lists: [{ id: id(30), name: "Festa de pão", priced: false, createdAt: "2026-12-01T12:00:00Z" }],
  workouts: {
    plans: [{ id: id(40), name: "Treino A", entries: [{ id: id(41), exercise: "supino-reto", name: "Supino reto com barra", muscle: "chest", sets: 3, reps: 10, rest_s: 60 }] }],
    custom: [{ id: id(42), name: "Remada no TRX", muscle: "back", modality: "bodyweight" }],
    last: {},
    recent: [],
  },
};

describe("busca", () => {
  it("ignora acento, maiúscula e espaço sobrando, e aceita as palavras em qualquer ordem", () => {
    expect(plain("  Pão   DE Açúcar ")).toBe("pao de acucar");
    expect(matches("Mandar e-mail para o contador", "CONTADOR  email")).toBe(false);
    expect(matches("Mandar e-mail para o contador", "contador mandar")).toBe(true);
    expect(matches("qualquer", "")).toBe(false);
  });

  it("agrupa por tipo, com o que falta antes do que está feito", () => {
    const groups = searchLocal(data, "pao", dayOf);
    expect(groups.map((g) => g.key)).toEqual(["tasks", "items", "lists"]);
    expect(groups[0]!.hits.map((h) => h.title)).toEqual(["Comprar pão"]);
    expect(groups[0]!.hits[0]!.detail).toBe("feita");
    expect(groups[1]!.hits.map((h) => [h.title, h.detail])).toEqual([
      ["Pão de forma", "Mercado"],
      ["Pão sírio", "Festa de pão, marcado"],
    ]);
  });

  it("mostra o período do dia, escolhido ou do horário, em tarefas e hábitos", () => {
    const periodic: TodayData = {
      ...data,
      tasks: [
        task(4, "Reunião", { dueAt: "2026-12-05T15:00:00Z", time: "15:00" }),
        task(5, "Alongar", { period: "morning" }),
        task(6, "Sem período"),
      ],
      habits: [habit(12, "Meditar", { period: "evening" })],
    };
    const detail = (query: string) => searchLocal(periodic, query, dayOf)[0]!.hits[0]!.detail;
    expect(detail("reuniao")).toBe("vence 05/12, tarde");
    expect(detail("alongar")).toBe("sem data, manhã");
    expect(detail("periodo")).toBe("sem data");
    expect(detail("meditar")).toBe("hábito, noite");
  });

  it("acha tarefa pela etiqueta e filtra por ela", () => {
    const tagged: TodayData = { ...data, tasks: [task(7, "Trocar lâmpada", { tags: ["casa", "saúde"] }), task(8, "Pagar IPTU")] };
    const hit = searchLocal(tagged, "casa", dayOf).find((g) => g.key === "tasks")!.hits;
    expect(hit.map((h) => h.title)).toEqual(["Trocar lâmpada"]);
    expect(hit[0]!.detail).toBe("sem data, #casa #saúde");
    expect(filterTasks(tagged.tasks, { tag: "SAUDE" }).map((t) => t.title)).toEqual(["Trocar lâmpada"]);
    expect(filterTasks(tagged.tasks, {}).length).toBe(2);
  });

  it("acha hábitos e metas, fichas pelo nome de um exercício e exercícios próprios", () => {
    expect(searchLocal(data, "ler", dayOf)[0]!.hits[0]).toMatchObject({ detail: "meta", href: `/habitos#meta-${id(10)}` });
    expect(searchLocal(data, "supino", dayOf).map((g) => g.key)).toEqual(["plans", "exercises"]);
    expect(searchLocal(data, "supino", dayOf)[0]!.hits[0]!.href).toBe(`/treinos/fichas/${id(40)}`);
    expect(searchLocal(data, "trx", dayOf)[0]!.hits[0]!.title).toBe("Remada no TRX");
    expect(searchLocal(data, "mercado", dayOf)[0]!.key).toBe("lists");
  });

  it("mostra o dia de vencimento e sem data", () => {
    const tasks = searchLocal(data, "comprar presente", dayOf)[0]!.hits;
    expect(tasks[0]!.detail).toBe("sem data");
    expect(searchLocal(data, "contador", dayOf)[0]!.hits[0]!.detail).toBe("vence 05/12");
  });

  it("só começa com 2 letras, e sem resultado devolve vazio", () => {
    expect(searchLocal(data, "p", dayOf)).toEqual([]);
    expect(searchLocal(data, "   ", dayOf)).toEqual([]);
    expect(searchLocal(data, "xyzxyz", dayOf)).toEqual([]);
  });

  it("limita cada grupo e diz quantos ficaram de fora", () => {
    const many: TodayData = { tasks: Array.from({ length: 9 }, (_, i) => task(100 + i, `Pagar conta ${i}`)), habits: [] };
    const [tasks] = searchLocal(many, "pagar", dayOf);
    expect(tasks!.hits).toHaveLength(HITS_PER_GROUP);
    expect(tasks!.more).toBe(3);
  });

  it("dados antigos, sem listas nem treinos, continuam funcionando", () => {
    expect(searchLocal({ tasks: [task(1, "Pagar luz")], habits: [] }, "luz", dayOf)).toHaveLength(1);
  });
});

describe("filtro das tarefas", () => {
  const all = data.tasks;
  it("por texto e por situação, juntos ou separados", () => {
    expect(filterTasks(all, {})).toHaveLength(3);
    expect(filterTasks(all, { text: "comprar" }).map((t) => t.id)).toEqual([id(2), id(3)]);
    expect(filterTasks(all, { status: "open" }).map((t) => t.id)).toEqual([id(1), id(3)]);
    expect(filterTasks(all, { status: "done" }).map((t) => t.id)).toEqual([id(2)]);
    expect(filterTasks(all, { text: "comprar", status: "open" }).map((t) => t.id)).toEqual([id(3)]);
    expect(filterTasks(all, { text: "  " })).toHaveLength(3);
  });
});

describe("primeiro acesso", () => {
  it("cada escolha esconde os blocos dela, e o resto continua à mostra", () => {
    expect(hiddenFor(["tasks", "habits"])).toEqual(["lists", "money", "bills", "workouts"]);
    expect(hiddenFor(WELCOME_CHOICES.map((c) => c.key))).toEqual([]);
    // Dinheiro esconde dois blocos: o do dinheiro livre e o das contas.
    expect(hiddenFor([])).toHaveLength(6);
    // O resumo da semana nunca é escondido pela recepção.
    expect(hiddenFor([])).not.toContain("week");
    for (const choice of WELCOME_CHOICES) for (const card of choice.cards) expect(card in TODAY_CARDS).toBe(true);
  });

  it("os passos são só dos blocos mostrados e se marcam sozinhos", () => {
    const fresh: TodayData = { tasks: [], habits: [], welcomed: true, hiddenToday: ["money", "bills", "lists"] };
    expect(firstSteps(fresh).map((s) => [s.key, s.done])).toEqual([
      ["tasks", false], ["habits", false], ["workouts", false], ["spaces", false],
    ]);
    const used: TodayData = { ...fresh, tasks: [task(1, "x")], habits: [habit(2, "y")], couple: { partnerName: null } };
    expect(firstSteps(used).filter((s) => s.done).map((s) => s.key)).toEqual(["tasks", "habits", "spaces"]);
  });

  it("o dinheiro e o treino contam pelo que já foi feito", () => {
    const base: TodayData = { tasks: [], habits: [], welcomed: true, hasAccounts: true, workouts: { plans: [], custom: [], last: {}, recent: [{ id: id(1), planId: null, name: "T", startedAt: "2026-12-01T10:00:00Z", finishedAt: "2026-12-01T11:00:00Z", seconds: 60, exercises: [{ id: id(2), exercise: "a", name: "A", muscle: "chest", rest_s: 0, sets: [{ reps: 1 }] }] }] } };
    const steps = firstSteps(base);
    expect(steps.find((s) => s.key === "money")!.done).toBe(true);
    expect(steps.find((s) => s.key === "workouts")!.done).toBe(true);
  });

  it("o cartão só aparece depois da recepção, até acabar ou ser dispensado", () => {
    const fresh: TodayData = { tasks: [], habits: [], welcomed: true };
    expect(showFirstSteps(fresh)).toBe(true);
    expect(showFirstSteps({ ...fresh, welcomed: false })).toBe(false);
    expect(showFirstSteps({ ...fresh, welcomed: undefined })).toBe(false);
    expect(showFirstSteps({ ...fresh, checklistHidden: true })).toBe(false);
    const finished: TodayData = {
      tasks: [task(1, "x")], habits: [habit(2, "y")], listItems: [data.listItems![0]!], hasAccounts: true,
      couple: { partnerName: "B" }, welcomed: true,
      workouts: { ...data.workouts!, recent: [{ id: id(1), planId: null, name: "T", startedAt: "2026-12-01T10:00:00Z", finishedAt: "2026-12-01T11:00:00Z", seconds: 60, exercises: [{ id: id(2), exercise: "a", name: "A", muscle: "chest", rest_s: 0, sets: [{ reps: 1 }] }] }] },
    };
    expect(showFirstSteps(finished)).toBe(false);
  });
});
