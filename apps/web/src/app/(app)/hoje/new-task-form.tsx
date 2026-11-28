"use client";

import { useActionState, useState } from "react";
import { createTask, type TaskState } from "./actions";

export function NewTaskForm({ initialOperationId }: { initialOperationId: string }) {
  // O mesmo id acompanha as tentativas de uma tarefa; só muda depois que ela é salva.
  const [operationId, setOperationId] = useState(initialOperationId);
  const [state, action, pending] = useActionState(async (previous: TaskState, form: FormData) => {
    const result = await createTask(previous, form);
    if (!result.error) setOperationId(crypto.randomUUID());
    return result;
  }, {});

  return (
    <form action={action} className="card flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <input type="hidden" name="operationId" value={operationId} />
      <label className="flex flex-1 flex-col gap-1 font-semibold sm:min-w-60">
        Nova tarefa
        <input className="field font-normal" name="title" maxLength={200} defaultValue={state.title} required />
      </label>
      <label className="flex flex-col gap-1 font-semibold">
        Data (opcional)
        <input className="field font-normal" type="date" name="day" defaultValue={state.day} />
      </label>
      <button className="button-primary" disabled={pending}>
        {pending ? "Salvando…" : "Adicionar"}
      </button>
      {state.error && (
        <p role="alert" className="w-full text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}
