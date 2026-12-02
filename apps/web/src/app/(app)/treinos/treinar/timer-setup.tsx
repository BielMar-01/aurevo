"use client";

import {
  MAX_PLANNED_SECONDS,
  TABATA,
  TIMER_DEFAULTS,
  TIMER_KINDS,
  timerConfigSchema,
  timerPhases,
  type TimerConfig,
  type TimerKind,
} from "@aurevo/core";
import { useState } from "react";
import { Field, SelectField } from "@/components/fields";
import { useModal } from "@/components/modal";
import { primeAlarm } from "@/lib/alarm";
import { beginTimer } from "@/lib/offline/store";

const whole = (form: FormData, name: string) => {
  const typed = String(form.get(name) ?? "").trim();
  return typed === "" ? 0 : Number(typed);
};

/** Minutos e segundos num par de campos. */
const duration = (form: FormData, name: string) =>
  whole(form, `${name}-min`) * 60 + whole(form, `${name}-s`);

function Duration({ legend, name, value }: { legend: string; name: string; value: number }) {
  return (
    <fieldset className="min-w-0">
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-1 grid grid-cols-2 gap-3">
        {(
          [
            ["min", "min", Math.floor(value / 60), 360],
            ["s", "s", value % 60, 59],
          ] as const
        ).map(([suffix, unit, initial, max]) => (
          <label key={suffix} className="flex items-center gap-2">
            <input
              name={`${name}-${suffix}`}
              aria-label={`${legend}: ${unit === "min" ? "minutos" : "segundos"}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={max}
              step={1}
              defaultValue={initial}
              className="field w-full min-w-0"
            />
            <span className="text-ink-muted">{unit}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Count({ label, name, value, min, max }: {
  label: string;
  name: string;
  value: number;
  min: number;
  max: number;
}) {
  return (
    <Field label={label} name={name} type="number" inputMode="numeric" min={min} max={max} step={1} defaultValue={value} />
  );
}

/** O que a pessoa preencheu, no formato do modelo. */
function read(kind: TimerKind, form: FormData, byDistance: boolean): unknown {
  const prepare_s = whole(form, "prepare");
  const optional = (key: string, value: number) => (value > 0 ? { [key]: value } : {});
  const typed = String(form.get("note") ?? "").trim();
  const note = typed ? { note: typed } : {};
  switch (kind) {
    case "interval":
    case "rounds":
      return {
        kind,
        prepare_s,
        work_s: duration(form, "work"),
        rest_s: duration(form, "rest"),
        rounds: whole(form, "rounds"),
        ...(kind === "rounds" ? { warn_s: whole(form, "warn") } : {}),
      };
    case "sprints":
      return {
        kind,
        warmup_s: duration(form, "warmup"),
        ...(byDistance ? { distance_m: whole(form, "distance") } : { work_s: duration(form, "work") }),
        rest_s: duration(form, "rest"),
        rounds: whole(form, "rounds"),
        cooldown_s: duration(form, "cooldown"),
      };
    case "continuous":
      return { kind, ...optional("target_s", duration(form, "target")) };
    case "emom":
      return { kind, prepare_s, minutes: whole(form, "minutes"), ...note };
    case "amrap":
      return { kind, prepare_s, total_s: duration(form, "total"), ...note };
    case "fortime":
      return { kind, prepare_s, ...optional("cap_s", duration(form, "cap")), ...note };
  }
}

function problem(candidate: unknown): string {
  const config = candidate as TimerConfig;
  if (config.kind === "rounds" && config.warn_s >= config.work_s) {
    return "O aviso precisa ser menor que o tempo do round.";
  }
  const planned = timerPhases(config).reduce((sum, phase) => sum + (phase.seconds ?? 0), 0);
  if (planned > MAX_PLANNED_SECONDS) return "O treino planejado passa de 6 horas.";
  return "Confira os números: os tempos e as quantidades precisam estar dentro dos limites.";
}

function Fields({ config, byDistance, setByDistance }: {
  config: TimerConfig;
  byDistance: boolean;
  setByDistance: (value: boolean) => void;
}) {
  switch (config.kind) {
    case "interval":
    case "rounds":
      return (
        <>
          <Duration legend={config.kind === "rounds" ? "Tempo do round" : "Esforço"} name="work" value={config.work_s} />
          <Duration legend={config.kind === "rounds" ? "Intervalo" : "Pausa"} name="rest" value={config.rest_s} />
          <Count
            label={config.kind === "rounds" ? "Quantos rounds" : "Quantas rodadas"}
            name="rounds"
            value={config.rounds}
            min={1}
            max={config.kind === "rounds" ? 50 : 100}
          />
          {config.kind === "rounds" && (
            <Count label="Avisar quando faltar (segundos; 0 não avisa)" name="warn" value={config.warn_s} min={0} max={60} />
          )}
        </>
      );
    case "sprints":
      return (
        <>
          <Duration legend="Aquecimento" name="warmup" value={config.warmup_s} />
          <SelectField
            label="Cada tiro é por"
            value={byDistance ? "distance" : "time"}
            onChange={(e) => setByDistance(e.target.value === "distance")}
            options={[
              { value: "time", label: "Tempo" },
              { value: "distance", label: "Distância" },
            ]}
          />
          {byDistance ? (
            <Count label="Distância do tiro, em metros" name="distance" value={config.distance_m ?? 400} min={10} max={100000} />
          ) : (
            <Duration legend="Tempo do tiro" name="work" value={config.work_s ?? 60} />
          )}
          <Duration legend="Recuperação" name="rest" value={config.rest_s} />
          <Count label="Quantos tiros" name="rounds" value={config.rounds} min={1} max={100} />
          <Duration legend="Volta à calma" name="cooldown" value={config.cooldown_s} />
        </>
      );
    case "continuous":
      return (
        <>
          <Duration legend="Meta de tempo (0 é sem meta)" name="target" value={config.target_s ?? 0} />
          <p className="text-[0.8125rem] text-ink-muted">
            A distância você anota no fim. O app não usa o GPS.
          </p>
        </>
      );
    case "emom":
    case "amrap":
    case "fortime":
      return (
        <>
          {config.kind === "emom" && (
            <Count label="Quantos minutos" name="minutes" value={config.minutes} min={1} max={120} />
          )}
          {config.kind === "amrap" && <Duration legend="Tempo total" name="total" value={config.total_s} />}
          {config.kind === "fortime" && (
            <Duration legend="Limite (0 é sem limite)" name="cap" value={config.cap_s ?? 0} />
          )}
          <Field
            label={config.kind === "emom" ? "O que fazer a cada minuto (opcional)" : "O que fazer (opcional)"}
            name="note"
            defaultValue={config.note ?? ""}
            maxLength={200}
            autoComplete="off"
            placeholder="Ex.: 10 burpees"
          />
        </>
      );
  }
}

/** Configura o modelo e começa. Abre com os valores usados da última vez neste aparelho. */
export function TimerSetup({ kind, saved }: { kind: TimerKind; saved?: TimerConfig }) {
  const modal = useModal();
  const [initial, setInitial] = useState<TimerConfig>(
    saved?.kind === kind ? saved : TIMER_DEFAULTS[kind],
  );
  // Trocar os valores iniciais remonta os campos.
  const [version, setVersion] = useState(0);
  const [byDistance, setByDistance] = useState(
    initial.kind === "sprints" && initial.distance_m !== undefined,
  );
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = read(kind, new FormData(event.currentTarget), byDistance);
    const parsed = timerConfigSchema.safeParse(candidate);
    if (!parsed.success) return setError(problem(candidate));
    primeAlarm();
    if (await beginTimer(crypto.randomUUID(), parsed.data)) {
      modal?.close();
      window.scrollTo({ top: 0 });
    } else {
      setError("Não consegui começar. Veja se já há um treino em andamento.");
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <p className="text-ink-muted">{TIMER_KINDS[kind].hint}</p>
      {kind === "interval" && (
        <button
          type="button"
          className="button-ghost self-start"
          onClick={() => {
            setInitial(TABATA);
            setVersion(version + 1);
          }}
        >
          Usar Tabata (20 s e 10 s, 8 vezes)
        </button>
      )}
      <div key={version} className="flex flex-col gap-3">
        <Fields config={initial} byDistance={byDistance} setByDistance={setByDistance} />
        {"prepare_s" in initial && (
          <Count label="Preparo antes de começar, em segundos" name="prepare" value={initial.prepare_s} min={0} max={600} />
        )}
      </div>
      <button className="button-primary">Começar</button>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
    </form>
  );
}
