"use client";

import { Heading } from "@/components/ui";
import {
  formatChange,
  formatMeasure,
  MEASURE_KINDS,
  MEASURES,
  measureChange,
  measureSeries,
  type MeasureKind,
  type MeasurePoint,
} from "@aurevo/core";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { Field, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { deleteMeasure, saveMeasure } from "../actions";

const WIDTH = 300;
const HEIGHT = 110;
const PAD = 8;
/** Quantos dias o resumo "no último mês" cobre. */
const MONTH_DAYS = 30;
const SHOWN = 8;

const daysAgo = (today: string, days: number) =>
  new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

function Chart({ kind, series }: { kind: MeasureKind; series: MeasurePoint[] }) {
  const values = series.map((p) => p.valueX10);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  // O eixo não começa em zero: o que importa é a variação. Uma folga evita colar na borda.
  const spread = Math.max(hi - lo, 10);
  const from = Date.parse(`${series[0]!.day}T12:00:00Z`);
  const span = Math.max(Date.parse(`${series.at(-1)!.day}T12:00:00Z`) - from, 1);
  const x = (day: string) => PAD + ((Date.parse(`${day}T12:00:00Z`) - from) / span) * (WIDTH - 2 * PAD);
  const y = (value: number) => HEIGHT - PAD - ((value - lo + (spread - (hi - lo)) / 2) / spread) * (HEIGHT - 2 * PAD);
  const last = series.at(-1)!;
  return (
    <figure className="m-0">
      <svg
        role="img"
        aria-label={`Gráfico de ${MEASURES[kind].label.toLowerCase()}: de ${formatMeasure(series[0]!.valueX10, kind)} em ${shortDay(series[0]!.day)} a ${formatMeasure(last.valueX10, kind)} em ${shortDay(last.day)}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full overflow-visible"
      >
        <line x1="0" y1={HEIGHT - 2} x2={WIDTH} y2={HEIGHT - 2} stroke="var(--line)" />
        {series.length > 1 && (
          <polyline
            points={series.map((p) => `${x(p.day).toFixed(1)},${y(p.valueX10).toFixed(1)}`).join(" ")}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        )}
        {series.map((p) => (
          <circle
            key={p.day}
            cx={x(p.day)}
            cy={y(p.valueX10)}
            r={p === last ? 5 : 3}
            fill={p === last ? "var(--aura)" : "var(--brand)"}
            stroke="var(--surface-200)"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <figcaption className="flex justify-between gap-2 text-[0.75rem] text-ink-muted">
        <span>{shortDay(series[0]!.day)}</span>
        <span>
          {formatMeasure(lo, kind)} a {formatMeasure(hi, kind)}
        </span>
        <span>{shortDay(last.day)}</span>
      </figcaption>
    </figure>
  );
}

/** Peso e medidas do corpo, só da própria pessoa, com a evolução em gráfico. */
export function Measures({
  measures,
  today,
}: {
  measures: Partial<Record<MeasureKind, MeasurePoint[]>>;
  today: string;
}) {
  const [kind, setKind] = useState<MeasureKind>(() => MEASURE_KINDS.find((k) => measures[k]?.length) ?? "weight");
  const series = measureSeries(measures[kind] ?? []);
  const last = series.at(-1);
  const month = measureChange(series, daysAgo(today, MONTH_DAYS));
  const all = measureChange(series);

  return (
    <section aria-label="Medidas do corpo" className="card mb-4 py-3">
      <Heading level={2}>Medidas do corpo</Heading>
      <p className="text-[0.8125rem] text-ink-muted">Só você vê. Nada daqui vai para o casal, a família ou os grupos.</p>
      <div role="group" aria-label="Qual medida" className="mt-3 flex flex-wrap gap-1.5">
        {MEASURE_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === kind}
            onClick={() => setKind(k)}
            className={`min-h-11 rounded-full px-4 text-[0.8125rem] font-semibold ${k === kind ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
          >
            {MEASURES[k].label}
          </button>
        ))}
      </div>

      {last ? (
        <div className="mt-3">
          <p className="font-display text-2xl font-semibold">
            {formatMeasure(last.valueX10, kind)}{" "}
            <span className="text-[0.8125rem] font-normal text-ink-muted">em {shortDay(last.day)}</span>
          </p>
          <p className="text-[0.8125rem] text-ink-muted">
            {month ? `No último mês: ${formatChange(month.deltaX10, kind)}` : "Registre de novo para ver a mudança."}
            {all && all.days > MONTH_DAYS && all.deltaX10 !== month?.deltaX10 && ` · Desde o começo: ${formatChange(all.deltaX10, kind)}`}
          </p>
          {series.length > 1 && <Chart kind={kind} series={series} />}
          <details className="mt-2">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Registros</summary>
            <ul className="ruled">
              {[...series].reverse().slice(0, SHOWN).map((point) => (
                <li key={point.day} className="flex items-center justify-between gap-2 py-1">
                  <span>
                    {shortDay(point.day)} · <strong>{formatMeasure(point.valueX10, kind)}</strong>
                  </span>
                  <ConfirmDeleteButton
                    action={() => deleteMeasure(kind, point.day)}
                    label={`Excluir ${MEASURES[kind].label.toLowerCase()} de ${shortDay(point.day)}`}
                    question="Excluir este registro? Não dá para desfazer."
                    text="Excluir"
                  />
                </li>
              ))}
            </ul>
            {series.length > SHOWN && (
              <p className="text-[0.8125rem] text-ink-muted">Mostrando os {SHOWN} mais recentes de {series.length}.</p>
            )}
          </details>
        </div>
      ) : (
        <p className="mt-3 text-ink-muted">Ainda sem registro de {MEASURES[kind].label.toLowerCase()}.</p>
      )}

      <div className="mt-3 border-t border-line pt-3">
        <ActionForm action={saveMeasure} submitLabel="Registrar" successMessage="Medida registrada.">
          <SelectField
            label="Medida"
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as MeasureKind)}
            options={MEASURE_KINDS.map((k) => ({ value: k, label: `${MEASURES[k].label} (${MEASURES[k].unit})` }))}
          />
          <Field label={`Valor (${MEASURES[kind].unit})`} name="value" inputMode="decimal" placeholder="72,5" autoComplete="off" required />
          <Field label="Dia" name="day" type="date" defaultValue={today} max={today} required />
        </ActionForm>
      </div>
    </section>
  );
}
