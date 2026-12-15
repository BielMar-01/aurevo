"use client";

import { todayInSaoPaulo, type Person, type SharedSpace, type Task } from "@aurevo/core";
import { Badge } from "@/components/ui/chip";
import { Heading } from "@/components/ui/heading";
import { Progress } from "@/components/ui/progress";
import { NewItemButton } from "./new-item-button";
import { TaskRows } from "./task-list";

/** Para hoje: o atrasado, o do dia e o que não tem data. O resto fica em Tarefas. */
export function tasksForToday(tasks: Task[], today: string): Task[] {
  return tasks.filter(
    (task) => task.doneAt || !task.dueAt || todayInSaoPaulo(new Date(task.dueAt)) <= today,
  );
}

interface Props {
  /** As abertas e as concluídas hoje, já em ordem. */
  tasks: Task[];
  today: string;
  waiting: Set<string>;
  spaces: SharedSpace[];
  people: Partial<Record<SharedSpace, Person[]>>;
  userId: string;
  /** Onde nasce uma tarefa nova. */
  initial: SharedSpace | null;
}

export function TodayTasks({ tasks, today, initial, ...rows }: Props) {
  const due = tasksForToday(tasks, today);
  const done = due.filter((task) => task.doneAt).length;
  // Concluída sai de Hoje; continua em Tarefas, em "Feitas hoje", onde dá para desfazer.
  const open = due.filter((task) => !task.doneAt);
  const later = tasks.length - due.length;
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading level={2}>Tarefas de hoje</Heading>
        {due.length > 0 && (
          <Badge tone="info" className="!px-3 py-1 text-[0.8125rem]">
            {done} de {due.length} feitas
          </Badge>
        )}
      </div>
      {due.length > 0 && <Progress className="mt-2" value={done} max={due.length} label="Tarefas de hoje feitas" />}
      {open.length === 0 ? (
        <p className="mt-2 text-ink-muted">
          {done > 0 ? "Tudo feito por hoje. As concluídas estão em Tarefas." : "Nada para hoje."}
        </p>
      ) : (
        <TaskRows tasks={open} {...rows} />
      )}
      <NewItemButton kind="task" spaces={rows.spaces} people={rows.people} initial={initial} />
      {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
      <a href="/tarefas" className="mt-2 flex min-h-11 items-center font-semibold text-brand">
        {later > 0 ? `Ver todas as tarefas (mais ${later} para depois)` : "Ver todas as tarefas"}
      </a>
    </section>
  );
}
