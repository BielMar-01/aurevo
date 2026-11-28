"use client";

import { dueStatus, spaceOf, TASK_REPEATS, type SharedSpace, type Task } from "@aurevo/core";
import { Circle, CircleCheck, Repeat } from "lucide-react";
import { enqueue } from "@/lib/offline/store";
import { formatShortDate } from "./format";
import { DeleteButton, ShareControl, VisibilityLabel, WaitingChip } from "./item-parts";
import { NewItemForm } from "./new-item-form";

function dueLabel(task: Task) {
  if (!task.dueAt) return null;
  const status = dueStatus(task.dueAt);
  if (status === "today") return <span>hoje</span>;
  const date = formatShortDate(task.dueAt);
  // Vermelho só para atraso, sempre acompanhado da palavra.
  return status === "overdue" && !task.doneAt ? (
    <span className="font-semibold text-negative">atrasada, {date}</span>
  ) : (
    <span>{date}</span>
  );
}

interface RowProps {
  task: Task;
  waiting: boolean;
  spaces: SharedSpace[];
}

function TaskRow({ task, waiting, spaces }: RowProps) {
  const isDone = Boolean(task.doneAt);
  const StateIcon = isDone ? CircleCheck : Circle;

  return (
    <li className="flex items-center gap-1 py-2">
      <button
        type="button"
        aria-label={`${isDone ? "Reabrir" : "Concluir"}: ${task.title}`}
        onClick={() =>
          void enqueue({
            id: crypto.randomUUID(),
            itemId: task.id,
            type: "setDone",
            doneAt: isDone ? null : new Date().toISOString(),
            ...(!isDone && task.repeat ? { nextId: crypto.randomUUID() } : {}),
          })
        }
        className={`flex size-11 items-center justify-center rounded-full ${isDone ? "text-brand" : "text-line-strong"}`}
      >
        <StateIcon aria-hidden className="size-6" />
      </button>
      <div className="min-w-0 flex-1">
        <p className={`break-words ${isDone ? "text-ink-muted line-through" : "font-semibold"}`}>
          {task.title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
          {dueLabel(task)}
          {task.repeat && (
            <span className="inline-flex items-center gap-1">
              <Repeat aria-hidden className="size-4" />
              {TASK_REPEATS[task.repeat]}
            </span>
          )}
          <VisibilityLabel shared={task.shared} space={task.space} author={task.author} />
          {waiting && <WaitingChip />}
        </p>
      </div>
      {spaces.length > 0 && !task.author && (
        <ShareControl itemId={task.id} title={task.title} current={spaceOf(task)} spaces={spaces} />
      )}
      {task.canDelete !== false && (
        <DeleteButton
          itemId={task.id}
          label={`Excluir: ${task.title}`}
          question={
            task.repeat && !isDone
              ? `Excluir "${task.title}"? A repetição também acaba.`
              : undefined
          }
        />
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
}

export function TaskList({ tasks, later, waiting, spaces }: Props) {
  const done = tasks.filter((task) => task.doneAt).length;
  const rows = (list: Task[]) => (
    <ul className="mt-2 divide-y divide-line">
      {list.map((task) => (
        <TaskRow key={task.id} task={task} waiting={waiting.has(task.id)} spaces={spaces} />
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="card">
        <NewItemForm kind="task" label="Nova tarefa" withDate spaces={spaces} />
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
            <h2 className="font-display text-2xl font-bold">Tarefas</h2>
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
