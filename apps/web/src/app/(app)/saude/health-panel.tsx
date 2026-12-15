"use client";

import { Heading } from "@/components/ui";
import {
  formatHealth,
  HEALTH,
  healthAverage,
  healthDays,
  MOOD_LABELS,
  WATER_GOAL,
  type HealthKind,
  type HealthPoint,
} from "@aurevo/core";
import { Minus, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { shortDay } from "@/lib/format-day";
import { deleteHealth, saveHealth } from "./actions";

type Health = Record<HealthKind, HealthPoint[]>;

function Bars({ kind, points, today, days }: { kind: HealthKind; points: HealthPoint[]; today: string; days: number }) {
  const series = healthDays(points, today, days);
  const max = kind === "water" ? Math.max(WATER_GOAL, ...series.map((d) => d.value ?? 0)) : HEALTH[kind].max;
  const top = kind === "sleep" ? 120 : max;
  return (
    <figure className="m-0 mt-3">
      <div role="img" aria-label={`${HEALTH[kind].label} nos últimos ${days} dias: ${series.filter((d) => d.value !== null).map((d) => `${shortDay(d.day)}, ${formatHealth(kind, d.value!)}`).join("; ") || "sem registro"}`} className="flex h-20 items-end gap-1">
        {series.map((d) => (
          <div key={d.day} className="flex h-full flex-1 items-end">
            <div
              className={`w-full rounded-t-sm ${d.value === null ? "bg-surface-300" : "bg-brand"}`}
              style={{ height: d.value === null ? "4%" : `${Math.max(8, Math.min(100, (d.value / top) * 100))}%` }}
            />
          </div>
        ))}
      </div>
      <figcaption className="flex justify-between text-[0.75rem] text-ink-muted">
        <span>{shortDay(series[0]!.day)}</span>
        <span>{shortDay(series.at(-1)!.day)}</span>
      </figcaption>
    </figure>
  );
}

function Card({ kind, health, today, days, children }: { kind: HealthKind; health: Health; today: string; days: number; children: React.ReactNode }) {
  const points = health[kind];
  const average = healthAverage(points, today, 7);
  return (
    <section aria-label={HEALTH[kind].label} className="card mb-4 py-3">
      <Heading level={2}>{HEALTH[kind].label}</Heading>
      {children}
      <p className="mt-2 text-[0.8125rem] text-ink-muted">
        {average === null ? "Sem registro nos últimos 7 dias." : `Média dos últimos 7 dias: ${formatHealth(kind, average)}.`}
      </p>
      <Bars kind={kind} points={points} today={today} days={days} />
    </section>
  );
}

/** Água, sono e humor do dia, com os últimos dias em barras. Só da própria pessoa. */
export function HealthPanel({ health, today, days }: { health: Health; today: string; days: number }) {
  const valueOf = (kind: HealthKind) => health[kind].find((p) => p.day === today)?.value ?? null;
  const [water, setWater] = useState<number | null>(valueOf("water"));
  const [mood, setMood] = useState<number | null>(valueOf("mood"));
  const [sleep, setSleep] = useState<number | null>(valueOf("sleep"));
  const [sleepText, setSleepText] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function save(kind: HealthKind, raw: string | number, after: () => void) {
    setError(undefined);
    start(async () => {
      const result = await saveHealth(kind, today, raw);
      if (result.error) setError(result.error);
      else after();
    });
  }
  const bump = (delta: number) => {
    const next = Math.max(0, Math.min(HEALTH.water.max, (water ?? 0) + delta));
    if (next === water) return;
    save("water", next, () => setWater(next));
  };

  return (
    <>
      <p role="alert" className="mb-2 text-sm text-negative empty:hidden">{error}</p>
      <Card kind="water" health={health} today={today} days={days}>
        <div className="mt-2 flex items-center gap-3">
          <button type="button" aria-label="Menos um copo" disabled={pending || !water} onClick={() => bump(-1)} className="flex size-12 items-center justify-center rounded-full bg-surface-300 disabled:opacity-40">
            <Minus aria-hidden className="size-5" />
          </button>
          <p aria-live="polite" className="font-display min-w-28 text-center text-2xl font-semibold">
            {formatHealth("water", water ?? 0)}
          </p>
          <button type="button" aria-label="Mais um copo" disabled={pending} onClick={() => bump(1)} className="flex size-12 items-center justify-center rounded-full bg-brand text-on-brand">
            <Plus aria-hidden className="size-5" />
          </button>
        </div>
        <p className="mt-1 text-[0.8125rem] text-ink-muted">Hoje. Uma régua de {WATER_GOAL} copos; a sua meta é você quem sabe.</p>
      </Card>

      <Card kind="sleep" health={health} today={today} days={days}>
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save("sleep", sleepText, () => {
              setSleepText("");
              setSleep(Math.round(Number(sleepText.replace(",", ".")) * 10));
            });
          }}
        >
          <label className="flex flex-col text-[0.8125rem] font-semibold">
            Horas dormidas na última noite
            <input
              name="sleep"
              inputMode="decimal"
              autoComplete="off"
              placeholder="7,5"
              value={sleepText}
              onChange={(e) => setSleepText(e.target.value)}
              className="mt-1 min-h-11 w-32 rounded-md border border-line bg-surface-200 px-3 font-normal"
            />
          </label>
          <button type="submit" disabled={pending || !sleepText.trim()} className="min-h-11 rounded-md bg-brand px-4 font-semibold text-on-brand disabled:opacity-40">
            Registrar
          </button>
        </form>
        {sleep !== null && <p className="mt-2">Hoje: <strong>{formatHealth("sleep", sleep)}</strong></p>}
      </Card>

      <Card kind="mood" health={health} today={today} days={days}>
        <div role="group" aria-label="Como você está hoje" className="mt-2 flex flex-wrap gap-1.5">
          {MOOD_LABELS.map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={mood === i + 1}
              disabled={pending}
              onClick={() => save("mood", i + 1, () => setMood(i + 1))}
              className={`min-h-11 rounded-full px-4 text-[0.8125rem] font-semibold ${mood === i + 1 ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {(water !== null || sleep !== null || mood !== null) && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await Promise.all((["water", "sleep", "mood"] as const).map((k) => deleteHealth(k, today)));
              setWater(null);
              setSleep(null);
              setMood(null);
            })
          }
          className="min-h-11 text-[0.8125rem] font-semibold text-ink-muted underline"
        >
          Limpar os registros de hoje
        </button>
      )}
    </>
  );
}
