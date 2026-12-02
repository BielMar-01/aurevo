"use client";

import {
  activeExercise,
  CATALOG,
  doneCount,
  finishWorkout,
  formatLoad,
  formatSeconds,
  hasAnimation,
  parseLoad,
  reduceWorkout,
  SHEET_LIMITS,
  workoutLogSchema,
  type ActiveExercise,
  type ActiveSet,
  type ActiveWorkout,
  type Exercise,
  type LastSets,
  type SavedWorkout,
  type WorkoutAction,
} from "@aurevo/core";
import { Check } from "lucide-react";
import { useState } from "react";
import { ExerciseAnimation } from "@/components/exercise-figure";
import { ModalButton, useModal } from "@/components/modal";
import { primeAlarm } from "@/lib/alarm";
import { changeWorkout, enqueue } from "@/lib/offline/store";
import { ExerciseTags, useExerciseFilter } from "../exercise-filter";
import { Timers } from "./timers";

type Field = "reps" | "seconds" | "load_g";
type Act = (action: WorkoutAction) => void;

const show = (field: Field, value: number | undefined) =>
  value === undefined
    ? ""
    : field === "load_g"
      ? formatLoad(value).replace(/\s*kg$/, "").replace(/\./g, "")
      : String(value);

/** undefined: campo vazio. null: não é um número que sirva. */
function read(field: Field, text: string): number | undefined | null {
  if (field === "load_g") return parseLoad(text);
  if (!text.trim()) return undefined;
  const value = Number(text);
  const max = field === "reps" ? SHEET_LIMITS.reps : SHEET_LIMITS.seconds;
  return Number.isInteger(value) && value >= 1 && value <= max ? value : null;
}

