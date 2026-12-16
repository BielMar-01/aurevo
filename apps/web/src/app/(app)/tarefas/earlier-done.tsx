"use client";

import { doneBeforeToday, todayInSaoPaulo, type SharedSpace, type Task } from "@aurevo/core";
import { useState } from "react";
import { Heading } from "@/components/ui";
import { longDay } from "@/lib/format-day";
import { TaskRows } from "../hoje/task-list";

type TaskRowsProps = Omit<Parameters<typeof TaskRows>[0], "tasks">;
interface Older {
  id: string;
  title: string;
  doneAt: string;
}

const dayLabel = (day: string, today: string) => {
  const yesterday = todayInSaoPaulo(new Date(Date.parse(`${today}T12:00:00Z`) - 86_400_000));
  return day === yesterday ? "Ontem" : longDay(day);
};

/**
 * Tarefas feitas em dias anteriores (D3). O aparelho guarda os últimos 7 dias e dá para reabrir; o que
 * é mais antigo vem do servidor, só para ler, e precisa de internet.
 */
export function EarlierDone({ tasks, today, ...rows }: { tasks: Task[]; today: string } & TaskRowsProps & { spaces: SharedSpace[] }) {
  const days = doneBeforeToday(tasks, today);
  const [older, setOlder] = useState<Older[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error" | "end">("idle");
  const oldest = older.at(-1)?.doneAt ?? days.at(-1)?.tasks.at(-1)?.doneAt;
  // Sem nada antes de hoje, ainda pode haver coisa mais antiga no servidor.
  const cursor = oldest ?? new Date(Date.parse(`${today}T00:00:00-03:00`) - 6 * 86_400_000).toISOString();

  async function more() {
    setState("loading");
    try {
      const response = await fetch(`/api/tasks/done?before=${encodeURIComponent(cursor)}`);
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as { more: boolean; tasks: Older[] };
      setOlder((current) => [...current, ...body.tasks]);
      setState(body.more ? "idle" : "end");
    } catch {
      setState("error");
    }
  }

  const olderDays = [...new Set(older.map((task) => todayInSaoPaulo(new Date(task.doneAt))))];
  return (
    <details className="card">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">Feitas antes de hoje</summary>
      {days.map((entry) => (
        <section key={entry.day} aria-label={dayLabel(entry.day, today)} className="mt-2">
          <Heading level={3}>
            {dayLabel(entry.day, today)} ({entry.tasks.length})
          </Heading>
          <TaskRows tasks={entry.tasks} {...rows} />
        </section>
      ))}
      {olderDays.map((day) => (
        <section key={day} aria-label={longDay(day)} className="mt-2">
          <Heading level={3}>{longDay(day)}</Heading>
          <ul className="ruled mt-1">
            {older
              .filter((task) => todayInSaoPaulo(new Date(task.doneAt)) === day)
              .map((task) => (
                <li key={task.id} className="py-2 text-ink-muted">
                  {task.title}
                </li>
              ))}
          </ul>
        </section>
      ))}
      {days.length === 0 && older.length === 0 && state !== "loading" && (
        <p className="mt-2 text-ink-muted">Nenhuma tarefa feita nos últimos 7 dias.</p>
      )}
      {state === "end" ? (
        <p className="mt-2 text-[0.8125rem] text-ink-muted">Não há mais tarefas antigas.</p>
      ) : (
        <button type="button" className="button-ghost mt-3" disabled={state === "loading"} onClick={() => void more()}>
          {state === "loading" ? "Buscando…" : "Ver mais antigas"}
        </button>
      )}
      {state === "error" && (
        <p role="alert" className="mt-2 text-negative">
          Não consegui buscar. As mais antigas precisam de internet.
        </p>
      )}
      <p className="mt-2 text-[0.8125rem] text-ink-muted">
        Para reabrir uma tarefa dos últimos 7 dias, toque no quadrado marcado. As mais antigas são só para ler.
      </p>
    </details>
  );
}
