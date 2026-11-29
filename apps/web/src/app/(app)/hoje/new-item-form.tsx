"use client";

import { SHARED_SPACES, type Person, type SharedSpace } from "@aurevo/core";
import { useRef, useState } from "react";
import { SelectField } from "@/components/fields";
import { enqueue } from "@/lib/offline/store";
import { HabitFields, readHabit, readTask, TaskFields } from "./item-fields";

interface Props {
  kind: "task" | "habit";
  label: string;
  /** Quem tem Casal ou Família escolhe quem vê. */
  spaces?: SharedSpace[];
  people?: Partial<Record<SharedSpace, Person[]>>;
}

/** Salva primeiro no aparelho, então funciona com ou sem rede. */
export function NewItemForm({ kind, label, spaces = [], people = {} }: Props) {
  const [error, setError] = useState<string>();
  const [to, setTo] = useState<SharedSpace | "">("");
  // Trocar a chave devolve as opções ao padrão depois de salvar.
  const [round, setRound] = useState(0);
  const nameInput = useRef<HTMLInputElement>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const title = String(values.get("title") ?? "").trim();
    if (!title) return setError("Escreva um nome.");
    const extra = kind === "task" ? readTask(values) : { dueAt: null, ...readHabit(values) };
    if ("error" in extra && extra.error) return setError(extra.error);

    // Limpa na hora, para um segundo toque não criar o item de novo.
    form.reset();
    setTo("");
    setRound((n) => n + 1);
    nameInput.current?.focus();
    setError(undefined);
    const saved = await enqueue({
      id: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      type: "create",
      kind,
      title,
      createdAt: new Date().toISOString(),
      ...(extra as Omit<ReturnType<typeof readTask>, "error"> & { dueAt: string | null }),
      ...(to ? { shared: true, to } : {}),
    });
    if (!saved) setError(`Não consegui salvar "${title}". Tente de novo.`);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 font-semibold">
        {label}
        <input ref={nameInput} className="field font-normal" name="title" maxLength={200} required />
      </label>
      {spaces.length > 0 && (
        // RN-031: o padrão é sempre "Só você".
        <SelectField
          label="Quem vê"
          name="visibility"
          options={[
            { value: "", label: "Só você" },
            ...spaces.map((value) => ({ value, label: SHARED_SPACES[value] })),
          ]}
          value={to}
          onChange={(e) => setTo(e.target.value as SharedSpace | "")}
        />
      )}
      {kind === "task" ? (
        <TaskFields key={round} people={to ? (people[to] ?? []) : []} />
      ) : (
        <HabitFields key={round} />
      )}
      <button className="button-primary self-start">Adicionar</button>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
    </form>
  );
}
