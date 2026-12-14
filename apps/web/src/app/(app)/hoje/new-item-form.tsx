"use client";

import { oneLine, SHARED_SPACES, type ArtKey, type Person, type SharedSpace } from "@aurevo/core";
import { useRef, useState } from "react";
import { SelectField } from "@/components/fields";
import { GrowingText } from "@/components/growing-text";
import { useModal } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";
import { notify } from "@/lib/undo";
import { ArtField } from "../habitos/art-picker";
import { HabitFields, readHabit, readTask, TaskFields } from "./item-fields";

interface Props {
  kind: "task" | "habit";
  label: string;
  /** Quem tem Casal ou Família escolhe quem vê. */
  spaces?: SharedSpace[];
  people?: Partial<Record<SharedSpace, Person[]>>;
  /** Onde o item nasce se a pessoa não mudar. null: "Só você". */
  initial?: SharedSpace | null;
  /** Dia já preenchido numa tarefa (AAAA-MM-DD), como na Agenda. */
  defaultDay?: string;
}

/** Salva primeiro no aparelho, então funciona com ou sem rede. */
export function NewItemForm({ kind, label, spaces = [], people = {}, initial = null, defaultDay }: Props) {
  const [error, setError] = useState<string>();
  // Enquanto a pessoa não mexe, acompanha o padrão, que pode chegar depois com a sincronização.
  const [picked, setTo] = useState<SharedSpace | "" | null>(null);
  const to = picked ?? initial ?? "";
  // Trocar a chave devolve as opções ao padrão depois de salvar.
  const [round, setRound] = useState(0);
  const nameInput = useRef<HTMLTextAreaElement>(null);
  const modal = useModal();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const title = oneLine(String(values.get("title") ?? ""));
    if (!title) return setError("Escreva um nome.");
    const extra = kind === "task" ? readTask(values) : { dueAt: null, ...readHabit(values) };
    if ("error" in extra && extra.error) return setError(extra.error);
    const art = String(values.get("art") ?? "") as ArtKey | "";

    // Limpa na hora, para um segundo toque não criar o item de novo.
    form.reset();
    setTo(null);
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
      ...(art ? { art } : {}),
    });
    if (!saved) return setError(`Não consegui salvar "${title}". Tente de novo.`);
    if (modal) {
      notify(`${kind === "task" ? "Tarefa criada" : "Hábito criado"}: ${title}`);
      modal.close();
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 font-semibold">
        {label}
        {/* Pelo "+", o formulário chega depois de o modal abrir: o cursor vem para cá. */}
        <GrowingText
          single
          ref={nameInput}
          name="title"
          maxLength={200}
          required
          autoFocus={Boolean(modal)}
        />
      </label>
      {spaces.length > 0 && (
        // RN-031: quem vê aparece sempre, já com o padrão que a pessoa escolheu.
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
        <>
          <TaskFields key={round} people={to ? (people[to] ?? []) : []} defaultDay={defaultDay} />
          <ArtField key={`art-${round}`} plain />
        </>
      ) : (
        <>
          <HabitFields key={round} shared={Boolean(to)} />
          <ArtField key={`art-${round}`} />
        </>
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
