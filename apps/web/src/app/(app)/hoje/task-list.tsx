"use client";

import { PeriodSections } from "@/components/period-sections";

import {
  canHaveSubtasks,
  describeRepeat,
  dueStatus,
  ruleOf,
  snoozeOptions,
  spaceOf,
  stepsProgress,
  subtaskProgress,
  subtasksOf,
  timeLabel,
  todayInSaoPaulo,
  type Person,
  type SharedSpace,
  type Task,
} from "@aurevo/core";
import { AlarmClock, ChevronRight, ListTree, Paperclip, Plus, Target, ListChecks, Repeat, Square, SquareCheck, UserCheck } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/modal";
import { enqueue, sync } from "@/lib/offline/store";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { Picture } from "../habitos/habit-image";
import { offerUndo } from "@/lib/undo";
import { EditPanel } from "./edit-panel";
import { formatShortDate } from "./format";
import { WorkBadge } from "@/components/area-chips";
import { readTask, TaskFields } from "./item-fields";
import { DeleteButton, ShareControl, VisibilityLabel, WaitingChip } from "./item-parts";
import { NewItemButton } from "./new-item-button";

function dueLabel(task: Task) {
  if (!task.dueAt) return null;
  const status = dueStatus(task.dueAt);
  const day = status === "today" ? "hoje" : formatShortDate(task.dueAt);
  const when = task.time ? `${day}, ${timeLabel(task.time)}` : day;
  // Com horário, hoje também atrasa depois que ele passa.
  const late =
    !task.doneAt &&
    (status === "overdue" || Boolean(task.time && dueStatus(task.dueAt) === "today" && isPast(task.dueAt)));
  // Vermelho só para atraso, sempre acompanhado da palavra.
  return late ? (
    <span className="font-semibold text-negative">atrasada, {when}</span>
  ) : (
    <span>{when}</span>
  );
}

const isPast = (instant: string) => Date.parse(instant) < new Date().getTime();

const setDue = (itemId: string, day: string) =>
  enqueue({ id: crypto.randomUUID(), itemId, type: "setDue", day });

