"use client";

import { Heading } from "@/components/ui";
import {
  activeExercise,
  withPhotos,
  loadSuggestion,
  CATALOG,
  doneCount,
  exerciseGuide,
  finishWorkout,
  formatLoad,
  formatSeconds,
  MUSCLES,
  parseLoad,
  reduceWorkout,
  SET_TYPE_HINTS,
  SET_TYPE_KEYS,
  SET_TYPES,
  SHEET_LIMITS,
  workoutLogSchema,
  type ActiveExercise,
  type DoneSet,
  type ActiveSet,
  type ActiveWorkout,
  type Exercise,
  type LastSets,
  type SavedWorkout,
  type SetType,
  type WorkoutAction,
} from "@aurevo/core";
import { Check, ChevronLeft, ChevronRight, Flag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ModalButton, useModal } from "@/components/modal";
import { MuscleFigure } from "@/components/muscle-figure";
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
    <li className="py-1">
    <div className={COLUMNS}>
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
    </div>
    <label className="mt-1 flex items-center gap-2 pl-9 text-[0.8125rem] text-ink-muted">
      Tipo
      <select
        aria-label={`Tipo da série: ${of}`}
        title={SET_TYPE_HINTS[set.type ?? "work"]}
        value={set.type ?? "work"}
        onChange={(event) =>
          act({ type: "setType", exercise: exercise.id, set: set.key, value: event.target.value as SetType })
        }
        className="field min-h-11 w-auto max-w-full py-1 text-[0.9375rem]"
      >
        {SET_TYPE_KEYS.map((key) => (
          <option key={key} value={key}>
            {SET_TYPES[key]}
          </option>
        ))}
      </select>
    </label>
    {set.type && set.type !== "work" && (
      <p className="pl-9 text-[0.75rem] text-ink-muted">{SET_TYPE_HINTS[set.type]}</p>
    )}
    </li>
  );
}

