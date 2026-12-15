"use client";

import { checksInWeek, isHabitDay, type Habit, type SharedSpace, type Tracker } from "@aurevo/core";
import { Circle, CircleCheck, Plus } from "lucide-react";
import { PeriodSections } from "@/components/period-sections";
import { Heading } from "@/components/ui/heading";
import { Progress } from "@/components/ui/progress";
import { setDay } from "../habitos/check";
import { HabitImage } from "../habitos/habit-image";
import { progressOf, unitOf } from "../habitos/tracker-card";
import { WaitingChip } from "./item-parts";
import { NewItemButton } from "./new-item-button";

/** O que ainda faz sentido hoje, mais o que já foi marcado hoje. */
export function habitsForToday(habits: Habit[], today: string): Habit[] {
  return habits.filter((habit) => {
    if (habit.days.includes(today)) return true;
    const { tracker } = habit;
    if (tracker) {
      const { status } = progressOf({ ...habit, tracker }, today);
      return status === "active";
    }
    if (habit.timesPerWeek) return checksInWeek(habit.days, today) < habit.timesPerWeek;
    return isHabitDay(today, habit);
  });
}

function TrackerRow({ habit, today }: { habit: Habit & { tracker: Tracker }; today: string }) {
  const progress = progressOf(habit, today);
  const amount = habit.amounts?.[today] ?? 0;
  return (
    <>
      <HabitImage habit={habit} className="size-12" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">{habit.title}</p>
        <p className="text-[0.8125rem] text-ink-muted">
          {progress.done} de {habit.tracker.target} {unitOf(habit.tracker)}
          {amount > 0 && ` · hoje: ${amount}`}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Somar 1 hoje: ${habit.title}`}
        onClick={() => void setDay(habit.id, today, Math.min(amount + 1, 100000))}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand"
      >
        <Plus aria-hidden className="size-5" />
      </button>
    </>
  );
}

interface Props {
  habits: Habit[];
  today: string;
  waiting: Set<string>;
  spaces: SharedSpace[];
  initial: SharedSpace | null;
}

export function TodayHabits({ habits, today, waiting, spaces, initial }: Props) {
  const due = habitsForToday(habits, today);
  return (
    <section className="card">
      <Heading level={2}>Hábitos de hoje</Heading>
      {due.length > 0 && (
        <Progress
          className="mt-2"
          value={due.filter((habit) => habit.days.includes(today)).length}
          max={due.length}
          label="Hábitos de hoje marcados"
        />
      )}
      {due.length === 0 ? (
        <p className="mt-2 text-ink-muted">
          {habits.length === 0 ? "Nenhum hábito ainda." : "Nada para marcar hoje."}
        </p>
      ) : (
        <PeriodSections
          items={due}
          render={(list) => (
        <ul className="mt-2 divide-y divide-line">
          {list.map((habit) => {
            const checked = habit.days.includes(today);
            const Icon = checked ? CircleCheck : Circle;
            const { tracker } = habit;
            return (
              <li key={habit.id} className="py-2">
                <div className="flex items-center gap-2">
                  {tracker ? (
                    <TrackerRow habit={{ ...habit, tracker }} today={today} />
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={`${checked ? "Desmarcar" : "Marcar"} hoje: ${habit.title}`}
                        onClick={() => void setDay(habit.id, today, checked ? 0 : "mark")}
                        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${checked ? "text-positive" : "text-line-strong"}`}
                      >
                        <Icon aria-hidden className="size-6" />
                      </button>
                      <HabitImage habit={habit} className="size-12" />
                      <p className="min-w-0 flex-1 font-semibold break-words">{habit.title}</p>
                    </>
                  )}
                </div>
                {waiting.has(habit.id) && (
                  <p className="text-[0.8125rem]">
                    <WaitingChip />
                  </p>
                )}
              </li>
            );
          })}
        </ul>
          )}
        />
      )}
      <NewItemButton kind="habit" spaces={spaces} initial={initial} />
      {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
      <a href="/habitos" className="mt-2 flex min-h-11 items-center font-semibold text-brand">
        Ver hábitos e metas
      </a>
    </section>
  );
}