/** Grava quando a pessoa sai do campo: enquanto digita, "22," continua como está. */
function SetInput({ field, value, label, onSave }: {
  field: Field;
  value: number | undefined;
  label: string;
  onSave: (value: number | undefined) => void;
}) {
  const [text, setText] = useState(() => show(field, value));
  const [seen, setSeen] = useState(value);
  // O valor pode mudar por fora, quando a carga de uma série anterior desce para esta.
  if (seen !== value) {
    setSeen(value);
    setText(show(field, value));
  }
  return (
    <input
      aria-label={label}
      inputMode={field === "load_g" ? "decimal" : "numeric"}
      autoComplete="off"
      value={text}
      onChange={(event) => setText(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={() => {
        const next = read(field, text);
        // O que não serve volta ao que estava.
        if (next === null) setText(show(field, value));
        else if (next !== value) onSave(next);
        else setText(show(field, value));
      }}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      className="field w-full min-w-0 text-center tabular-nums"
    />
  );
}

const COLUMNS = "grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_3rem] items-center gap-2";

function SetRow({ exercise, set, index, act }: {
  exercise: ActiveExercise;
  set: ActiveSet;
  index: number;
  act: Act;
}) {
  const amount: Field = set.seconds !== undefined || (set.reps === undefined && exercise.sets[0]?.seconds !== undefined) ? "seconds" : "reps";
  const of = `série ${index + 1}, ${exercise.name}`;
  const save = (field: Field) => (value: number | undefined) =>
    act({ type: "value", exercise: exercise.id, set: set.key, field, value });
  return (
    <li className={`${COLUMNS} py-1`}>
      <span aria-hidden className="text-center font-display text-lg font-semibold text-ink-muted">
        {index + 1}
      </span>
      <SetInput
        field={amount}
        value={set[amount]}
        label={`${amount === "reps" ? "Repetições" : "Segundos"}, ${of}`}
        onSave={save(amount)}
      />
      <SetInput field="load_g" value={set.load_g} label={`Carga em kg, ${of}`} onSave={save("load_g")} />
      <button
        type="button"
        aria-pressed={set.done}
        aria-label={`Feita: ${of}`}
        onClick={() => {
          primeAlarm();
          act({ type: "mark", exercise: exercise.id, set: set.key, done: !set.done });
        }}
        className={`flex size-12 items-center justify-center rounded-md border-2 ${set.done ? "border-brand bg-brand text-on-brand" : "border-line-strong text-ink-subtle"}`}
      >
        <Check aria-hidden className="size-6" strokeWidth={set.done ? 3 : 1.5} />
      </button>
    </li>
  );
}

function ExerciseCard({ exercise, act }: { exercise: ActiveExercise; act: Act }) {
  const timed = exercise.sets[0]?.seconds !== undefined;
  const done = exercise.sets.filter((s) => s.done).length;
  return (
    <section aria-label={exercise.name} className="card py-3">
      <h2 className="font-display text-xl font-semibold break-words">{exercise.name}</h2>
      <p className="text-[0.8125rem] text-ink-muted">
        {done} de {exercise.sets.length} feitas ·{" "}
        {exercise.rest_s > 0 ? `descanso ${formatSeconds(exercise.rest_s)}` : "sem descanso"}
      </p>
      <div aria-hidden className={`${COLUMNS} mt-2 text-center text-[0.8125rem] text-ink-muted`}>
        <span>Série</span>
        <span>{timed ? "Segundos" : "Repetições"}</span>
        <span>Carga (kg)</span>
        <span>Feita</span>
      </div>
      <ol aria-label={`Séries de ${exercise.name}`}>
        {exercise.sets.map((set, index) => (
          <SetRow key={set.key} exercise={exercise} set={set} index={index} act={act} />
        ))}
      </ol>
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        {exercise.sets.length < SHEET_LIMITS.sets && (
          <button
            type="button"
            className="min-h-11 font-semibold text-brand"
            aria-label={`Mais uma série: ${exercise.name}`}
            onClick={() => act({ type: "addSet", exercise: exercise.id, key: crypto.randomUUID() })}
          >
            + Série
          </button>
        )}
        {exercise.sets.length > 1 && !exercise.sets.at(-1)!.done && (
          <button
            type="button"
            className="min-h-11 font-semibold text-brand"
            aria-label={`Tirar a última série: ${exercise.name}`}
            onClick={() => act({ type: "removeSet", exercise: exercise.id, set: exercise.sets.at(-1)!.key })}
          >
            − Série
          </button>
        )}
        {hasAnimation(exercise.exercise) && (
          <ModalButton label="Ver animação" ariaLabel={`Ver animação: ${exercise.name}`} title={exercise.name} variant="ghost" className="!mt-0 !border-0 !px-0 !text-brand">
            <ExerciseAnimation exercise={exercise.exercise} name={exercise.name} />
          </ModalButton>
        )}
        <button
          type="button"
          className="ml-auto min-h-11 text-[0.8125rem] font-semibold text-ink-muted"
          aria-label={`Tirar do treino: ${exercise.name}`}
          onClick={() => {
            if (done === 0 || window.confirm(`Tirar "${exercise.name}"? As séries feitas dele não serão guardadas.`)) {
              act({ type: "removeExercise", exercise: exercise.id });
            }
          }}
        >
          Tirar
        </button>
      </div>
    </section>
  );
}

/** Entra com 3 séries; dá para mudar durante o treino. */
function PickExercise({ exercises, last, act }: { exercises: Exercise[]; last: LastSets; act: Act }) {
  const { found, controls } = useExerciseFilter(exercises);
  const modal = useModal();
  return (
    <div className="flex flex-col gap-3">
      {controls}
      <ul aria-label="Escolha o exercício" className="ruled">
        {found.map((exercise) => (
          <li key={exercise.id}>
            <button
              type="button"
              className="min-h-14 w-full py-2 text-left"
              onClick={() => {
                const before = last[exercise.id];
                act({
                  type: "addExercise",
                  value: activeExercise(
                    {
                      id: crypto.randomUUID(),
                      exercise: exercise.id,
                      name: exercise.name,
                      muscle: exercise.muscles[0]!,
                      sets: 3,
                      ...(exercise.timed
                        ? { seconds: before?.[0]?.seconds ?? 60 }
                        : { reps: before?.[0]?.reps ?? 10 }),
                      rest_s: 60,
                    },
                    last,
                    () => crypto.randomUUID(),
                  ),
                });
                modal?.close();
              }}
            >
              <span className="block font-semibold break-words">{exercise.name}</span>
              <ExerciseTags exercise={exercise} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Props {
  workout: ActiveWorkout;
  custom: { id: string; name: string; muscle: Exercise["muscles"][number]; modality: Exercise["modalities"][number] }[];
  last: LastSets;
  onFinished: (saved: SavedWorkout) => void;
}

export function ActiveWorkoutView({ workout, custom, last, onFinished }: Props) {
  const [error, setError] = useState<string>();
  const [finishing, setFinishing] = useState(false);
  // A mudança vale sobre o que está gravado, com a hora do toque.
  const act: Act = (action) => {
    const now = Date.now();
    void changeWorkout((current) =>
      current?.id === workout.id ? reduceWorkout(current, action, now) : current,
    );
  };
  const exercises: Exercise[] = [
    ...CATALOG,
    ...custom.map((c) => ({ id: c.id, name: c.name, muscles: [c.muscle], modalities: [c.modality], custom: true })),
  ];

  const discard = (question: string) => {
    if (window.confirm(question)) void changeWorkout((current) => (current?.id === workout.id ? null : current));
  };

  async function finish() {
    if (finishing) return;
    setError(undefined);
    const saved = finishWorkout(workout, Date.now());
    if (!saved) return discard("Nenhuma série foi marcada, então não há o que guardar. Descartar o treino?");
    const pending = workout.exercises.reduce((sum, e) => sum + e.sets.length, 0) - doneCount(workout);
    if (
      pending > 0 &&
      !window.confirm(
        `${pending === 1 ? "Falta 1 série" : `Faltam ${pending} séries`}. Terminar assim mesmo? Só o que foi marcado é guardado.`,
      )
    ) {
      return;
    }
    const { id, ...log } = saved;
    if (!workoutLogSchema.safeParse(log).success) {
      return setError("Não consegui montar o registro. Confira as séries e tente de novo.");
    }
    setFinishing(true);
    // Sai do andamento e entra na fila na mesma gravação: nunca some nem fica em dobro.
    if (await enqueue({ id: crypto.randomUUID(), itemId: id, type: "logWorkout", log }, { workout: null })) {
      onFinished(saved);
    } else {
      setFinishing(false);
    }
  }

  return (
    // Folga embaixo, para o descanso não cobrir os botões do fim.
    <div className="pb-24">
      <h2 className="mb-2 font-display text-[26px] leading-8 font-semibold break-words">{workout.name}</h2>
      <Timers workout={workout} act={act} />
      {workout.exercises.length === 0 && (
        <p className="card text-ink-muted">Adicione o primeiro exercício do treino.</p>
      )}
      <div className="flex flex-col gap-3">
        {workout.exercises.map((exercise) => (
          <ExerciseCard key={exercise.id} exercise={exercise} act={act} />
        ))}
      </div>
      {workout.exercises.length < SHEET_LIMITS.entries && (
        <ModalButton label="Adicionar exercício" variant="ghost">
          <PickExercise exercises={exercises} last={last} act={act} />
        </ModalButton>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="button-primary" disabled={finishing} onClick={() => void finish()}>
          Terminar treino
        </button>
        <button
          type="button"
          className="min-h-11 font-semibold text-ink-muted"
          onClick={() => discard("Descartar este treino? Nada dele será guardado.")}
        >
          Descartar
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-negative">
          {error}
        </p>
      )}
    </div>
  );
}
