"use client";

import { useActionState, useState } from "react";
import type { ItemState } from "./actions";

interface Props {
  action: (state: ItemState, form: FormData) => Promise<ItemState>;
  label: string;
  initialOperationId: string;
  withDate?: boolean;
}

export function NewItemForm({ action, label, initialOperationId, withDate }: Props) {
  // O mesmo id acompanha as tentativas de um item; só muda depois que ele é salvo.
  const [operationId, setOperationId] = useState(initialOperationId);
  const [state, submit, pending] = useActionState(async (previous: ItemState, form: FormData) => {
    const result = await action(previous, form);
    if (!result.error) setOperationId(crypto.randomUUID());
    return result;
  }, {});

  return (
    <form action={submit} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <input type="hidden" name="operationId" value={operationId} />
      <label className="flex flex-1 flex-col gap-1 font-semibold sm:min-w-52">
        {label}
        <input className="field font-normal" name="title" maxLength={200} defaultValue={state.title} required />
      </label>
      {withDate && (
        <label className="flex flex-col gap-1 font-semibold">
          Data (opcional)
          <input className="field font-normal" type="date" name="day" defaultValue={state.day} />
        </label>
      )}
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
