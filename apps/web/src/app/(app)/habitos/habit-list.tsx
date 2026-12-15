"use client";

import {
  checksInWeek,
  daysCount,
  habitStreak,
  isHabitDay,
  isPaused,
  HABIT_CATEGORIES,
  spaceOf,
  WEEKDAYS,
  type Habit,
  type SharedSpace,
} from "@aurevo/core";
import { Circle, CircleCheck, Undo2 } from "lucide-react";
import { useState } from "react";
import { WorkBadge } from "@/components/area-chips";
import { Heading } from "@/components/ui/heading";
import { ShareButton } from "@/components/share-button";
import { useSwipe } from "@/lib/swipe";
import { PeriodSections } from "@/components/period-sections";
import { EditButton, EditPanel } from "../hoje/edit-panel";
import { HabitFields, readHabit } from "../hoje/item-fields";
import { DeleteButton, ShareControl, VisibilityLabel, WaitingChip } from "../hoje/item-parts";
import { ImageEditor } from "./art-picker";
import { setDay } from "./check";
import { HabitImage } from "./habit-image";
import { MonthCalendar } from "./month-calendar";

/** O servidor manda pouco mais que um ano de histórico. */
const HISTORY_DAYS = 365;
const daysBefore = (day: string, amount: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) - amount * 86_400_000).toISOString().slice(0, 10);

interface RowProps {
  habit: Habit;
  today: string;
  waiting: boolean;
  spaces: SharedSpace[];
}

