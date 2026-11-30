"use client";

import {
  describeRepeat,
  dueStatus,
  ruleOf,
  snoozeOptions,
  spaceOf,
  timeLabel,
  todayInSaoPaulo,
  type Person,
  type SharedSpace,
  type Task,
} from "@aurevo/core";
import { AlarmClock, Repeat, Square, SquareCheck, UserCheck } from "lucide-react";
import { useState } from "react";
import { enqueue } from "@/lib/offline/store";
import { offerUndo } from "@/lib/undo";
import { EditButton, EditPanel } from "./edit-panel";
import { formatShortDate } from "./format";
import { readTask, TaskFields } from "./item-fields";
import { DeleteButton, ShareControl, VisibilityLabel, WaitingChip } from "./item-parts";
import { NewItemForm } from "./new-item-form";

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
function Snooze({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  const today = todayInSaoPaulo();
  const dueDay = todayInSaoPaulo(new Date(task.dueAt!));

  async function snooze(label: string, day: string) {
    setOpen(false);
    if (await setDue(task.id, day)) {
      offerUndo(`Adiada para ${label.toLowerCase()}: ${task.title}`, () => void setDue(task.id, dueDay));
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pl-12">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Adiar: ${task.title}`}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-brand"
      >
        <AlarmClock aria-hidden className="size-4" />
        Adiar
      </button>
      {open &&
        snoozeOptions(today).map((option) => (
          <button
            key={option.day}
            type="button"
            className="button-ghost text-[13px]!"
            onClick={() => void snooze(option.label, option.day)}
          >
            {option.label}
          </button>
        ))}
    </div>
  );
}

type People = Partial<Record<SharedSpace, Person[]>>;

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
  waiting: boolean;
  spaces: SharedSpace[];
  people: People;
  userId: string;
}

function TaskRow({ task, waiting, spaces, people, userId }: RowProps) {
  const [editing, setEditing] = useState(false);
  const isDone = Boolean(task.doneAt);
  const StateIcon = isDone ? SquareCheck : Square;
  const space = spaceOf(task);
  const members = space ? (people[space] ?? []) : [];
  const rule = ruleOf(task);
  const assigned = assigneeLabel(task, members, userId);
  // Quem não criou também edita o que é compartilhado (RN-034); só quem criou muda quem vê.
  const canShare = spaces.length > 0 && !task.author;

  return (
    <li className="py-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`${isDone ? "Reabrir" : "Concluir"}: ${task.title}`}
          onClick={() => {
            setEditing(false);
            void enqueue({
              id: crypto.randomUUID(),
              itemId: task.id,
              type: "setDone",
              doneAt: isDone ? null : new Date().toISOString(),
              ...(!isDone && task.repeat ? { nextId: crypto.randomUUID() } : {}),
            });
          }}
          className={`flex size-11 shrink-0 items-center justify-center rounded-md text-brand`}
        >
          <StateIcon aria-hidden className={`size-6 ${isDone ? "animate-pop" : ""}`} />
        </button>
        <div className="min-w-0 flex-1">
          <p className={`break-words ${isDone ? "text-ink-muted line-through" : "font-semibold"}`}>
            {task.title}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
            {dueLabel(task)}
            {rule && (
              <span className="inline-flex items-center gap-1">
                <Repeat aria-hidden className="size-4" />
                {describeRepeat(rule)}
              </span>
            )}
            {assigned && (
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <UserCheck aria-hidden className="size-4" />
                {assigned}
              </span>
            )}
            <VisibilityLabel shared={task.shared} space={task.space} author={task.author} />
            {waiting && <WaitingChip />}
          </p>
        </div>
        {!isDone && (
          <EditButton label={`Editar: ${task.title}`} open={editing} onClick={() => setEditing(!editing)} />
        )}
        {task.canDelete !== false && (
          <DeleteButton
            itemId={task.id}
            label={`Excluir: ${task.title}`}
            done={
              task.repeat && !isDone
                ? `Excluída, e a repetição também: ${task.title}`
                : `Excluída: ${task.title}`
            }
          />
        )}
      </div>
      {/* Só o que já venceu ou vence hoje: o resto muda em Editar. */}
      {!isDone && task.dueAt && todayInSaoPaulo(new Date(task.dueAt)) <= todayInSaoPaulo() && (
        <Snooze task={task} />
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
                <span className="text-[13px] text-ink-muted">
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
  return (
    <ul className="ruled mt-2">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          waiting={waiting.has(task.id)}
          spaces={spaces}
          people={people}
          userId={userId}
        />
      ))}
    </ul>
  );
}

export function TaskList({ tasks, later, waiting, spaces, people, userId, initial }: Props) {
  const done = tasks.filter((task) => task.doneAt).length;
  const rows = (list: Task[]) => (
    <TaskRows tasks={list} waiting={waiting} spaces={spaces} people={people} userId={userId} />
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="card">
        <NewItemForm
          kind="task"
          label="Nova tarefa"
          spaces={spaces}
          people={people}
          initial={initial}
        />
      </div>
      {tasks.length === 0 ? (
        <p className="card text-ink-muted">
          {later.length === 0
            ? "Nenhuma tarefa aberta. Adicione a primeira acima."
            : "Nada para hoje."}
        </p>
      ) : (
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold">Tarefas</h2>
            <p className="rounded-full bg-info-soft px-3 py-1 text-[13px] font-semibold text-info">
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
