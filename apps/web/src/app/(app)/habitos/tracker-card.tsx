"use client";

import {
  amountIn,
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
import { setDay } from "./check";
import { MonthCalendar } from "./month-calendar";

const brDay = (day: string) => day.split("-").reverse().join("/");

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

/** Corrige a quantidade de um dia qualquer do período. */
function DayEditor({ habit, day, onDone }: { habit: Habit; day: string; onDone: () => void }) {
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = String(new FormData(event.currentTarget).get("amount") ?? "");
    const amount = Number(typed);
    if (!typed || !Number.isInteger(amount) || amount < 0 || amount > 100000) {
      return setError("Escreva um número inteiro. Zero tira a marcação.");
    }
    if (!(await setDay(habit.id, day, amount))) return setError("Não consegui salvar.");
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 flex flex-wrap items-end gap-2">
      <label className="flex min-w-0 flex-1 basis-40 flex-col gap-1 font-semibold">
        Quanto em {brDay(day)}
        <input
          className="field font-normal"
          type="number"
          name="amount"
          min={0}
          max={100000}
          inputMode="numeric"
          defaultValue={habit.amounts?.[day] ?? 1}
          autoFocus
        />
      </label>
      <button className="button-primary">Salvar dia</button>
      {error && (
        <p role="alert" className="w-full text-negative">
          {error}
        </p>
      )}
    </form>
  );
}

interface Props {
  habit: Habit & { tracker: Tracker };
  today: string;
  waiting: boolean;
  spaces: SharedSpace[];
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
    <article className="card" aria-label={habit.title}>
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-semibold break-words">{habit.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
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
        <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 font-semibold">{paceText(tracker, progress)}</p>
      <p className="text-[13px] text-ink-muted">
        De {brDay(tracker.start)} a {brDay(tracker.end)} · {percent}%
      </p>

      {others.length > 0 && (
        <p className="mt-2 text-[13px] text-ink-muted">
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
          {picked && (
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
            spaces.length > 0 &&
            !habit.author && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                <span className="text-[13px] text-ink-muted">Quem vê</span>
                <ShareControl itemId={habit.id} title={habit.title} current={spaceOf(habit)} spaces={spaces} />
              </div>
            )
          }
        >
          <HabitFields key={spaceOf(habit) ?? "mine"} habit={habit} shared={Boolean(habit.shared)} />
        </EditPanel>
      )}
    </article>
  );
}