function status(habit: Habit, today: string): string {
  const checked = habit.days.includes(today);
  const streak = habitStreak(habit.days, today, habit);
  const plural = (one: string, many: string) => `${streak} ${streak === 1 ? one : many}`;
  const parts: string[] = [];

  if (isPaused(today, habit.pause)) {
    parts.push(`Em pausa até ${habit.pause!.to.slice(8)}/${habit.pause!.to.slice(5, 7)}`);
    if (streak > 0) parts.push(habit.timesPerWeek ? plural("semana seguida", "semanas seguidas") : plural("dia seguido", "dias seguidos"));
  } else if (habit.timesPerWeek) {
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
  // A contagem do mês: quantos dias de fato foram feitos contra o que a meta pedia.
  const month = daysCount(habit.days, `${today.slice(0, 7)}-01`, today, habit);
  if (month.goal > 0) parts.push(`no mês: ${month.done} de ${month.goal} dias`);
  return parts.join(" · ");
}

const streakOf = (habit: Habit, today: string) => habitStreak(habit.days, today, habit);

function HabitRow({ habit, today, waiting, spaces }: RowProps) {
  const [editing, setEditing] = useState(false);
  const checked = habit.days.includes(today);
  const StateIcon = checked ? CircleCheck : Circle;
  // Atalho de toque: deslizar para a direita marca hoje; para a esquerda, desmarca. O botão segue valendo.
  const swipe = useSwipe((direction) => {
    if (direction === "right" && !checked) void setDay(habit.id, today, "mark");
    if (direction === "left" && checked) void setDay(habit.id, today, 0);
  }, { right: !checked, left: checked });

  return (
    <li className="py-2">
      <div className="relative overflow-hidden rounded-xl">
        {/* Por trás da linha: aparece a cor e o ícone da ação enquanto o dedo desliza. */}
        {swipe.direction && (
          <div
            aria-hidden
            className={`absolute inset-0 flex items-center px-4 ${swipe.direction === "right" ? "justify-start bg-positive/25 text-positive" : "justify-end bg-surface-300 text-ink-muted"}`}
            style={{ opacity: 0.35 + swipe.progress * 0.65 }}
          >
            <span
              className="flex items-center gap-2 font-semibold"
              style={{ transform: `scale(${0.6 + swipe.progress * 0.4 + (swipe.progress === 1 ? 0.15 : 0)})`, transition: "transform 120ms" }}
            >
              {swipe.direction === "right" ? <CircleCheck className="size-7" /> : <Undo2 className="size-6" />}
              {swipe.progress === 1 ? (swipe.direction === "right" ? "Solte para marcar" : "Solte para desmarcar") : null}
            </span>
          </div>
        )}
      <div className={`relative flex items-center gap-1 bg-surface-100 ${swipe.progress === 1 ? "shadow-md" : ""}`} {...swipe.props}>
        <button
          type="button"
          aria-label={`${checked ? "Desmarcar" : "Marcar"} hoje: ${habit.title}`}
          // O dia é o do toque, mesmo que o envio aconteça depois.
          onClick={() => void setDay(habit.id, today, checked ? 0 : "mark")}
          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${checked ? "text-positive" : "text-line-strong"}`}
        >
          <StateIcon key={String(checked)} aria-hidden className={`size-6 ${checked ? "animate-pop" : ""}`} />
        </button>
        <HabitImage habit={habit} className="mr-1 size-11" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{habit.title}</p>
          <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-ink-muted">
            <span>{status(habit, today)}</span>
            {habit.area === "work" && <WorkBadge />}
            {habit.shared && (
              <VisibilityLabel shared space={habit.space} author={habit.author} />
            )}
            {waiting && <WaitingChip />}
          </p>
          {habit.doneToday && habit.doneToday.length > 0 && (
            <p className="text-[0.8125rem] text-ink-muted">Hoje também: {habit.doneToday.join(", ")}</p>
          )}
        </div>
        <EditButton label={`Editar hábito: ${habit.title}`} open={editing} onClick={() => setEditing(!editing)} />
        {habit.canDelete !== false && (
          <DeleteButton
            itemId={habit.id}
            label={`Excluir hábito: ${habit.title}`}
            done={`Excluído: ${habit.title}`}
            question={
              habit.shared
                ? `Excluir o hábito "${habit.title}"? Ele sai para todos, com as sequências.`
                : `Excluir o hábito "${habit.title}"? A sequência dele vai junto.`
            }
          />
        )}
      </div>
      </div>
      {streakOf(habit, today) >= 3 && (
        <div className="ml-12">
          <ShareButton
            label="Compartilhar a sequência"
            card={{ kind: "streak", title: habit.title, count: streakOf(habit, today), unit: habit.timesPerWeek ? "semanas" : "dias" }}
          />
        </div>
      )}
      <details className="ml-12">
        <summary
          aria-label={`Histórico de ${habit.title}`}
          className="flex min-h-11 cursor-pointer items-center text-[0.8125rem] font-semibold text-brand"
        >
          Histórico
        </summary>
        <MonthCalendar
          amounts={Object.fromEntries(habit.days.map((day) => [day, 1]))}
          min={daysBefore(today, HISTORY_DAYS)}
          max={today}
          onPick={(day) => void setDay(habit.id, day, habit.days.includes(day) ? 0 : "mark")}
        />
      </details>
      {editing && (
        <EditPanel
          itemId={habit.id}
          kind="habit"
          title={habit.title}
          read={readHabit}
          onClose={() => setEditing(false)}
          extra={
            <>
              <ImageEditor item={habit} noun="hábito" categories={HABIT_CATEGORIES} />
              {spaces.length > 0 && !habit.author && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                  <span className="text-[0.8125rem] text-ink-muted">Quem vê. Cada pessoa marca o próprio dia.</span>
                  <ShareControl itemId={habit.id} title={habit.title} current={spaceOf(habit)} spaces={spaces} />
                </div>
              )}
            </>
          }
        >
          <HabitFields habit={habit} shared={Boolean(habit.shared)} />
        </EditPanel>
      )}
    </li>
  );
}

interface Props {
  habits: Habit[];
  today: string;
  waiting: Set<string>;
  spaces: SharedSpace[];
}

export function HabitList({ habits, today, waiting, spaces }: Props) {
  return (
    <section className="card">
      <Heading level={2}>Rotina</Heading>
      <PeriodSections
        items={habits}
        render={(list) => (
          <ul className="mt-2 divide-y divide-line">
            {list.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                today={today}
                waiting={waiting.has(habit.id)}
                spaces={spaces}
              />
            ))}
          </ul>
        )}
      />
    </section>
  );
}