/** Empurra para amanhã ou para a semana que vem, sem abrir o formulário. */
function Snooze({ task, onDone }: { task: Task; onDone: () => void }) {
  const today = todayInSaoPaulo();
  const dueDay = todayInSaoPaulo(new Date(task.dueAt!));

  async function snooze(label: string, day: string) {
    onDone();
    if (await setDue(task.id, day)) {
      offerUndo(`Adiada para ${label.toLowerCase()}: ${task.title}`, () => void setDue(task.id, dueDay));
    }
  }

  return (
    <div role="group" aria-label={`Adiar: ${task.title}`} className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 font-semibold">
        <AlarmClock aria-hidden className="size-4" />
        Adiar para
      </span>
      {snoozeOptions(today).map((option) => (
        <button
          key={option.day}
          type="button"
          className="button-ghost"
          onClick={() => void snooze(option.label, option.day)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** As subtarefas: pequenas tarefas dentro de uma tarefa, cada uma com a própria data, se quiser. Só quem criou a tarefa acrescenta. */
function Subtasks({
  task,
  subtasks,
  all,
  canAdd,
  waiting,
  spaces,
  people,
  userId,
}: {
  task: Task;
  subtasks: Task[];
  all: Task[];
  canAdd: boolean;
  waiting: boolean;
  spaces: SharedSpace[];
  people: People;
  userId: string;
}) {
  const [text, setText] = useState("");
  const space = spaceOf(task);
  const progress = subtaskProgress(subtasks);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const title = text.trim();
    if (!title) return;
    setText("");
    await enqueue({
      id: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      type: "create",
      kind: "task",
      title,
      dueAt: null,
      createdAt: new Date().toISOString(),
      parentId: task.id,
      ...(task.area === "work" ? { area: "work" as const } : {}),
      ...(space ? { shared: true, to: space } : {}),
    });
  }

  return (
    <section aria-label="Subtarefas" className="flex flex-col gap-1">
      <h3 className="font-semibold">
        Subtarefas{subtasks.length > 0 ? ` (${progress.done} de ${progress.total})` : ""}
      </h3>
      {subtasks.length > 0 && (
        <ul className="ruled">
          {subtasks.map((child) => (
            <TaskRow key={child.id} task={child} inside all={all} waiting={waiting} spaces={spaces} people={people} userId={userId} />
          ))}
        </ul>
      )}
      {canAdd && (
        <form onSubmit={add} className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Nova subtarefa</span>
            <input
              className="field w-full"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={200}
              placeholder="Quebre em um passo pequeno"
              autoComplete="off"
            />
          </label>
          <button type="submit" className="button-ghost min-h-12" disabled={!text.trim()}>
            <Plus aria-hidden className="size-4" /> Adicionar
          </button>
        </form>
      )}
    </section>
  );
}

/** A foto anexada à tarefa. Só quem criou a tarefa anexa, troca ou retira; quem a vê, vê a foto. Precisa de internet. */
function Attachment({ task }: { task: Task }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error?: string; done?: string }>({});
  const photo = task.image?.startsWith("photo:");
  const mine = !task.author;
  if (!photo && !mine) return null;

  async function upload(file: File) {
    setBusy(true);
    setMessage({});
    try {
      // O que ainda está na fila sobe antes: a tarefa precisa existir no servidor.
      await sync();
      const response = await fetch(`/api/habits/photo?id=${task.id}`, {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: await shrinkPhoto(file),
      });
      if (!response.ok) throw new Error(String(response.status));
      await sync();
      setMessage({ done: "Foto salva." });
    } catch {
      setMessage({ error: "Não consegui salvar a foto. Confira a conexão e tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {photo && <Picture id={task.id} image={task.image} art={null} className="max-h-60 w-full max-w-sm" />}
      {mine && (
        <div className="flex flex-wrap gap-2">
          <label className="button-ghost cursor-pointer has-disabled:opacity-60">
            <Paperclip aria-hidden className="size-4" />
            {busy ? "Salvando…" : photo ? "Trocar a foto" : "Anexar uma foto"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
          {photo && (
            <button
              type="button"
              className="button-ghost"
              onClick={() => void enqueue({ id: crypto.randomUUID(), itemId: task.id, type: "setImage", art: null })}
            >
              Retirar a foto
            </button>
          )}
        </div>
      )}
      {message.done && <p role="status" className="font-semibold text-positive">{message.done}</p>}
      {message.error && <p role="alert" className="text-negative">{message.error}</p>}
    </div>
  );
}

type People = Partial<Record<SharedSpace, Person[]>>;

/** As etapas da tarefa, marcáveis dentro dos detalhes. */
function Steps({ task }: { task: Task }) {
  if (!task.steps?.length) return null;
  return (
    <fieldset className="flex flex-col">
      <legend className="font-semibold">Etapas</legend>
      {task.steps.map((step) => (
        <label key={step.id} className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-brand"
            checked={step.done}
            onChange={(event) =>
              void enqueue({ id: crypto.randomUUID(), itemId: task.id, type: "setStep", stepId: step.id, done: event.target.checked })
            }
          />
          <span className={step.done ? "text-ink-muted line-through" : ""}>{step.title}</span>
        </label>
      ))}
    </fieldset>
  );
}

function assigneeLabel(task: Task, people: Person[], userId: string) {
  if (!task.assignee) return null;
  const mine = task.assignee === userId;
  const name = people.find((p) => p.id === task.assignee)?.name;
  if (!mine && !name) return null;
  if (task.rotation) return mine ? "Sua vez" : `Vez de ${name}`;
  return mine ? "Com você" : `Com ${name}`;
}

interface RowProps {
  task: Task;
  /** Dentro da tarefa mãe: não repete "de fulano". */
  inside?: boolean;
  /** Todas as tarefas, para achar a mãe e as filhas. */
  all: Task[];
  waiting: boolean;
  spaces: SharedSpace[];
  people: People;
  userId: string;
}

/** Na linha, só o que ajuda a decidir; o resto e as ações ficam nos detalhes. */
function TaskRow({ task, inside = false, all, waiting, spaces, people, userId }: RowProps) {
  const children = subtasksOf(all, task.id);
  const parent = task.parentId ? all.find((other) => other.id === task.parentId) : undefined;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const isDone = Boolean(task.doneAt);
  const StateIcon = isDone ? SquareCheck : Square;
  const space = spaceOf(task);
  const members = space ? (people[space] ?? []) : [];
  const rule = ruleOf(task);
  const assigned = assigneeLabel(task, members, userId);
  // Quem não criou também edita o que é compartilhado (RN-034); só quem criou muda quem vê.
  const canShare = spaces.length > 0 && !task.author;
  const canSnooze = !isDone && Boolean(task.dueAt) && todayInSaoPaulo(new Date(task.dueAt!)) <= todayInSaoPaulo();
  const meta = (
    <>
      {dueLabel(task)}
      {rule && (
        <span className="inline-flex items-center gap-1">
          <Repeat aria-hidden className="size-4" />
          {describeRepeat(rule)}
        </span>
      )}
      {children.length > 0 && (
        <span className="inline-flex items-center gap-1">
          <ListTree aria-hidden className="size-4" />
          {subtaskProgress(children).done} de {children.length} {children.length === 1 ? "subtarefa" : "subtarefas"}
        </span>
      )}
      {!inside && parent && <span className="font-semibold">↳ de {parent.title}</span>}
      {task.steps?.length ? (
        <span className="inline-flex items-center gap-1">
          <ListChecks aria-hidden className="size-4" />
          {stepsProgress(task.steps).done} de {task.steps.length} etapas
        </span>
      ) : null}
      {task.area === "work" && <WorkBadge />}
      {task.tags?.map((tag) => (
        <span key={tag} className="rounded-full bg-surface-300 px-2 text-[0.75rem] font-semibold text-ink-muted">
          #{tag}
        </span>
      ))}
      {assigned && (
        <span className="inline-flex items-center gap-1 font-semibold text-ink">
          <UserCheck aria-hidden className="size-4" />
          {assigned}
        </span>
      )}
    </>
  );

  return (
    <li className="flex items-center gap-1 py-1">
      <button
        type="button"
        aria-label={`${isDone ? "Reabrir" : "Concluir"}: ${task.title}`}
        onClick={() => {
          void enqueue({
            id: crypto.randomUUID(),
            itemId: task.id,
            type: "setDone",
            doneAt: isDone ? null : new Date().toISOString(),
            ...(!isDone && task.repeat ? { nextId: crypto.randomUUID() } : {}),
          });
        }}
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-brand"
      >
        <StateIcon aria-hidden className={`size-6 ${isDone ? "animate-pop" : ""}`} />
      </button>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-md text-left"
      >
        <span className="sr-only">Detalhes de {task.title}. </span>
        <span className="min-w-0 flex-1">
          <span className={`block break-words ${isDone ? "text-ink-muted line-through" : "font-semibold"}`}>
            {task.title}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-ink-muted empty:hidden">
            {meta}
            {/* "Só você" é o comum: só o que é compartilhado ganha etiqueta. */}
            {space && <VisibilityLabel short shared={task.shared} space={task.space} author={task.author} />}
            {waiting && <WaitingChip />}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
      </button>
      {open && (
        <Modal title={task.title} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3">
            <p className="flex flex-wrap items-center gap-2 text-ink-muted">
              {task.dueAt ? null : <span>Sem data</span>}
              {meta}
              <VisibilityLabel shared={task.shared} space={task.space} author={task.author} />
              {waiting && <WaitingChip />}
            </p>
            <Steps task={task} />
            {parent && !inside && <p className="text-ink-muted">Subtarefa de “{parent.title}”.</p>}
            {canHaveSubtasks(task, children) || children.length > 0 ? (
              <Subtasks
                task={task}
                subtasks={children}
                all={all}
                canAdd={canHaveSubtasks(task, children) && !isDone && !task.author}
                waiting={waiting}
                spaces={spaces}
                people={people}
                userId={userId}
              />
            ) : null}
            <Attachment task={task} />
            {canSnooze && <Snooze task={task} onDone={() => setOpen(false)} />}
            {!isDone && (
              // Navegação completa: a tela de foco também funciona sem internet.
              <a href={`/foco?tarefa=${task.id}`} className="button-ghost self-start">
                <Target aria-hidden className="size-4" /> Focar nisto
              </a>
            )}
            {!isDone && (
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`Editar: ${task.title}`}
                className="button-ghost self-start"
                onClick={() => setEditing(true)}
              >
                Editar
              </button>
            )}
            {task.canDelete !== false && (
              <DeleteButton
                itemId={task.id}
                label={`Excluir: ${task.title}`}
                text="Excluir"
                done={
                  task.repeat && !isDone
                    ? `Excluída, e a repetição também: ${task.title}`
                    : `Excluída: ${task.title}`
                }
              />
            )}
          </div>
        </Modal>
      )}
      {editing && !isDone && (
        <EditPanel
          itemId={task.id}
          kind="task"
          title={task.title}
          read={readTask}
          onClose={() => setEditing(false)}
          extra={
            canShare && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                <span className="text-[0.8125rem] text-ink-muted">
                  Mudar quem vê tira o responsável.
                </span>
                <ShareControl itemId={task.id} title={task.title} current={space} spaces={spaces} />
              </div>
            )
          }
        >
          <TaskFields key={space ?? "mine"} task={task} people={members} />
        </EditPanel>
      )}
    </li>
  );
}

interface Props {
  tasks: Task[];
  /** Repetidas que só vencem depois de hoje. */
  later: Task[];
  waiting: Set<string>;
  spaces: SharedSpace[];
  people: People;
  userId: string;
  initial: SharedSpace | null;
}

type RowsProps = Pick<Props, "tasks" | "waiting" | "spaces" | "people" | "userId">;

export function TaskRows({ tasks, waiting, spaces, people, userId }: RowsProps) {
  // Lido uma vez por lista: as linhas só consultam o que já está aqui.
  const { view } = useOfflineData(userId);
  const all = view?.tasks ?? tasks;
  return (
    <PeriodSections
      items={tasks}
      render={(list) => (
        <ul className="ruled mt-2">
          {list.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              all={all}
              waiting={waiting.has(task.id)}
              spaces={spaces}
              people={people}
              userId={userId}
            />
          ))}
        </ul>
      )}
    />
  );
}

export function TaskList({ tasks, later, waiting, spaces, people, userId, initial }: Props) {
  const done = tasks.filter((task) => task.doneAt).length;
  const rows = (list: Task[]) => (
    <TaskRows tasks={list} waiting={waiting} spaces={spaces} people={people} userId={userId} />
  );

  return (
    <div className="flex flex-col gap-4">
      <NewItemButton kind="task" spaces={spaces} people={people} initial={initial} />
      {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
      <a href="/tarefas/rotinas" className="flex min-h-11 items-center font-semibold text-brand">
        Montar uma rotina de manhã, tarde ou noite
      </a>
      {tasks.length === 0 ? (
        <p className="card text-ink-muted">
          {later.length === 0
            ? "Nenhuma tarefa aberta. Toque em “Nova tarefa” para criar a primeira."
            : "Nada para hoje."}
        </p>
      ) : (
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold">Tarefas</h2>
            <p className="rounded-full bg-info-soft px-3 py-1 text-[0.8125rem] font-semibold text-info">
              {done} de {tasks.length} feitas
            </p>
          </div>
          {rows(tasks)}
        </section>
      )}
      {later.length > 0 && (
        <details className="card">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
            Repetem depois ({later.length})
          </summary>
          {rows(later)}
        </details>
      )}
    </div>
  );
}
