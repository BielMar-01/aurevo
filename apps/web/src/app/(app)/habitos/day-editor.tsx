"use client";

import type { Habit } from "@aurevo/core";
import { useState } from "react";
import { Modal } from "@/components/modal";
import { setDay } from "./check";
import { brDay } from "./format";

/** Quanto foi feito num dia, com uma anotação opcional. */
export function DayEditor({ habit, day, onDone }: { habit: Habit; day: string; onDone: () => void }) {
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const typed = String(values.get("amount") ?? "");
    const amount = Number(typed);
    if (!typed || !Number.isInteger(amount) || amount < 0 || amount > 100000) {
      return setError("Escreva um número inteiro. Zero tira a marcação.");
    }
    const note = String(values.get("note") ?? "").trim();
    if (!(await setDay(habit.id, day, amount, note))) return setError("Não consegui salvar.");
    onDone();
  }

  return (
    <Modal title={habit.title} onClose={onDone}>
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 font-semibold">
        Quanto em {brDay(day)}
        <input
          className="field font-normal"
          type="number"
          name="amount"
          min={0}
          max={100000}
          inputMode="numeric"
          defaultValue={habit.amounts?.[day] ?? 1}
        />
      </label>
      <label className="flex flex-col gap-1 font-semibold">
        Anotação (opcional, só você vê)
        <input
          className="field font-normal"
          name="note"
          maxLength={200}
          placeholder="Dom Casmurro, capítulo 12"
          autoComplete="off"
          defaultValue={habit.notes?.[day] ?? ""}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="button-primary">Salvar dia</button>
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
    </Modal>
  );
}
