import { dueStatus } from "@aurevo/core";
import { Circle, CircleCheck, Lock, Trash2 } from "lucide-react";
import { deleteTask, setTaskDone } from "./actions";

export interface Task {
  id: string;
  title: string;
  due_at: string | null;
  done_at: string | null;
}

const shortDate = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  timeZone: "America/Sao_Paulo",
});

function dueLabel(task: Task) {
  if (!task.due_at) return null;
  const status = dueStatus(task.due_at);
  if (status === "today") return <span>hoje</span>;
  const date = shortDate.format(new Date(task.due_at));
  // Vermelho só para atraso, sempre acompanhado da palavra.
  return status === "overdue" && !task.done_at ? (
    <span className="font-semibold text-negative">atrasada, {date}</span>
  ) : (
    <span>{date}</span>
  );
}

export function TaskList({ tasks }: { tasks: Task[] }) {
  return (
    <ul className="mt-2 divide-y divide-line">
      {tasks.map((task) => {
        const done = Boolean(task.done_at);
        const StateIcon = done ? CircleCheck : Circle;
        return (
          <li key={task.id} className="flex items-center gap-1 py-2">
            <form action={setTaskDone.bind(null, task.id, !done)}>
              <button
                aria-label={`${done ? "Reabrir" : "Concluir"}: ${task.title}`}
                className={`flex size-11 items-center justify-center rounded-full ${done ? "text-brand" : "text-line-strong"}`}
              >
                <StateIcon aria-hidden className="size-6" />
              </button>
            </form>
            <div className="min-w-0 flex-1">
              <p className={`break-words ${done ? "text-ink-muted line-through" : "font-semibold"}`}>
                {task.title}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
                {dueLabel(task)}
                <span className="inline-flex items-center gap-1">
                  <Lock aria-hidden className="size-4" />
                  Só você
                </span>
              </p>
            </div>
            <form action={deleteTask.bind(null, task.id)}>
              <button
                aria-label={`Excluir: ${task.title}`}
                className="flex size-11 items-center justify-center rounded-full text-ink-muted"
              >
                <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
