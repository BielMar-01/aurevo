"use client";

import {
  dueAtFromDay,
  SHARED_SPACES,
  TASK_REPEATS,
  todayInSaoPaulo,
  type SharedSpace,
  type TaskRepeat,
} from "@aurevo/core";
import { useState } from "react";
import { SelectField } from "@/components/fields";
import { enqueue } from "@/lib/offline/store";

interface Props {
  kind: "task" | "habit";
  label: string;
  /** Data e repetição: só para tarefas. */
  withDate?: boolean;
  /** Quem tem Casal ou Família escolhe quem vê. */
  spaces?: SharedSpace[];
}

const REPEAT_OPTIONS = [
  { value: "", label: "Não repete" },
  ...Object.entries(TASK_REPEATS).map(([value, label]) => ({ value, label })),
];

/** Salva primeiro no aparelho, então funciona com ou sem rede. */
export function NewItemForm({ kind, label, withDate, spaces = [] }: Props) {
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const title = String(values.get("title") ?? "").trim();
    const repeat = String(values.get("repeat") ?? "") as TaskRepeat | "";
    // Uma repetida sem data começa hoje.
    const day = String(values.get("day") ?? "") || (repeat ? todayInSaoPaulo() : "");

    if (!title) return setError("Escreva um nome.");
    const dueAt = day ? dueAtFromDay(day) : null;
    if (day && !dueAt) return setError("Essa data não existe.");

    const to = String(values.get("visibility") ?? "") as SharedSpace | "";

    // Limpa na hora, para um segundo toque não criar o item de novo.
    form.reset();
    setError(undefined);
    const saved = await enqueue({
      id: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      type: "create",
      kind,
      title,
      dueAt,
      createdAt: new Date().toISOString(),
      ...(repeat ? { repeat } : {}),
      ...(to ? { shared: true, to } : {}),
    });
    if (!saved) setError(`Não consegui salvar "${title}". Tente de novo.`);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <label className="flex flex-1 flex-col gap-1 font-semibold sm:min-w-52">
        {label}
        <input className="field font-normal" name="title" maxLength={200} required />
      </label>
      {withDate && (
        <>
          <label className="flex flex-col gap-1 font-semibold">
            Data (opcional)
            <input className="field font-normal" type="date" name="day" />
          </label>
          <SelectField label="Repetir" name="repeat" options={REPEAT_OPTIONS} />
        </>
      )}
      {spaces.length > 0 && (
        // RN-031: o padrão é sempre "Só você".
        <SelectField
          label="Quem vê"
          name="visibility"
          options={[
            { value: "", label: "Só você" },
            ...spaces.map((value) => ({ value, label: SHARED_SPACES[value] })),
          ]}
        />
      )}
      <button className="button-primary">Adicionar</button>
      {error && (
        <p role="alert" className="w-full text-negative">
          {error}
        </p>
      )}
    </form>
  );
}
