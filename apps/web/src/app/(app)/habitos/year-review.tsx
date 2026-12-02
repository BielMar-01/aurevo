"use client";

import { addByDay, yearSummary, type Habit } from "@aurevo/core";
import { useState } from "react";
import { HabitImage } from "./habit-image";
import { monthLabel } from "./format";
import { unitOf } from "./tracker-card";

/** O que aconteceu em cada hábito num ano. */
export function YearReview({ habits, today }: { habits: Habit[]; today: string }) {
  const years = [...new Set(habits.flatMap((habit) => habit.days.map((day) => Number(day.slice(0, 4)))))]
    .sort((a, b) => b - a);
  const [picked, setYear] = useState<number>();
  const year = picked && years.includes(picked) ? picked : (years[0] ?? Number(today.slice(0, 4)));
  const rows = habits
    .map((habit) => {
      const together = Boolean(habit.shared && habit.tracker?.mode === "joint");
      // Hábito simples: cada dia vale 1.
      const mine = habit.tracker
        ? (habit.amounts ?? {})
        : Object.fromEntries(habit.days.map((day) => [day, 1]));
      return {
        habit,
        together,
        summary: yearSummary(together ? addByDay(mine, habit.othersByDay) : mine, year),
      };
    })
    .filter((row) => row.summary.days > 0)
    .sort((a, b) => b.summary.days - a.summary.days);

  if (years.length === 0) return null;
  return (
    <details className="card">
      <summary className="flex min-h-11 cursor-pointer items-center font-display text-2xl font-semibold">
        Resumo do ano
      </summary>
      {years.length > 1 && (
        <div role="group" aria-label="Ano do resumo" className="mt-2 flex flex-wrap gap-1">
          {years.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === year}
              onClick={() => setYear(option)}
              className={`min-h-11 rounded-md border px-3 font-semibold ${option === year ? "border-ink bg-aura text-on-aura" : "border-line-strong"}`}
            >
              {option}
            </button>
          ))}
        </div>
      )}
      <ul aria-label={`Resumo de ${year}`} className="ruled mt-2">
        {rows.map(({ habit, summary, together }) => (
          <li key={habit.id} className="flex items-start gap-3 py-3">
            <HabitImage habit={habit} className="size-12" />
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold break-words">{habit.title}</p>
              <p>
                {habit.tracker && `${summary.total} ${unitOf(habit.tracker)}${together ? " em conjunto" : ""} · `}
                {summary.days} {summary.days === 1 ? "dia" : "dias"}
              </p>
              <p className="text-[0.8125rem] text-ink-muted">
                Maior sequência: {summary.longestRun} {summary.longestRun === 1 ? "dia" : "dias"}
                {summary.bestMonth && ` · melhor mês: ${monthLabel(summary.bestMonth).toLowerCase()}`}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[0.8125rem] text-ink-muted">
        Conta o que você marcou. Hábitos simples guardam pouco mais de um ano de histórico.
      </p>
    </details>
  );
}
