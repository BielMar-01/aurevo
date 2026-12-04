"use client";

import {
  entrySummary,
  formatLoad,
  formatSeconds,
  CATALOG,
  exerciseSummary,
  MUSCLES,
  SHEET_LIMITS,
  type Exercise,
  type SheetEntry,
} from "@aurevo/core";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { ActionButton } from "@/components/action-button";
import { DetailRow, Facts } from "@/components/detail-row";
import { MuscleFigure } from "@/components/muscle-figure";
import { ModalButton } from "@/components/modal";
import { changePlan, copyPlan } from "../../actions";
import { EntryForm } from "../../entry-form";
import { ExerciseTags, useExerciseFilter } from "../../exercise-filter";

/** Escolhe o exercício e, em seguida, como fazer. */
function AddExercise({ planId, exercises }: { planId: string; exercises: Exercise[] }) {
  const [chosen, setChosen] = useState<Exercise>();
  const { found, controls } = useExerciseFilter(exercises);

  if (chosen) {
    return (
      <div className="flex flex-col gap-3">
        <div>
          <p className="font-display text-xl font-semibold break-words">{chosen.name}</p>
          <button
            type="button"
            className="min-h-11 font-semibold text-brand"
            onClick={() => setChosen(undefined)}
          >
            Escolher outro exercício
          </button>
        </div>
        <EntryForm key={chosen.id} planId={planId} target={{ type: "add", exercise: chosen }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {controls}
      <ul aria-label="Escolha o exercício" className="ruled">
        {found.map((exercise) => (
          <li key={exercise.id}>
            <button type="button" className="min-h-14 w-full py-2 text-left" onClick={() => setChosen(exercise)}>
              <span className="block font-semibold break-words">{exercise.name}</span>
              <ExerciseTags exercise={exercise} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EntryDetails({ entry }: { entry: SheetEntry }) {
  return (
    <>
      <MuscleFigure muscles={CATALOG.find((e) => e.id === entry.exercise)?.muscles ?? [entry.muscle]} className="mx-auto max-w-xs" />
      {exerciseSummary(entry.exercise) && <p className="text-ink-muted">{exerciseSummary(entry.exercise)}</p>}
      <Facts
        items={[
          ["Séries", entry.sets],
          ["Repetições", entry.reps],
          ["Tempo", entry.seconds !== undefined && formatSeconds(entry.seconds)],
          ["Carga", entry.load_g !== undefined && formatLoad(entry.load_g)],
          ["Descanso", entry.rest_s > 0 ? formatSeconds(entry.rest_s) : "sem descanso"],
          ["Trabalha mais", MUSCLES[entry.muscle]],
        ]}
      />
    </>
  );
}

interface Props {
  planId: string;
  entries: SheetEntry[];
  mine: boolean;
  /** Vazio quando a ficha é de outra pessoa. */
  exercises: Exercise[];
}

export function Sheet({ planId, entries, mine, exercises }: Props) {
  const [copyId] = useState(() => crypto.randomUUID());
  return (
    <>
      {entries.length === 0 ? (
        <p className="card text-ink-muted">Esta ficha ainda não tem exercícios.</p>
      ) : (
        <ol aria-label="Exercícios da ficha" className="card ruled py-1 [&>li:first-child]:border-0">
          {entries.map((entry, index) => (
            <li key={entry.id} className="py-2">
              <DetailRow
                title={entry.name}
                summary={
                  <span className="flex min-w-0 gap-3">
                    <span aria-hidden className="font-display text-lg font-semibold text-ink-muted">
                      {index + 1}
                    </span>
                    <span className="block min-w-0">
                      <span className="block font-semibold break-words">{entry.name}</span>
                      <span className="block text-[0.8125rem] text-ink-muted">{entrySummary(entry)}</span>
                    </span>
                  </span>
                }
              >
                <EntryDetails entry={entry} />
                {mine && (
                  <div className="flex flex-wrap items-center gap-2">
                    <ModalButton label="Editar" ariaLabel={`Editar: ${entry.name}`} title={entry.name} variant="ghost" className="!mt-0">
                      <EntryForm planId={planId} target={{ type: "edit", entry }} />
                    </ModalButton>
                    {index > 0 && (
                      <ActionButton
                        className="button-ghost gap-2"
                        action={() => changePlan(planId, { type: "move", id: entry.id, to: index - 1 })}
                      >
                        <ArrowUp aria-hidden className="size-5" /> Subir
                      </ActionButton>
                    )}
                    {index < entries.length - 1 && (
                      <ActionButton
                        className="button-ghost gap-2"
                        action={() => changePlan(planId, { type: "move", id: entry.id, to: index + 1 })}
                      >
                        <ArrowDown aria-hidden className="size-5" /> Descer
                      </ActionButton>
                    )}
                    <ActionButton
                      className="button-ghost"
                      question={`Tirar "${entry.name}" desta ficha?`}
                      action={() => changePlan(planId, { type: "remove", id: entry.id })}
                    >
                      Tirar da ficha
                    </ActionButton>
                  </div>
                )}
              </DetailRow>
            </li>
          ))}
        </ol>
      )}
      {mine ? (
        entries.length < SHEET_LIMITS.entries && (
          <ModalButton label="Adicionar exercício" variant="primary">
            <AddExercise planId={planId} exercises={exercises} />
          </ModalButton>
        )
      ) : (
        <div className="mt-3">
          <ActionButton action={() => copyPlan(planId, copyId)}>Copiar para as minhas fichas</ActionButton>
        </div>
      )}
    </>
  );
}
