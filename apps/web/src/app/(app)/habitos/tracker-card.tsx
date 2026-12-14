"use client";

import {
  amountIn,
  daysBetween,
  daysCount,
  HABIT_CATEGORIES,
  spaceOf,
  trackerProgress,
  type Habit,
  type SharedSpace,
  type Tracker,
  type TrackerProgress,
} from "@aurevo/core";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { EditButton, EditPanel } from "../hoje/edit-panel";
import { HabitFields, readHabit } from "../hoje/item-fields";
import { DeleteButton, ShareControl, VisibilityLabel, WaitingChip } from "../hoje/item-parts";
import { ImageEditor } from "./art-picker";
import { setDay } from "./check";
import { DayEditor } from "./day-editor";
import { brDay } from "./format";
import { HabitImage } from "./habit-image";
import { MonthCalendar } from "./month-calendar";

export const unitOf = (tracker: Tracker) => tracker.unit || "vezes";

export function progressOf(habit: Habit & { tracker: Tracker }, today: string): TrackerProgress {
  const others = (habit.others ?? []).reduce((total, person) => total + person.total, 0);
  return trackerProgress(
    habit.tracker,
    amountIn(habit.amounts ?? {}, habit.tracker),
    // Só para você, o que outras pessoas fizeram antes não conta.
    habit.shared ? others : 0,
    today,
  );
}

/** O recado do ritmo, sempre em tom positivo (RN-041). */
function paceText(tracker: Tracker, progress: TrackerProgress): string {
  const { status, remaining, ahead, perWeek } = progress;
  if (status === "complete") return "Meta cumprida. Parabéns!";
  if (status === "upcoming") {
    return `Começa em ${brDay(tracker.start)}. O ritmo será de cerca de ${perWeek} por semana.`;
  }
  if (status === "ended") return `O período terminou em ${brDay(tracker.end)}.`;
  const pace =
    ahead > 0
      ? `${ahead} à frente do ritmo`
      : ahead === 0
        ? "No ritmo"
        : `Faltam ${-ahead} para alcançar o ritmo`;
  return `${pace}. Restam ${remaining}: cerca de ${perWeek} por semana até ${brDay(tracker.end)}.`;
}

interface Props {
  habit: Habit & { tracker: Tracker };
  today: string;
  waiting: boolean;
  spaces: SharedSpace[];
}

/** Dias em que a pessoa fez, contra os dias já passados da meta e o total do período. */
export function DaysDone({ habit, today }: { habit: Habit & { tracker: Tracker }; today: string }) {
  const { tracker } = habit;
  if (today < tracker.start) return null;
  const until = today < tracker.end ? today : tracker.end;
  const days = daysCount(habit.days, tracker.start, until, habit);
  const total = daysBetween(tracker.start, tracker.end);
  return (
    <p className="mt-1" data-days-done>
      <span className="font-semibold tabular-nums">
        Você fez em {days.done} {days.done === 1 ? "dia" : "dias"}
      </span>{" "}
      <span className="text-ink-muted">
        de {days.goal} até hoje (o período tem {total} dias)
      </span>
    </p>
  );
}

