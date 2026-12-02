"use client";

import {
  findExercises,
  hasAnimation,
  MODALITIES,
  MUSCLES,
  type Exercise,
  type Modality,
  type Muscle,
} from "@aurevo/core";
import { useState } from "react";
import { Field, SelectField } from "@/components/fields";

const choices = (labels: Record<string, string>, all: string) => [
  { value: "", label: all },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];

/** "Peito, Tríceps · Academia". */
export const exerciseTags = (exercise: Exercise) =>
  `${exercise.muscles.map((m) => MUSCLES[m]).join(", ")} · ${exercise.modalities.map((m) => MODALITIES[m]).join(", ")}`;

export function ExerciseTags({ exercise }: { exercise: Exercise }) {
  return (
    <span className="block text-[0.8125rem] text-ink-muted">
      {exerciseTags(exercise)}
      {hasAnimation(exercise.id) && " · com animação"}
      {exercise.custom && " · criado por você"}
    </span>
  );
}

/** Busca e filtros por músculo e por modalidade. */
export function useExerciseFilter(exercises: Exercise[], initialText = "") {
  const [text, setText] = useState(initialText);
  const [muscle, setMuscle] = useState<Muscle | "">("");
  const [modality, setModality] = useState<Modality | "">("");
  const found = findExercises(exercises, { text, muscle, modality });

  const controls = (
    // Filtrar não é preencher: fechar não precisa de pergunta.
    <div data-no-draft className="flex flex-col gap-3">
      <Field
        label="Buscar exercício"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoComplete="off"
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Músculo"
          value={muscle}
          onChange={(e) => setMuscle(e.target.value as Muscle | "")}
          options={choices(MUSCLES, "Todos")}
        />
        <SelectField
          label="Modalidade"
          value={modality}
          onChange={(e) => setModality(e.target.value as Modality | "")}
          options={choices(MODALITIES, "Todas")}
        />
      </div>
      <p role="status" className="text-[0.8125rem] text-ink-muted">
        {found.length === 0
          ? "Nenhum exercício com esses filtros."
          : `${found.length} ${found.length === 1 ? "exercício" : "exercícios"}`}
      </p>
    </div>
  );
  return { found, controls };
}
