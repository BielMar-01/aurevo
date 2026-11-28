"use client";

import { dueStatus, type Task } from "@aurevo/core";
import { Circle, CircleCheck, Lock } from "lucide-react";
import { enqueue } from "@/lib/offline/store";
import { formatShortDate } from "./format";
import { DeleteButton, WaitingChip } from "./item-parts";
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

export function TaskList({ tasks, waiting }: { tasks: Task[]; waiting: Set<string> }) {
  const done = tasks.filter((task) => task.doneAt).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="card">
        <NewItemForm kind="task" label="Nova tarefa" withDate />
      </div>
      {tasks.length === 0 ? (
        <p className="card text-ink-muted">Nenhuma tarefa aberta. Adicione a primeira acima.</p>
      ) : (
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">Tarefas</h2>
            <p className="rounded-full bg-info-soft px-3 py-1 text-[13px] font-semibold text-info">
              {done} de {tasks.length} feitas
            </p>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {tasks.map((task) => {
              const isDone = Boolean(task.doneAt);
              const StateIcon = isDone ? CircleCheck : Circle;
              return (
                <li key={task.id} className="flex items-center gap-1 py-2">
                  <button
                    type="button"
                    aria-label={`${isDone ? "Reabrir" : "Concluir"}: ${task.title}`}
                    onClick={() =>
                      void enqueue({
                        id: crypto.randomUUID(),
                        itemId: task.id,
                        type: "setDone",
                        doneAt: isDone ? null : new Date().toISOString(),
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
                      <span className="inline-flex items-center gap-1">
                        <Lock aria-hidden className="size-4" />
                        Só você
                      </span>
                      {waiting.has(task.id) && <WaitingChip />}
                    </p>
                  </div>
                  <DeleteButton itemId={task.id} label={`Excluir: ${task.title}`} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
