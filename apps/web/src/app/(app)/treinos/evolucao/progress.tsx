"use client";

import { Heading } from "@/components/ui";
import {
  bestOf,
  formatLoad,
  formatSeconds,
  measureOf,
  MUSCLES,
  valueOf,
  type ExerciseProgress,
  type Measure,
  type TimeRecord,
  type WeekStats,
} from "@aurevo/core";
import { useState } from "react";
import { BarChart } from "@/components/bar-chart";
import { DetailRow } from "@/components/detail-row";
import { shortDay } from "@/lib/format-day";
import { duration, setsList } from "../log-text";

const METRICS = {
  count: {
    label: "Treinos",
    value: (week: WeekStats) => week.count,
    text: (n: number) => `${n} ${n === 1 ? "treino" : "treinos"}`,
  },
  seconds: { label: "Tempo", value: (week: WeekStats) => week.seconds, text: duration },
  volumeGrams: { label: "Volume", value: (week: WeekStats) => week.volumeGrams, text: formatLoad },
} as const;
type Metric = keyof typeof METRICS;

/** As últimas 12 semanas, uma medida de cada vez. */
export function WeekChart({ weeks }: { weeks: WeekStats[] }) {
  const [metric, setMetric] = useState<Metric>("count");
  const { label, value, text } = METRICS[metric];
  return (
    <section className="card mb-4">
      <Heading level={2}>Por semana</Heading>
      <div role="group" aria-label="O que mostrar" className="my-2 flex flex-wrap gap-2">
        {(Object.keys(METRICS) as Metric[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === metric}
            onClick={() => setMetric(key)}
            className={`button-ghost !px-4 ${key === metric ? "!border-brand !bg-brand-soft !text-brand-soft-ink" : ""}`}
          >
            {METRICS[key].label}
          </button>
        ))}
      </div>
      <BarChart
        title={`${label} por semana, nas últimas ${weeks.length} semanas`}
        valueHeader={label}
        bars={weeks.map((week) => ({
          key: week.start,
          label: shortDay(week.start),
          name: `Semana de ${shortDay(week.start)}`,
          value: value(week),
          text: text(value(week)),
        }))}
      />
      {metric === "volumeGrams" && (
        <p className="text-[0.8125rem] text-ink-muted">
          Volume é a soma de repetições vezes carga. Séries sem carga não entram.
        </p>
      )}
    </section>
  );
}

const MEASURES: Record<Measure, { title: string; text: (value: number) => string }> = {
  load: { title: "Maior carga", text: formatLoad },
  reps: { title: "Mais repetições", text: (n) => `${n} rep.` },
  seconds: { title: "Mais tempo", text: formatSeconds },
};

const fullDay = (day: string) => `${shortDay(day)} de ${day.slice(0, 4)}`;
/** Sessões mostradas no gráfico de um exercício. */
const SESSIONS = 12;

export function ExerciseRecords({ exercises }: { exercises: ExerciseProgress[] }) {
  return (
    <ul aria-label="Recordes por exercício" className="ruled">
      {exercises.map((progress) => {
        const measure = measureOf(progress);
        const { title, text } = MEASURES[measure];
        const best = bestOf(progress);
        const record = `${text(best.value)}${best.reps ? ` × ${best.reps}` : ""}`;
        return (
          <li key={progress.exercise} className="py-2">
            <DetailRow
              title={progress.name}
              summary={
                <span className="block min-w-0">
                  <span className="block font-semibold break-words">{progress.name}</span>
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {title}: <strong className="text-ink">{record}</strong> em {fullDay(best.day)}
                  </span>
                </span>
              }
            >
              <p className="text-ink-muted">
                {MUSCLES[progress.muscle]} · {progress.sessions.length}{" "}
                {progress.sessions.length === 1 ? "treino" : "treinos"}
              </p>
              {/* Olhar o gráfico não é preencher nada. */}
              <div data-no-draft>
                <h3 className="font-semibold">{title} em cada treino</h3>
                <BarChart
                  title={`${title} de ${progress.name} em cada treino`}
                  valueHeader={title}
                  bars={progress.sessions.slice(-SESSIONS).map((session) => ({
                    key: session.startedAt,
                    label: shortDay(session.day),
                    name: fullDay(session.day),
                    value: valueOf(session, measure),
                    text: text(valueOf(session, measure)),
                  }))}
                />
              </div>
              <div>
                <h3 className="font-semibold">Últimas vezes</h3>
                <ul className="ruled">
                  {progress.sessions
                    .slice(-5)
                    .reverse()
                    .map((session) => (
                      <li key={session.startedAt} className="py-2">
                        <p className="text-[0.8125rem] text-ink-muted">{fullDay(session.day)}</p>
                        <p className="break-words">{setsList(session.sets)}</p>
                      </li>
                    ))}
                </ul>
              </div>
            </DetailRow>
          </li>
        );
      })}
    </ul>
  );
}

export function TimeRecords({ records }: { records: TimeRecord[] }) {
  return (
    <ul aria-label="Recordes por tempo" className="ruled">
      {records.map((record) => (
        <li key={record.key} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
          <span className="min-w-0 break-words">
            {record.label}
            <span className="block text-[0.8125rem] text-ink-muted">{fullDay(record.day)}</span>
          </span>
          <strong className="font-display text-xl tabular-nums">{record.value}</strong>
        </li>
      ))}
    </ul>
  );
}
