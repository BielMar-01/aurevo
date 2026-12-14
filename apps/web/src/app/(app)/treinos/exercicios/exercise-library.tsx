"use client";

import { MAX_EXERCISE_DESCRIPTION, MODALITIES, MUSCLES, SHEET_LIMITS, type Exercise } from "@aurevo/core";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow, Facts } from "@/components/detail-row";
import { MuscleFigure } from "@/components/muscle-figure";
import { Field, SelectField } from "@/components/fields";
import { GrowingText } from "@/components/growing-text";
import { ModalButton } from "@/components/modal";
import { createExercise, deleteExercise, updateExercise } from "../actions";
import { EntryForm } from "../entry-form";
import { ExerciseHowTo } from "../exercise-guide";
import { ExerciseTags, useExerciseFilter } from "../exercise-filter";

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

function DescriptionField({ value }: { value?: string }) {
  return (
    <label className="flex flex-col gap-1 font-semibold">
      Como fazer (opcional)
      <GrowingText
        name="description"
        minRows={3}
        maxLength={MAX_EXERCISE_DESCRIPTION}
        defaultValue={value ?? ""}
        placeholder="Posição inicial, o movimento e o cuidado principal"
      />
    </label>
  );
}

function NewExerciseForm() {
  const [firstId] = useState(() => crypto.randomUUID());
  return (
    <ActionForm
      action={createExercise}
      initialOperationId={firstId}
      submitLabel="Criar exercício"
      successMessage="Exercício criado."
    >
      <Field label="Nome do exercício" name="name" maxLength={SHEET_LIMITS.name} autoComplete="off" required />
      <SelectField label="Músculo principal" name="muscle" options={options(MUSCLES)} />
      <SelectField label="Modalidade" name="modality" options={options(MODALITIES)} />
      <DescriptionField />
      <p className="text-[0.8125rem] text-ink-muted">
        Só você vê os exercícios que criar. O desenho do corpo mostra o músculo principal que você escolher.
      </p>
    </ActionForm>
  );
}

function EditExerciseForm({ exercise }: { exercise: Exercise }) {
  return (
    <ActionForm action={updateExercise} submitLabel="Salvar" successMessage="Exercício atualizado.">
      <input type="hidden" name="exerciseId" value={exercise.id} />
      <Field label="Nome do exercício" name="name" maxLength={SHEET_LIMITS.name} autoComplete="off" defaultValue={exercise.name} required />
      <SelectField label="Músculo principal" name="muscle" options={options(MUSCLES)} defaultValue={exercise.muscles[0]} />
      <SelectField label="Modalidade" name="modality" options={options(MODALITIES)} defaultValue={exercise.modalities[0]} />
      <DescriptionField value={exercise.description} />
      <p className="text-[0.8125rem] text-ink-muted">
        As fichas em que ele já está guardam o nome de quando foi adicionado; para mudar lá, adicione de novo.
      </p>
    </ActionForm>
  );
}

function ExerciseDetails({ exercise, plans }: { exercise: Exercise; plans: { id: string; name: string }[] }) {
  return (
    <>
      <MuscleFigure muscles={exercise.muscles} className="mx-auto max-w-xs" />
      <ExerciseHowTo id={exercise.id} description={exercise.description} />
      <Facts
        items={[
          ["Trabalha mais", MUSCLES[exercise.muscles[0]!]],
          ["Também", exercise.muscles.slice(1).map((m) => MUSCLES[m]).join(", ")],
          ["Modalidade", exercise.modalities.map((m) => MODALITIES[m]).join(", ")],
        ]}
      />
      {plans.length > 0 ? (
        <ModalButton label="Adicionar a uma ficha" title={exercise.name} variant="primary">
          <EntryForm planId={plans[0]!.id} plans={plans} target={{ type: "add", exercise }} />
        </ModalButton>
      ) : (
        <p className="text-ink-muted">Crie uma ficha para guardar este exercício nela.</p>
      )}
      {exercise.custom && (
        <ModalButton label="Editar exercício" title={`Editar: ${exercise.name}`} variant="ghost">
          <EditExerciseForm exercise={exercise} />
        </ModalButton>
      )}
      {exercise.custom && (
        <ConfirmDeleteButton
          action={() => deleteExercise(exercise.id)}
          label={`Excluir o exercício ${exercise.name}`}
          question={`Excluir "${exercise.name}"? Ele continua nas fichas em que já está.`}
          text="Excluir exercício"
        />
      )}
    </>
  );
}

export function ExerciseLibrary({
  exercises,
  plans,
  initialText,
}: {
  exercises: Exercise[];
  plans: { id: string; name: string }[];
  /** Vem da busca geral. */
  initialText?: string;
}) {
  const { found, controls } = useExerciseFilter(exercises, initialText);
  return (
    <>
      <div className="card">{controls}</div>
      {found.length > 0 && (
        <ul aria-label="Exercícios" className="card ruled mt-4 py-1 [&>li:first-child]:border-0">
          {found.map((exercise) => (
            <li key={exercise.id} className="py-2">
              <DetailRow
                title={exercise.name}
                summary={
                  <span className="block min-w-0">
                    <span className="block font-semibold break-words">{exercise.name}</span>
                    <ExerciseTags exercise={exercise} />
                  </span>
                }
              >
                <ExerciseDetails exercise={exercise} plans={plans} />
              </DetailRow>
            </li>
          ))}
        </ul>
      )}
      <ModalButton label="Criar exercício" title="Novo exercício" variant="primary">
        <NewExerciseForm />
      </ModalButton>
    </>
  );
}