export function TrackerCard({ habit, today, waiting, spaces }: Props) {
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string>();
  const { tracker } = habit;
  const progress = progressOf(habit, today);
  const unit = unitOf(tracker);
  const amountToday = habit.amounts?.[today] ?? 0;
  const inPeriod = today >= tracker.start && today <= tracker.end;
  const lastDay = today < tracker.end ? today : tracker.end;
  const percent = Math.min(100, Math.floor((progress.done * 100) / tracker.target));
  const together = Boolean(habit.shared && tracker.mode === "joint");
  const others = habit.shared ? (habit.others ?? []) : [];
  const round = "flex size-12 items-center justify-center rounded-full disabled:opacity-35";

  return (
    <article className="card animate-rise" aria-label={habit.title}>
      <div className="flex items-start gap-1">
        <HabitImage habit={habit} className="mr-2 size-18" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-semibold break-words">{habit.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[0.8125rem] text-ink-muted">
            <VisibilityLabel shared={habit.shared} space={habit.space} author={habit.author} />
            {habit.shared && <span>{together ? "Meta em conjunto" : "Cada pessoa tem a sua meta"}</span>}
            {waiting && <WaitingChip />}
          </p>
        </div>
        <EditButton
          label={`Editar hábito: ${habit.title}`}
          open={editing}
          onClick={() => setEditing(!editing)}
        />
        {habit.canDelete !== false && (
          <DeleteButton
            itemId={habit.id}
            label={`Excluir hábito: ${habit.title}`}
            done={`Excluído: ${habit.title}`}
            question={
              habit.shared
                ? `Excluir a meta "${habit.title}"? Ela sai para todos, com o histórico.`
                : `Excluir a meta "${habit.title}"? O histórico vai junto.`
            }
          />
        )}
      </div>

      <p className="mt-3">
        <span className="font-display text-3xl font-semibold tabular-nums">{progress.done}</span>{" "}
        <span className="text-ink-muted">
          de {tracker.target} {unit}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label={`Progresso de ${habit.title}`}
        aria-valuemin={0}
        aria-valuemax={tracker.target}
        aria-valuenow={Math.min(progress.done, tracker.target)}
        className="mt-2 h-3 overflow-hidden rounded-full bg-surface-300"
      >
        <div className="bar-x h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
      </div>
      <DaysDone habit={habit} today={today} />
      <p className="mt-2 font-semibold">{paceText(tracker, progress)}</p>
      <p className="text-[0.8125rem] text-ink-muted">
        De {brDay(tracker.start)} a {brDay(tracker.end)} · {percent}%
      </p>

      {others.length > 0 && (
        <p className="mt-2 text-[0.8125rem] text-ink-muted">
          {together
            ? [`Você: ${progress.mine}`, ...others.map((p) => `${p.name}: ${p.total}`)].join(" · ")
            : others.map((p) => `${p.name}: ${p.total} de ${tracker.target}`).join(" · ")}
        </p>
      )}

      {inPeriod && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-surface-100 p-2">
          <button
            type="button"
            aria-label={`Tirar 1 de hoje: ${habit.title}`}
            disabled={amountToday === 0}
            onClick={() => void setDay(habit.id, today, amountToday - 1)}
            className={`${round} border border-line-strong`}
          >
            <Minus aria-hidden className="size-5" />
          </button>
          <p aria-live="polite" className="font-semibold">
            Hoje: {amountToday}
          </p>
          <button
            type="button"
            aria-label={`Somar 1 hoje: ${habit.title}`}
            onClick={() => void setDay(habit.id, today, Math.min(amountToday + 1, 100000))}
            className={`${round} bg-brand text-on-brand`}
          >
            <Plus aria-hidden className="size-5" />
          </button>
        </div>
      )}

      {inPeriod && (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`Anotar hoje: ${habit.title}`}
          className="mt-1 min-h-11 font-semibold text-brand"
          onClick={() => setPicked(today)}
        >
          {habit.notes?.[today] ? `Anotação de hoje: ${habit.notes[today]}` : "Anotar o que fiz hoje"}
        </button>
      )}
      {inPeriod && picked === today && (
        <DayEditor habit={habit} day={today} onDone={() => setPicked(undefined)} />
      )}

      <a
        href={`#meta-${habit.id}`}
        aria-label={`Ver o ano: ${habit.title}`}
        className="button-ghost mt-2 w-full"
      >
        Ver o ano e as etapas
      </a>

      {today >= tracker.start && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
            Calendário e outros dias
          </summary>
          <MonthCalendar
            amounts={habit.amounts ?? {}}
            min={tracker.start}
            max={lastDay}
            showAmounts
            selected={picked}
            onPick={setPicked}
          />
          {picked && picked !== today && (
            <DayEditor key={picked} habit={habit} day={picked} onDone={() => setPicked(undefined)} />
          )}
        </details>
      )}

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
                  <span className="text-[0.8125rem] text-ink-muted">Quem vê</span>
                  <ShareControl itemId={habit.id} title={habit.title} current={spaceOf(habit)} spaces={spaces} />
                </div>
              )}
            </>
          }
        >
          <HabitFields key={spaceOf(habit) ?? "mine"} habit={habit} shared={Boolean(habit.shared)} />
        </EditPanel>
      )}
    </article>
  );
}
