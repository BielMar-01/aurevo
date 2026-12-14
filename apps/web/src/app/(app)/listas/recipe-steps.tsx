"use client";

import {
  MAX_RECIPE_STEP_TEXT,
  MAX_RECIPE_STEP_TITLE,
  MAX_RECIPE_STEPS,
  moveRecipeStep,
  newRecipeStepId,
  nextStepTitle,
  oneLine,
  saveRecipeStep,
  type RecipeStep,
  type UserList,
} from "@aurevo/core";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { GrowingText } from "@/components/growing-text";
import { Modal } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";

const send = (list: UserList, steps: RecipeStep[]) =>
  enqueue({ id: crypto.randomUUID(), itemId: list.id, type: "setListSteps", steps });

function StepForm({ list, step, onDone }: { list: UserList; step?: RecipeStep; onDone: () => void }) {
  const steps = list.steps ?? [];
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const title = oneLine(String(values.get("title") ?? ""));
    if (!title) return setError("Escreva o título do passo.");
    const saved = await send(
      list,
      saveRecipeStep(steps, {
        id: step?.id ?? newRecipeStepId(),
        title,
        text: String(values.get("text") ?? "").trim(),
      }),
    );
    if (!saved) return setError("Não consegui salvar o passo. Tente de novo.");
    onDone();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 font-semibold">
        Título
        <GrowingText
          single
          name="title"
          maxLength={MAX_RECIPE_STEP_TITLE}
          defaultValue={step?.title ?? nextStepTitle(steps)}
          placeholder="Massa, cobertura…"
          required
          autoFocus
        />
      </label>
      <label className="flex flex-col gap-1 font-semibold">
        Como fazer
        <GrowingText name="text" minRows={4} maxLength={MAX_RECIPE_STEP_TEXT} defaultValue={step?.text ?? ""} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="button-primary">Salvar passo</button>
        <button type="button" className="button-ghost" onClick={onDone}>
          Cancelar
        </button>
      </div>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
    </form>
  );
}

/** O passo a passo de uma receita: passos com título e texto, na ordem em que a pessoa quiser. */
export function RecipeSteps({ list }: { list: UserList }) {
  const steps = list.steps ?? [];
  const [editing, setEditing] = useState<RecipeStep | "new">();
  const full = steps.length >= MAX_RECIPE_STEPS;

  function remove(step: RecipeStep) {
    if (!window.confirm(`Excluir o passo "${step.title}"?`)) return;
    void send(list, steps.filter((other) => other.id !== step.id));
  }

  return (
    <section className="card" aria-label="Passo a passo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[1.0625rem] font-semibold">Passo a passo</h2>
        <button
          type="button"
          disabled={full}
          onClick={() => setEditing("new")}
          className="inline-flex min-h-11 items-center gap-1 rounded-full border border-line-strong px-4 font-semibold text-brand disabled:opacity-60"
        >
          <Plus aria-hidden className="size-4" />
          Novo passo
        </button>
      </div>
      {steps.length === 0 ? (
        <p className="mt-2 text-ink-muted">
          Ainda sem passos. Acrescente o primeiro: a massa, o recheio, a cobertura…
        </p>
      ) : (
        <ol className="mt-2 flex flex-col gap-3">
          {steps.map((step, index) => (
            <li key={step.id} className="rounded-md border border-line p-3">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-note font-display font-semibold"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold break-words">{step.title}</h3>
                  {step.text && <p className="mt-1 break-words whitespace-pre-wrap">{step.text}</p>}
                </div>
              </div>
              <div className="mt-1 flex flex-wrap justify-end">
                <button
                  type="button"
                  aria-label={`Subir o passo: ${step.title}`}
                  disabled={index === 0}
                  onClick={() => void send(list, moveRecipeStep(steps, step.id, -1))}
                  className="flex size-11 items-center justify-center rounded-md text-brand disabled:opacity-40"
                >
                  <ArrowUp aria-hidden className="size-5" />
                </button>
                <button
                  type="button"
                  aria-label={`Descer o passo: ${step.title}`}
                  disabled={index === steps.length - 1}
                  onClick={() => void send(list, moveRecipeStep(steps, step.id, 1))}
                  className="flex size-11 items-center justify-center rounded-md text-brand disabled:opacity-40"
                >
                  <ArrowDown aria-hidden className="size-5" />
                </button>
                <button
                  type="button"
                  aria-label={`Editar o passo: ${step.title}`}
                  onClick={() => setEditing(step)}
                  className="flex size-11 items-center justify-center rounded-md text-brand"
                >
                  <Pencil aria-hidden className="size-5" />
                </button>
                <button
                  type="button"
                  aria-label={`Excluir o passo: ${step.title}`}
                  onClick={() => remove(step)}
                  className="flex size-11 items-center justify-center rounded-md text-brand"
                >
                  <Trash2 aria-hidden className="size-5" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {editing && (
        <Modal title={editing === "new" ? "Novo passo" : `Passo: ${editing.title}`} onClose={() => setEditing(undefined)}>
          <StepForm
            list={list}
            step={editing === "new" ? undefined : editing}
            onDone={() => setEditing(undefined)}
          />
        </Modal>
      )}
    </section>
  );
}
