"use client";

import { habitStreak, type Habit } from "@aurevo/core";
import { Circle, CircleCheck } from "lucide-react";
import { enqueue } from "@/lib/offline/store";
import { DeleteButton, WaitingChip } from "./item-parts";
import { NewItemForm } from "./new-item-form";

interface Props {
  habits: Habit[];
  today: string;
  waiting: Set<string>;
}

export function HabitList({ habits, today, waiting }: Props) {
  return (
    <section className="card">
      <h2 className="font-display text-2xl font-bold">Hábitos de hoje</h2>
      {habits.length === 0 ? (
        <p className="mt-3 text-ink-muted">Nenhum hábito ainda. Comece com um bem pequeno.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {habits.map((habit) => {
            const checked = habit.days.includes(today);
            const streak = habitStreak(habit.days, today);
            const StateIcon = checked ? CircleCheck : Circle;
            return (
              <li key={habit.id} className="flex items-center gap-1 py-2">
                <button
                  type="button"
                  aria-label={`${checked ? "Desmarcar" : "Marcar"} hoje: ${habit.title}`}
                  onClick={() =>
                    void enqueue({
                      id: crypto.randomUUID(),
                      itemId: habit.id,
                      type: "setCheck",
                      // O dia é o do toque, mesmo que o envio aconteça depois.
                      day: today,
                      checked: !checked,
                    })
                  }
                  className={`flex size-11 items-center justify-center rounded-full ${checked ? "text-positive" : "text-line-strong"}`}
                >
                  <StateIcon aria-hidden className="size-6" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{habit.title}</p>
                  <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
                    <span>
                      {checked ? "Feito hoje" : "Pendente"}
                      {streak > 0 && ` · ${streak} ${streak === 1 ? "dia seguido" : "dias seguidos"}`}
                    </span>
                    {waiting.has(habit.id) && <WaitingChip />}
                  </p>
                </div>
                <DeleteButton itemId={habit.id} label={`Excluir hábito: ${habit.title}`} />
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4">
        <NewItemForm kind="habit" label="Novo hábito" />
      </div>
    </section>
  );
}
