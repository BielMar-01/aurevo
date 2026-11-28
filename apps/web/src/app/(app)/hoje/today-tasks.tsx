import { startOfDay, todayInSaoPaulo } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { EmptyState } from "@/components/page-header";
import { createTask } from "./actions";
import { NewItemForm } from "./new-item-form";
import { TaskList, type Task } from "./task-list";

const LIMIT = 200;

export async function TodayTasks({ supabase }: { supabase: SupabaseClient }) {
  // Abertas, mais as concluídas hoje. Só do espaço Pessoal enquanto não há espaços compartilhados na tela.
  const { data, error } = await supabase
    .from("items")
    .select("id, title, due_at, done_at, spaces!inner(kind)")
    .eq("kind", "task")
    .eq("spaces.kind", "personal")
    .is("deleted_at", null)
    .or(`done_at.is.null,done_at.gte.${startOfDay(todayInSaoPaulo())}`)
    .order("due_at", { ascending: true, nullsFirst: false })
    .order("created_at")
    .limit(LIMIT);

  const tasks: Task[] = data ?? [];
  const done = tasks.filter((task) => task.done_at).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="card">
        <NewItemForm action={createTask} label="Nova tarefa" initialOperationId={randomUUID()} withDate />
      </div>
      {error ? (
        <EmptyState>Não consegui carregar suas tarefas. Atualize a página para tentar de novo.</EmptyState>
      ) : tasks.length === 0 ? (
        <EmptyState>Nenhuma tarefa aberta. Adicione a primeira acima.</EmptyState>
      ) : (
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">Tarefas</h2>
            <p className="rounded-full bg-info-soft px-3 py-1 text-[13px] font-semibold text-info">
              {done} de {tasks.length} feitas
            </p>
          </div>
          <TaskList tasks={tasks} />
        </section>
      )}
    </div>
  );
}
