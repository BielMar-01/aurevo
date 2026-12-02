"use client";

import { repeatPeriod, spaceOf, type Habit, type Tracker } from "@aurevo/core";
import { useState } from "react";
import { enqueue } from "@/lib/offline/store";
import { DeleteButton } from "../hoje/item-parts";
import { artOf, HabitImage } from "./habit-image";
import { brDay } from "./format";
import { progressOf, unitOf } from "./tracker-card";

type Goal = Habit & { tracker: Tracker };

/** Encerradas pela data, ou cumpridas em dia anterior: no dia da conquista, ficam na frente. */
export const isClosed = (goal: Goal, today: string) =>
  today > goal.tracker.end ||
  (progressOf(goal, today).status === "complete" && !goal.days.includes(today));

function ClosedRow({ goal, all, today }: { goal: Goal; all: Goal[]; today: string }) {
  const [failed, setFailed] = useState(false);
  const progress = progressOf(goal, today);
  const next = repeatPeriod(goal.tracker, today);
  const repeated = all.some(
    (other) => other.title === goal.title && other.tracker.start >= next.start,
  );

  async function repeat() {
    const space = spaceOf(goal);
    const art = artOf(goal);
    const saved = await enqueue({
      id: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      type: "create",
      kind: "habit",
      title: goal.title,
      dueAt: null,
      createdAt: new Date().toISOString(),
      tracker: { ...next, unit: next.unit || undefined },
      ...(art ? { art } : {}),
      ...(space ? { shared: true, to: space } : {}),
    });
    setFailed(!saved);
  }

  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <HabitImage habit={goal} className="size-14" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold break-words">{goal.title}</p>
          <p className="text-[0.8125rem]">
            {progress.status === "complete" ? (
              <span className="bg-aura px-1 font-semibold text-on-aura">Cumprida</span>
            ) : (
              <span className="font-semibold">Encerrada</span>
            )}{" "}
            {progress.done} de {goal.tracker.target} {unitOf(goal.tracker)}
          </p>
          <p className="text-[0.8125rem] text-ink-muted">
            De {brDay(goal.tracker.start)} a {brDay(goal.tracker.end)}
          </p>
        </div>
        {goal.canDelete !== false && (
          <DeleteButton
            itemId={goal.id}
            label={`Excluir hábito: ${goal.title}`}
            done={`Excluído: ${goal.title}`}
            question={
              goal.shared
                ? `Excluir a meta "${goal.title}"? Ela sai para todos, com o histórico.`
                : `Excluir a meta "${goal.title}"? O histórico vai junto.`
            }
          />
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <a href={`#meta-${goal.id}`} className="button-ghost" aria-label={`Ver o ano: ${goal.title}`}>
          Ver o ano
        </a>
        {!repeated && (
          <button
            type="button"
            className="button-ghost"
            aria-label={`Repetir: ${goal.title}`}
            onClick={() => void repeat()}
          >
            Repetir em {next.start.slice(0, 4)}
          </button>
        )}
      </div>
      {failed && (
        <p role="alert" className="text-negative">
          Não consegui salvar. Tente de novo.
        </p>
      )}
    </li>
  );
}

export function ClosedGoals({ goals, all, today }: { goals: Goal[]; all: Goal[]; today: string }) {
  return (
    <details className="card">
      <summary className="flex min-h-11 cursor-pointer items-center font-display text-2xl font-semibold">
        Concluídas e encerradas ({goals.length})
      </summary>
      <ul className="ruled mt-2">
        {goals.map((goal) => (
          <ClosedRow key={goal.id} goal={goal} all={all} today={today} />
        ))}
      </ul>
    </details>
  );
}
