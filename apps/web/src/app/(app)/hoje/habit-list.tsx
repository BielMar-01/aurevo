"use client";

import { checksInWeek, habitStreak, isHabitDay, WEEKDAYS, type Habit } from "@aurevo/core";
import { Circle, CircleCheck } from "lucide-react";
import { useState } from "react";
import { enqueue } from "@/lib/offline/store";
import { EditButton, EditPanel } from "./edit-panel";
import { HabitFields, readHabit } from "./item-fields";
import { DeleteButton, WaitingChip } from "./item-parts";
import { NewItemForm } from "./new-item-form";

interface RowProps {
  habit: Habit;
  today: string;
  waiting: boolean;
}

function status(habit: Habit, today: string): string {
  const checked = habit.days.includes(today);
  const streak = habitStreak(habit.days, today, habit);
  const plural = (one: string, many: string) => `${streak} ${streak === 1 ? one : many}`;
  const parts: string[] = [];

  if (habit.timesPerWeek) {
    parts.push(`${checksInWeek(habit.days, today)} de ${habit.timesPerWeek} nesta semana`);
    if (streak > 0) parts.push(plural("semana seguida", "semanas seguidas"));
  } else {
    parts.push(checked ? "Feito hoje" : isHabitDay(today, habit) ? "Pendente" : "Hoje não é dia");
    if (habit.weekdays) {
      const days = [...habit.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
      parts.push(days.map((d) => WEEKDAYS[d]).join(", "));
    }
    if (streak > 0) {
      parts.push(
        habit.weekdays ? plural("vez seguida", "vezes seguidas") : plural("dia seguido", "dias seguidos"),
      );
    }
  }
  return parts.join(" · ");
}

function HabitRow({ habit, today, waiting }: RowProps) {
  const [editing, setEditing] = useState(false);
  const checked = habit.days.includes(today);
  const StateIcon = checked ? CircleCheck : Circle;

  return (
    <li className="py-2">
      <div className="flex items-center gap-1">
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
          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${checked ? "text-positive" : "text-line-strong"}`}
        >
          <StateIcon aria-hidden className="size-6" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{habit.title}</p>
          <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
            <span>{status(habit, today)}</span>
            {waiting && <WaitingChip />}
          </p>
        </div>
        <EditButton label={`Editar hábito: ${habit.title}`} open={editing} onClick={() => setEditing(!editing)} />
        <DeleteButton
          itemId={habit.id}
          label={`Excluir hábito: ${habit.title}`}
          question={`Excluir o hábito "${habit.title}"? A sequência dele vai junto.`}
        />
      </div>
      {editing && (
        <EditPanel
          itemId={habit.id}
          kind="habit"
          title={habit.title}
          read={readHabit}
          onClose={() => setEditing(false)}
        >
          <HabitFields habit={habit} />
        </EditPanel>
      )}
    </li>
  );
}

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
          {habits.map((habit) => (
            <HabitRow key={habit.id} habit={habit} today={today} waiting={waiting.has(habit.id)} />
          ))}
        </ul>
      )}
      <div className="mt-4">
        <NewItemForm kind="habit" label="Novo hábito" />
      </div>
    </section>
  );
}
