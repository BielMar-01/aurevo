"use client";

import {
  formatLoad,
  parseLoad,
  SHEET_LIMITS,
  sheetEntrySchema,
  type Exercise,
  type SheetEntry,
} from "@aurevo/core";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field, SelectField } from "@/components/fields";
import { changePlan } from "./actions";

type Amount = "reps" | "time";

const whole = (form: FormData, name: string) => {
  const typed = String(form.get(name) ?? "").trim();
  return typed === "" ? 0 : Number(typed);
};

/** A ficha pede um número inteiro dentro do limite; o navegador já avisa antes de enviar. */
function NumberField(props: { label: string; name: string; min: number; max: number; value: number }) {
  const { value, label, ...rest } = props;
  return <Field label={label} type="number" inputMode="numeric" step={1} defaultValue={value} {...rest} />;
}

type Target =
  | { type: "add"; exercise: Pick<Exercise, "id" | "name" | "muscles" | "timed"> }
  | { type: "edit"; entry: SheetEntry };

interface Props {
  planId: string;
  target: Target;
  /** Quando a ficha é escolhida no próprio formulário. */
  plans?: { id: string; name: string }[];
}

/** Séries, repetições ou tempo, carga e descanso de um exercício na ficha. */
export function EntryForm({ planId, target, plans }: Props) {
  const entry = target.type === "edit" ? target.entry : null;
  const timed = entry ? entry.seconds !== undefined : target.type === "add" && target.exercise.timed;
  const [amount, setAmount] = useState<Amount>(timed ? "time" : "reps");
  const [firstId] = useState(() => crypto.randomUUID());
  const seconds = entry?.seconds ?? 60;

  async function save(form: FormData) {
    const load = parseLoad(String(form.get("load") ?? ""));
    if (load === null) return { error: "Escreva a carga em quilos, como 22,5 (até 1000)." };
    const base =
      target.type === "edit"
        ? { id: target.entry.id, exercise: target.entry.exercise, name: target.entry.name, muscle: target.entry.muscle }
        : {
            // O mesmo envio repetido não acrescenta o exercício duas vezes.
            id: String(form.get("operationId")),
            exercise: target.exercise.id,
            name: target.exercise.name,
            muscle: target.exercise.muscles[0]!,
          };
    const parsed = sheetEntrySchema.safeParse({
      ...base,
      sets: whole(form, "sets"),
      ...(amount === "reps"
        ? { reps: whole(form, "reps") }
        : { seconds: whole(form, "minutes") * 60 + whole(form, "seconds") }),
      ...(load ? { load_g: load } : {}),
      rest_s: whole(form, "rest"),
    });
    if (!parsed.success) return { error: "Confira os números: o tempo e as repetições precisam ser maiores que zero." };
    const to = plans ? String(form.get("plan")) : planId;
    return changePlan(to, { type: target.type, entry: parsed.data });
  }

  return (
    <ActionForm
      action={save}
      initialOperationId={firstId}
      submitLabel={entry ? "Salvar" : "Adicionar à ficha"}
      successMessage={entry ? "Salvo." : "Exercício adicionado."}
    >
      {plans && (
        <SelectField
          label="Ficha"
          name="plan"
          defaultValue={planId}
          options={plans.map((plan) => ({ value: plan.id, label: plan.name }))}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Séries" name="sets" min={1} max={SHEET_LIMITS.sets} value={entry?.sets ?? (timed ? 1 : 3)} />
        <SelectField
          label="Contar por"
          value={amount}
          onChange={(e) => setAmount(e.target.value as Amount)}
          options={[
            { value: "reps", label: "Repetições" },
            { value: "time", label: "Tempo" },
          ]}
        />
        {amount === "reps" ? (
          <div className="col-span-2">
            <NumberField label="Repetições por série" name="reps" min={1} max={SHEET_LIMITS.reps} value={entry?.reps ?? 10} />
          </div>
        ) : (
          <>
            <NumberField label="Minutos" name="minutes" min={0} max={SHEET_LIMITS.seconds / 60} value={Math.floor(seconds / 60)} />
            <NumberField label="Segundos" name="seconds" min={0} max={59} value={seconds % 60} />
          </>
        )}
        <Field
          label="Carga em kg (opcional)"
          name="load"
          inputMode="decimal"
          autoComplete="off"
          defaultValue={entry?.load_g ? formatLoad(entry.load_g).replace(/\s*kg$/, "").replace(/\./g, "") : ""}
        />
        <NumberField label="Descanso em segundos" name="rest" min={0} max={SHEET_LIMITS.restSeconds} value={entry?.rest_s ?? 60} />
      </div>
    </ActionForm>
  );
}