/** Um exercício por tela: o desenho do corpo, um resumo curto e as séries. */
function ExerciseSlide({
  exercise,
  info,
  before,
  index,
  total,
  act,
  next,
}: {
  exercise: ActiveExercise;
  info: Exercise | undefined;
  /** O que fez na última vez, para sugerir a carga de hoje (RN-205). */
  before?: DoneSet[];
  index: number;
  total: number;
  act: Act;
  next: () => void;
}) {
  const timed = exercise.sets[0]?.seconds !== undefined;
  const done = exercise.sets.filter((s) => s.done).length;
  const all = done === exercise.sets.length;
  const { howTo: summary } = exerciseGuide(exercise.exercise, info?.description);
  // Só antes de começar o exercício: depois a pessoa já decidiu a carga.
  const suggestion = done === 0 ? loadSuggestion(before, exercise.sets[0]?.reps) : null;
  const muscles = info?.muscles ?? [exercise.muscle];
  return (
    <section aria-label={exercise.name} className="card flex h-full flex-col py-3">
      <p className="text-[0.8125rem] font-semibold text-ink-muted">
        Exercício {index + 1} de {total}
      </p>
      <h2 className="font-display text-2xl leading-7 font-semibold break-words">{exercise.name}</h2>
      <div className="mt-2 grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-3">
        <MuscleFigure muscles={muscles} />
        <div className="min-w-0">
          <p className="text-[0.8125rem] font-semibold text-brand">{muscles.map((m) => MUSCLES[m]).join(" · ")}</p>
          {summary && <p className="mt-1 text-[0.875rem] leading-5 text-ink-muted">{summary}</p>}
          {info?.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- foto privada da própria pessoa (RN-214)
            <img src={info.photo} alt="Minha foto deste exercício"
              loading="lazy"
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
              className="mt-2 max-h-40 w-full rounded-md object-contain"
            />
          )}
          <p className="mt-1 text-[0.8125rem] text-ink-muted">
            {done} de {exercise.sets.length} feitas ·{" "}
            {exercise.rest_s > 0 ? `descanso ${formatSeconds(exercise.rest_s)}` : "sem descanso"}
          </p>
        </div>
      </div>
      {suggestion && (
        <p className="mt-2 rounded-md bg-info-soft p-2 text-[0.8125rem] text-info">
          Na última vez você fez {suggestion.sets === 1 ? "a série" : `as ${suggestion.sets} séries`} com {formatLoad(suggestion.fromG)} na meta. Hoje, tente {formatLoad(suggestion.toG)}.
        </p>
      )}
      <div aria-hidden className={`${COLUMNS} mt-3 text-center text-[0.8125rem] text-ink-muted`}>
        <span>Série</span>
        <span>{timed ? "Segundos" : "Repetições"}</span>
        <span>Carga (kg)</span>
        <span>Feita</span>
      </div>
      <ol aria-label={`Séries de ${exercise.name}`}>
        {exercise.sets.map((set, i) => (
          <SetRow key={set.key} exercise={exercise} set={set} index={i} act={act} />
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
      <button
        type="button"
        onClick={next}
        className={`mt-auto min-h-12 rounded-md font-semibold ${all ? "button-primary" : "button-ghost"}`}
      >
        {index + 1 === total ? "Ir para o fim do treino" : all ? "Próximo exercício" : "Pular para o próximo"}
        <ChevronRight aria-hidden className="size-5" />
      </button>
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
  /** Os exercícios com foto própria (RN-214). */
  photos?: string[];
  onFinished: (saved: SavedWorkout) => void;
}

export function ActiveWorkoutView({ workout, custom, last, photos, onFinished }: Props) {
  const [error, setError] = useState<string>();
  const [finishing, setFinishing] = useState(false);
  // A mudança vale sobre o que está gravado, com a hora do toque.
  const act: Act = (action) => {
    const now = Date.now();
    void changeWorkout((current) =>
      current?.id === workout.id ? reduceWorkout(current, action, now) : current,
    );
  };
  const exercises: Exercise[] = withPhotos(
    [
      ...CATALOG,
      ...custom.map((c) => ({ id: c.id, name: c.name, muscles: [c.muscle], modalities: [c.modality], custom: true })),
    ],
    photos,
  );

  const discard = (question: string) => {
    if (window.confirm(question)) void changeWorkout((current) => (current?.id === workout.id ? null : current));
  };

  async function finish() {
    if (finishing) return;
    setError(undefined);
    const saved = finishWorkout(workout, Date.now());
    if (!saved) return discard("Este treino não tem nenhum exercício, então não há o que guardar. Descartar o treino?");
    const pending = workout.exercises.reduce((sum, e) => sum + e.sets.length, 0) - doneCount(workout);
    const nothingMarked = doneCount(workout) === 0;
    if (
      nothingMarked &&
      !window.confirm("Nenhuma série foi marcada. Guardar o treino assim mesmo, só com a data, a duração e os exercícios?")
    ) {
      return;
    }
    if (
      !nothingMarked &&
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

  // O carrossel: um exercício por tela, e a última tela é o fim do treino. Deslizar ou tocar nos botões muda de tela.
  const slides = workout.exercises.length + 1;
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const at = Math.min(current, slides - 1);

  const goTo = (index: number) => {
    const el = track.current;
    if (!el) return;
    const target = Math.max(0, Math.min(index, slides - 1));
    el.scrollTo({ left: target * el.clientWidth, behavior: "smooth" });
    setCurrent(target);
  };

  // Ao acabar a última série de um exercício, segue sozinho para o próximo.
  const finishedBefore = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const seen = finishedBefore.current;
    workout.exercises.forEach((exercise, index) => {
      const complete = exercise.sets.length > 0 && exercise.sets.every((set) => set.done);
      if (complete && seen[exercise.id] === false && index === at) {
        const timer = window.setTimeout(() => goTo(index + 1), 700);
        seen[exercise.id] = true;
        return () => window.clearTimeout(timer);
      }
      seen[exercise.id] = complete;
    });
    // goTo muda a cada renderização; só o andamento das séries dispara.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.exercises, at]);

  const totalSets = workout.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const doneSets = doneCount(workout);
  const exercisesDone = workout.exercises.filter((e) => e.sets.length > 0 && e.sets.every((set) => set.done)).length;

  return (
    // Folga embaixo, para o descanso não cobrir os botões do fim.
    <div className="pb-24">
      <h2 className="mb-2 font-display text-[26px] leading-8 font-semibold break-words">{workout.name}</h2>
      <Timers workout={workout} act={act} />
      {workout.exercises.length === 0 && (
        <p className="card text-ink-muted">Adicione o primeiro exercício do treino.</p>
      )}

      <div className="mb-2 flex items-center gap-2">
        <button type="button" aria-label="Exercício anterior" disabled={at === 0} onClick={() => goTo(at - 1)} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong disabled:opacity-30">
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <ol aria-label="Exercícios do treino" className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
          {workout.exercises.map((exercise, index) => {
            const complete = exercise.sets.length > 0 && exercise.sets.every((set) => set.done);
            return (
              <li key={exercise.id}>
                <button
                  type="button"
                  aria-label={`${exercise.name}${complete ? ", feito" : ""}`}
                  aria-current={index === at ? "step" : undefined}
                  onClick={() => goTo(index)}
                  className="flex size-6 items-center justify-center"
                >
                  <span className={`block rounded-full transition-all ${index === at ? "h-3 w-6" : "size-3"} ${complete ? "bg-positive" : index === at ? "bg-brand" : "bg-line-strong"}`} />
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" aria-label="Fim do treino" aria-current={at === slides - 1 ? "step" : undefined} onClick={() => goTo(slides - 1)} className="flex size-6 items-center justify-center">
              <Flag aria-hidden className={`size-4 ${at === slides - 1 ? "text-brand" : "text-line-strong"}`} />
            </button>
          </li>
        </ol>
        <button type="button" aria-label="Próximo exercício" disabled={at === slides - 1} onClick={() => goTo(at + 1)} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong disabled:opacity-30">
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>

      <div
        ref={track}
        onScroll={(event) => {
          const el = event.currentTarget;
          if (el.clientWidth > 0) setCurrent(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex snap-x snap-mandatory items-stretch overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {workout.exercises.map((exercise, index) => (
          <div key={exercise.id} className="w-full shrink-0 snap-center px-1">
            <ExerciseSlide
              exercise={exercise}
              info={exercises.find((e) => e.id === exercise.exercise)}
              before={last[exercise.exercise]}
              index={index}
              total={workout.exercises.length}
              act={act}
              next={() => goTo(index + 1)}
            />
          </div>
        ))}
        <div className="w-full shrink-0 snap-center px-1">
          <section aria-label="Fim do treino" className="card flex h-full flex-col gap-3 py-3">
            <Heading level={2}>Fim do treino</Heading>
            <p className="font-display text-lg">
              {exercisesDone} de {workout.exercises.length} exercícios · {doneSets} de {totalSets} séries
            </p>
            {workout.exercises.length < SHEET_LIMITS.entries && (
              <ModalButton label="Adicionar exercício" variant="ghost">
                <PickExercise exercises={exercises} last={last} act={act} />
              </ModalButton>
            )}
            <div className="mt-auto flex flex-wrap items-center gap-3">
              <button type="button" className="button-primary" disabled={finishing} onClick={() => void finish()}>
                Terminar treino
              </button>
              <button type="button" className="min-h-11 font-semibold text-ink-muted" onClick={() => discard("Descartar este treino? Nada dele será guardado.")}>
                Descartar
              </button>
            </div>
            {error && (
              <p role="alert" className="text-negative">
                {error}
              </p>
            )}
          </section>
        </div>
      </div>
      <p className="mt-2 text-center text-[0.8125rem] text-ink-muted">
        Deslize para o lado para trocar de exercício. Ao terminar as séries, o próximo abre sozinho.
      </p>
    </div>
  );
}
