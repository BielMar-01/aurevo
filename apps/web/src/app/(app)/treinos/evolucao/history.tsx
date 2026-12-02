"use client";

import { workoutDay, type SavedWorkout } from "@aurevo/core";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow, Facts } from "@/components/detail-row";
import { formatSavedAt } from "../../hoje/format";
import { deleteWorkoutLog } from "../actions";
import { workoutFacts, workoutSummary } from "../log-text";

const monthName = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-15T12:00:00Z`),
  );

function Month({ month, workouts, open }: { month: string; workouts: SavedWorkout[]; open: boolean }) {
  return (
    <details open={open}>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
        <span className="first-letter:uppercase">{monthName(month)}</span>
        <span className="text-[0.8125rem] font-normal text-ink-muted">
          {workouts.length} {workouts.length === 1 ? "treino" : "treinos"}
        </span>
      </summary>
      <ul aria-label={`Treinos de ${monthName(month)}`} className="ruled">
        {workouts.map((workout) => (
          <li key={workout.id} className="py-2">
            <DetailRow
              title={workout.name}
              summary={
                <span className="block min-w-0">
                  <span className="block font-semibold break-words">{workout.name}</span>
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {formatSavedAt(workout.startedAt)} · {workoutSummary(workout)}
                  </span>
                </span>
              }
            >
              <Facts items={workoutFacts(workout)} />
              <ConfirmDeleteButton
                action={() => deleteWorkoutLog(workout.id)}
                label={`Excluir o treino ${workout.name}`}
                question="Excluir este treino do histórico? Não dá para desfazer."
                text="Excluir treino"
              />
            </DetailRow>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Todos os treinos, por mês; o mais recente já vem aberto. */
export function History({ workouts }: { workouts: SavedWorkout[] }) {
  const months = new Map<string, SavedWorkout[]>();
  for (const workout of workouts) {
    const month = workoutDay(workout).slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), workout]);
  }
  return [...months].map(([month, list], index) => (
    <Month key={month} month={month} workouts={list} open={index === 0} />
  ));
}
