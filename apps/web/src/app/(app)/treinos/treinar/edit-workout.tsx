"use client";

import {
  addSet,
  amountText,
  changeSet,
  isTimedExercise,
  kgText,
  parseKg,
  removeExercise,
  removeSet,
  sameExercises,
  SET_TYPE_KEYS,
  SET_TYPE_HINTS,
  SET_TYPES,
  setAmount,
  SHEET_LIMITS,
  validateEdit,
  type LoggedExercise,
  type SavedWorkout,
  type SetType,
} from "@aurevo/core";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { ModalButton, useModal } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";
import { notify } from "@/lib/undo";

function EditForm({ workout }: { workout: SavedWorkout }) {
  const modal = useModal();
  const [list, setList] = useState<LoggedExercise[]>(workout.exercises);
  // O texto da carga enquanto se digita ("2," ainda não é um número): sai quando o campo perde o foco.
  const [typing, setTyping] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const update = (id: string, change: (exercise: LoggedExercise) => LoggedExercise) =>
    setList((current) => current.map((exercise) => (exercise.id === id ? change(exercise) : exercise)));

  async function save() {
    if (saving) return;
    const problem = validateEdit(list);
    if (problem) return setError(problem);
    // Nada mudou: não há o que guardar.
    if (sameExercises(list, workout.exercises)) return modal?.close();
    setSaving(true);
    const saved = await enqueue({ id: crypto.randomUUID(), itemId: workout.id, type: "editWorkout", exercises: list });
    if (!saved) {
      setSaving(false);
      return setError("Não consegui guardar as mudanças. Tente de novo.");
    }
    modal?.close();
    notify("Treino atualizado.");
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[0.8125rem] text-ink-muted">
        Acrescente, mude ou tire séries. O dia, a duração e o nome do treino não mudam.
      </p>
      {list.map((exercise) => {
        const timed = isTimedExercise(exercise);
        return (
          <section key={exercise.id} aria-label={exercise.name} className="rounded-md border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <h3 className="min-w-0 font-semibold break-words">{exercise.name}</h3>
              {list.length > 1 && (
                <button
                  type="button"
                  aria-label={`Tirar o exercício ${exercise.name} do treino`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-md text-brand"
                  onClick={() => {
                    if (window.confirm(`Tirar "${exercise.name}" deste treino?`)) setList((current) => removeExercise(current, exercise.id));
                  }}
                >
                  <Trash2 aria-hidden className="size-5" />
                </button>
              )}
            </div>
            {exercise.sets.length === 0 && (
              <p className="text-ink-muted">Nenhuma série guardada. Acrescente a primeira.</p>
            )}
            <ol aria-label={`Séries de ${exercise.name}`} className="ruled">
              {exercise.sets.map((set, index) => {
                const loadKey = `${exercise.id}:${index}`;
                return (
                  <li key={index} className="flex flex-col gap-2 py-2">
                    <div className="flex flex-wrap items-end gap-2">
                      <span className="w-14 pb-3 text-[0.8125rem] font-semibold text-ink-muted">Série {index + 1}</span>
                      <label className="flex w-24 flex-col gap-1 text-[0.8125rem] text-ink-muted">
                        {timed ? "Segundos" : "Repetições"}
                        <input
                          inputMode="numeric"
                          autoComplete="off"
                          value={amountText(set)}
                          onChange={(event) => {
                            const text = event.target.value.replace(/\D/g, "").slice(0, 4);
                            update(exercise.id, (current) => setAmount(current, index, text === "" ? undefined : Number(text)));
                          }}
                          className="field min-h-11 text-ink"
                        />
                      </label>
                      <label className="flex w-24 flex-col gap-1 text-[0.8125rem] text-ink-muted">
                        Carga (kg)
                        <input
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="sem carga"
                          value={typing[loadKey] ?? kgText(set.load_g)}
                          onChange={(event) => {
                            const text = event.target.value;
                            setTyping((current) => ({ ...current, [loadKey]: text }));
                            const grams = parseKg(text);
                            // Texto ainda incompleto ("2,") fica só no campo, até virar um número.
                            if (grams !== null) update(exercise.id, (current) => changeSet(current, index, { load_g: grams }));
                          }}
                          onBlur={() =>
                            setTyping((current) => {
                              const rest = { ...current };
                              delete rest[loadKey];
                              return rest;
                            })
                          }
                          className="field min-h-11 text-ink"
                        />
                      </label>
                      <button
                        type="button"
                        aria-label={`Tirar a série ${index + 1} de ${exercise.name}`}
                        className="flex size-11 items-center justify-center rounded-md text-brand"
                        onClick={() => update(exercise.id, (current) => removeSet(current, index))}
                      >
                        <Trash2 aria-hidden className="size-5" />
                      </button>
                    </div>
                    <label className="flex items-center gap-2 pl-14 text-[0.8125rem] text-ink-muted">
                      Tipo
                      <select
                        aria-label={`Tipo da série ${index + 1} de ${exercise.name}`}
                        title={SET_TYPE_HINTS[set.type ?? "work"]}
                        value={set.type ?? "work"}
                        onChange={(event) =>
                          update(exercise.id, (current) => changeSet(current, index, { type: event.target.value as SetType }))
                        }
                        className="field min-h-11 w-auto max-w-full py-1 text-[0.9375rem] text-ink"
                      >
                        {SET_TYPE_KEYS.map((key) => (
                          <option key={key} value={key}>
                            {SET_TYPES[key]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </li>
                );
              })}
            </ol>
            <button
              type="button"
              className="button-ghost mt-1 inline-flex items-center gap-1"
              disabled={exercise.sets.length >= SHEET_LIMITS.sets}
              onClick={() => update(exercise.id, addSet)}
            >
              <Plus aria-hidden className="size-4" />
              Acrescentar série
            </button>
          </section>
        );
      })}
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button-primary" disabled={saving} onClick={() => void save()}>
          Salvar mudanças
        </button>
        <button type="button" className="button-ghost" onClick={() => modal?.close()}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

/** Abre a edição de um treino de séries já guardado (RN-215). Treino por tempo não tem séries. */
export function EditWorkout({ workout }: { workout: SavedWorkout }) {
  if (workout.timer) return null;
  return (
    <ModalButton label="Editar treino" title={`Editar: ${workout.name}`} variant="ghost" className="!mt-0 self-start">
      <EditForm workout={workout} />
    </ModalButton>
  );
}
