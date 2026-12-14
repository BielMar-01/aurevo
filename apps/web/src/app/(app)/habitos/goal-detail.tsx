"use client";

import {
  addByDay,
  cumulative,
  daysBetween,
  forecast,
  monthlyStages,
  weekdayOf,
  yearSummary,
  type Habit,
  type Tracker,
} from "@aurevo/core";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { DayEditor } from "./day-editor";
import { brDay, monthLabel, monthShort } from "./format";
import { HabitImage } from "./habit-image";
import { DaysDone, progressOf, unitOf } from "./tracker-card";

type Goal = Habit & { tracker: Tracker };

/** Doze meses pequenos: o ano inteiro cabe na tela do celular. */
function YearGrid({ byDay, tracker, year }: { byDay: Record<string, number>; tracker: Tracker; year: number }) {
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4">
      {Array.from({ length: 12 }, (_, index) => {
        const month = `${year}-${String(index + 1).padStart(2, "0")}`;
        // Só os meses que fazem parte da meta.
        if (month < tracker.start.slice(0, 7) || month > tracker.end.slice(0, 7)) return null;
        const length = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
        const blanks = (weekdayOf(`${month}-01`) + 6) % 7;
        const days = Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
        const marked = days.filter((day) => byDay[day]).length;
        return (
          <div key={month} role="img" aria-label={`${monthLabel(month)}: ${marked} ${marked === 1 ? "dia marcado" : "dias marcados"}`}>
            <p className="text-[0.75rem] font-semibold">{monthShort(month)}</p>
            <div className="mt-1 grid grid-cols-7 gap-[2px]">
              {Array.from({ length: blanks }, (_, i) => (
                <span key={`blank-${i}`} />
              ))}
              {days.map((day) => (
                <span
                  key={day}
                  title={byDay[day] ? `${brDay(day)}: ${byDay[day]}` : brDay(day)}
                  data-marked={byDay[day] ? "" : undefined}
                  className={`aspect-square rounded-[1px] ${
                    day < tracker.start || day > tracker.end
                      ? "bg-transparent"
                      : byDay[day]
                        ? "bg-brand"
                        : "border border-line bg-surface-100"
                  }`}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const WIDTH = 320;
const HEIGHT = 140;

/** O feito acumulado contra a linha pontilhada do ritmo. */
function PaceChart({ goal, byDay, today, done }: { goal: Goal; byDay: Record<string, number>; today: string; done: number }) {
  const { tracker } = goal;
  const total = daysBetween(tracker.start, tracker.end);
  const top = Math.max(tracker.target, done);
  const x = (day: string) => (daysBetween(tracker.start, day) / total) * WIDTH;
  const y = (amount: number) => HEIGHT - 4 - (amount / top) * (HEIGHT - 8);
  const points = cumulative(tracker, byDay, today);
  const path = [`0,${y(0)}`, ...points.map((p) => `${x(p.day).toFixed(1)},${y(p.total).toFixed(1)}`)];
  const last = points.at(-1);

  return (
    <figure>
      <svg
        role="img"
        aria-label={`Gráfico: feito até agora ${done} de ${tracker.target}, comparado com o ritmo esperado`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full overflow-visible"
      >
        <line x1="0" y1={HEIGHT - 4} x2={WIDTH} y2={HEIGHT - 4} stroke="var(--line)" />
        <line x1="0" y1={y(0)} x2={WIDTH} y2={y(tracker.target)} stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="5 5" />
        {last && (
          <>
            <polyline points={path.join(" ")} fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinejoin="round" />
            <circle cx={x(last.day)} cy={y(last.total)} r="5" fill="var(--aura)" stroke="var(--ink)" strokeWidth="1.5" />
          </>
        )}
      </svg>
      <figcaption className="flex justify-between gap-2 text-[0.75rem] text-ink-muted">
        <span>{brDay(tracker.start)}</span>
        <span>pontilhado: ritmo esperado</span>
        <span>{brDay(tracker.end)}</span>
      </figcaption>
    </figure>
  );
}

function forecastText(goal: Goal, done: number, today: string): string | null {
  const result = forecast(goal.tracker, done, today);
  if (!result) return null;
  const together = Boolean(goal.shared && goal.tracker.mode === "joint");
  if (result.kind === "reaches") {
    return `Nesse passo, ${together ? "vocês chegam" : "você chega"} a ${result.amount} de ${goal.tracker.target} até ${brDay(goal.tracker.end)}.`;
  }
  return `Nesse passo, ${together ? "vocês terminam" : "você termina"} em ${monthLabel(result.day.slice(0, 7)).toLowerCase()}.`;
}

/** A visão do ano de uma meta: previsão, gráfico, calendário, etapas e anotações. */
export function GoalDetail({ goal, today }: { goal: Goal; today: string }) {
  const { tracker } = goal;
  const progress = progressOf(goal, today);
  const together = Boolean(goal.shared && tracker.mode === "joint");
  // Em conjunto, o gráfico e o calendário somam o que todas as pessoas fizeram.
  const byDay = together ? addByDay(goal.amounts ?? {}, goal.othersByDay) : (goal.amounts ?? {});
  const years = Array.from(
    { length: Number(tracker.end.slice(0, 4)) - Number(tracker.start.slice(0, 4)) + 1 },
    (_, i) => Number(tracker.start.slice(0, 4)) + i,
  );
  const now = Number(today.slice(0, 4));
  const [year, setYear] = useState(years.includes(now) ? now : now < years[0]! ? years[0]! : years.at(-1)!);
  const summary = yearSummary(
    Object.fromEntries(Object.entries(byDay).filter(([day]) => day >= tracker.start && day <= tracker.end)),
    year,
  );
  const stages = monthlyStages(tracker, byDay, today);
  const notes = Object.entries(goal.notes ?? {})
    .filter(([day]) => day >= tracker.start && day <= tracker.end)
    .sort(([a], [b]) => b.localeCompare(a));
  const [editing, setEditing] = useState<string>();
  const inPeriod = today >= tracker.start && today <= tracker.end;
  const prediction = forecastText(goal, progress.done, today);

  return (
    <div className="flex flex-col gap-4">
      <a href="#" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para Hábitos
      </a>

      <section className="card animate-rise">
        <div className="flex items-start gap-4">
          <HabitImage habit={goal} className="size-24" />
          <div className="min-w-0">
            <h2 className="font-display text-3xl leading-9 font-semibold break-words">{goal.title}</h2>
            <p className="mt-1">
              <span className="font-display text-4xl font-semibold tabular-nums">{progress.done}</span>{" "}
              <span className="text-ink-muted">
                de {tracker.target} {unitOf(tracker)}
              </span>
            </p>
            <DaysDone habit={goal} today={today} />
          </div>
        </div>
        {progress.status === "complete" && (
          <p className="mt-3 font-display text-xl">
            <span className="bg-aura px-1 text-on-aura">Meta cumprida. Parabéns!</span>
          </p>
        )}
        {prediction && (
          <p className="mt-3 font-display text-xl">
            <span className="box-decoration-clone bg-note px-1">{prediction}</span>
          </p>
        )}
        <div className="mt-4">
          <PaceChart goal={goal} byDay={byDay} today={today} done={progress.done} />
        </div>
        {inPeriod && (
          <button type="button" className="button-primary mt-4 w-full" onClick={() => setEditing(today)}>
            Registrar hoje
          </button>
        )}
        {editing === today && <DayEditor habit={goal} day={today} onDone={() => setEditing(undefined)} />}
      </section>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-2xl font-semibold">O ano de {year}</h3>
          {years.length > 1 && (
            <div role="group" aria-label="Escolher o ano" className="flex gap-1">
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
        </div>
        <p className="mt-1 mb-3 text-ink-muted">
          {summary.days === 0
            ? "Nenhum dia marcado ainda."
            : `${summary.days} ${summary.days === 1 ? "dia marcado" : "dias marcados"} · maior sequência: ${summary.longestRun} ${summary.longestRun === 1 ? "dia" : "dias"}${summary.bestMonth ? ` · melhor mês: ${monthLabel(summary.bestMonth).toLowerCase()}` : ""}`}
        </p>
        <YearGrid byDay={byDay} tracker={tracker} year={year} />
      </section>

      <section className="card">
        <h3 className="font-display text-2xl font-semibold">Mês a mês</h3>
        <ul aria-label="Etapas por mês" className="ruled mt-2">
          {stages.map((stage) => (
            <li key={stage.month} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 py-1">
              <span className={stage.state === "future" ? "text-ink-muted" : "font-semibold"}>
                {monthLabel(stage.month)}
                {stage.state === "current" && ", até agora"}
              </span>
              <span className="font-display text-lg tabular-nums">
                {stage.state === "future" ? (
                  <span className="text-ink-muted">etapa: {stage.expected}</span>
                ) : (
                  <>
                    <b className={stage.done >= (stage.state === "current" ? stage.expectedSoFar : stage.expected) && stage.done > 0 ? "bg-note px-1" : ""}>
                      {stage.done}
                    </b>{" "}
                    de {stage.state === "current" ? stage.expectedSoFar : stage.expected}
                  </>
                )}
              </span>
              {stage.state === "current" && (
                <span className="w-full text-[0.8125rem] text-ink-muted">Etapa do mês inteiro: {stage.expected}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h3 className="font-display text-2xl font-semibold">Suas anotações</h3>
        <p className="mt-1 text-[0.8125rem] text-ink-muted">Só você vê, mesmo num hábito compartilhado.</p>
        {notes.length === 0 ? (
          <p className="mt-2 text-ink-muted">
            Nenhuma ainda. Ao registrar um dia, anote o que quiser, como o livro e o capítulo.
          </p>
        ) : (
          <ul aria-label="Anotações" className="ruled mt-2">
            {notes.map(([day, note]) => (
              <li key={day} className="py-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0">
                    <span className="block text-[0.8125rem] text-ink-muted">
                      {brDay(day)} · {goal.amounts?.[day] ?? 0} {unitOf(tracker)}
                    </span>
                    <span className="font-display text-lg break-words">{note}</span>
                  </p>
                  <button
                    type="button"
                    aria-label={`Editar anotação de ${brDay(day)}`}
                    className="min-h-11 shrink-0 font-semibold text-brand"
                    onClick={() => setEditing(day)}
                  >
                    Editar
                  </button>
                </div>
                {editing === day && day !== today && (
                  <DayEditor habit={goal} day={day} onDone={() => setEditing(undefined)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
