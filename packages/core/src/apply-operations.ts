/** Aplica a fila de operações sobre os dados guardados, para a tela mostrar o resultado antes do envio. */
import { dueAtFromDay, todayInSaoPaulo } from "./day";
import { NO_ART } from "./art";
import { nextTaskDay, type RepeatRule } from "./recurrence";
import { rememberBought } from "./shopping";
import type { Operation, SharedSpace } from "./sync-operations";
import { cleanAnswer } from "./couple-day";
import { RECENT_WORKOUTS, type Sharing, type Task, type TodayData } from "./today-data";
import { lastSets } from "./workout-session";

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

export const repeatDayOf = (dueAt: string) => Number(todayInSaoPaulo(new Date(dueAt)).slice(8));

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
  let journal = data.journal;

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
      case "editWorkout": {
        if (!workouts) break;
        const target = workouts.recent.find((w) => w.id === op.itemId);
        // Treino por tempo não se edita; um que não está entre os recentes se atualiza na próxima sincronização.
        if (!target || target.timer) break;
        const recent = workouts.recent.map((w) => (w.id === target.id ? { ...w, exercises: op.exercises } : w));
        workouts = { ...workouts, recent, last: { ...workouts.last, ...lastSets(recent) } };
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
      case "setListRecipe": {
        const list = lists.get(op.itemId);
        if (!list) break;
        const { recipe: _recipe, steps: _steps, ...plain } = list;
        // Ligar mantém o que já houver; desligar tira a marca e os passos (a lista volta a ser comum).
        lists.set(list.id, op.recipe ? { ...plain, recipe: true, steps: list.steps ?? [] } : plain);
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
      case "saveJournal": {
        if (journal === undefined) break;
        const others = journal.filter((entry) => entry.kind !== op.kind || entry.day !== op.day);
        // Texto vazio apaga o dia, como no servidor.
        journal = op.body === "" ? others : [...others, { kind: op.kind, day: op.day, body: op.body, updatedAt: "" }];
        break;
      }
      case "setCoupleDay": {
        // Sem espaço de Casal, nada acontece; e só vale no espaço que a tela mostra.
        if (!coupleDay || coupleDay.spaceId !== op.itemId) break;
        const others = coupleDay.mine.filter((mark) => mark.day !== op.day || mark.part !== op.part);
        coupleDay = { ...coupleDay, mine: op.done ? [...others, { day: op.day, part: op.part }] : others };
        break;
      }
      case "setCoupleAnswer": {
        if (!coupleDay || coupleDay.spaceId !== op.itemId) break;
        const mine = cleanAnswer(op.answer);
        const known = coupleDay.answers ?? [];
        const before = known.find((entry) => entry.day === op.day);
        const rest = known.filter((entry) => entry.day !== op.day);
        // Sem a própria resposta, a do outro some da tela, como no banco; ao escrever a sua, a do
        // outro só chega na próxima sincronização.
        const next = mine === null ? null : { day: op.day, mine, partner: before?.partner ?? null };
        coupleDay = { ...coupleDay, answers: next ? [...rest, next] : rest };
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
    ...(journal ? { journal } : {}),
    ...(data.lists === undefined && lists.size === 0 ? {} : { lists: [...lists.values()] }),
  };
}
