"use client";

import {
  canEndPhase,
  countsByHand,
  describeTimer,
  formatClock,
  formatSeconds,
  parseKilometers,
  PHASE_NAMES,
  reduceTimer,
  TIMER_KINDS,
  timerOutcome,
  timerPhases,
  timerState,
  timerSummary,
  totalRounds,
  workoutLogSchema,
  type ActiveTimer,
  type Phase,
  type SavedWorkout,
  type TimerAction,
  type TimerConfig,
  type TimerState,
} from "@aurevo/core";
import { Pause, Play, SkipForward } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Field } from "@/components/fields";
import { cue, primeAlarm } from "@/lib/alarm";
import { changeTimer, enqueue } from "@/lib/offline/store";
import { SoundButton, useNow, useWakeLock } from "./timers";

/** Um aviso que chega mais atrasado que isso já perdeu a hora. */
const FRESH_MS = 3_000;

const roundName = (config: TimerConfig) =>
  config.kind === "sprints" ? "Tiro" : config.kind === "emom" ? "Minuto" : config.kind === "rounds" ? "Round" : "Rodada";

function phaseName(config: TimerConfig, phase: Phase) {
  if (phase.type !== "work") {
    if (phase.type === "rest") return config.kind === "sprints" ? "Recuperação" : config.kind === "rounds" ? "Intervalo" : "Pausa";
    return PHASE_NAMES[phase.type];
  }
  if (config.kind === "sprints") return "Tiro";
  if (config.kind === "rounds") return "Lute";
  if (config.kind === "emom") return "Vai";
  return config.kind === "interval" ? "Esforço" : "Valendo";
}

/** As cores mudam com a fase, para dar para ler de longe. */
const TONES: Record<Phase["type"], string> = {
  prepare: "bg-warning-soft text-warning",
  warmup: "bg-warning-soft text-warning",
  work: "bg-brand-deep text-on-brand-deep",
  rest: "bg-brand-soft text-brand-soft-ink",
  cooldown: "bg-brand-soft text-brand-soft-ink",
};

/** Os sons: na troca de fase, nos 3 segundos finais e no aviso do round. */
function useCues(timer: ActiveTimer, state: TimerState, now: number) {
  const seen = useRef<{ index: number; finished: boolean; left: number | null; at: number; inPhase: number }>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = { index: state.index, finished: state.finished, left: state.left, inPhase: state.inPhase, at: now };
    if (!before || now - before.at > FRESH_MS) return;
    if (state.finished) {
      if (!before.finished && timer.endedMs === null) cue("end");
      return;
    }
    if (state.index !== before.index) return cue(state.phase!.type === "work" ? "work" : "rest");
    const { config } = timer;
    if (state.left !== null && state.left !== before.left) {
      if (config.kind === "rounds" && state.phase!.type === "work" && config.warn_s > 0 && state.left === config.warn_s) {
        cue("warn");
      } else if (state.left >= 1 && state.left <= 3 && state.phase!.seconds! > 5) {
        cue("tick");
      }
    }
    if (config.kind === "continuous" && config.target_s && before.inPhase < config.target_s && state.inPhase >= config.target_s) {
      cue("end");
    }
  }, [timer, state, now]);
}

function Counter({ count, act }: { count: number; act: (action: TimerAction) => void }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <p className="font-semibold">
        Rodadas: <span aria-label="Rodadas contadas" role="status" className="font-display text-3xl tabular-nums">{count}</span>
      </p>
      <div className="flex gap-2">
        <button type="button" aria-label="Tirar uma rodada" className="button-ghost" onClick={() => act({ type: "count", by: -1 })}>
          −1
        </button>
        <button type="button" aria-label="Contar uma rodada" className="button-primary" onClick={() => act({ type: "count", by: 1 })}>
          +1 rodada
        </button>
      </div>
    </div>
  );
}

function Finished({ timer, now, act, onSaved, discard }: {
  timer: ActiveTimer;
  now: number;
  act: (action: TimerAction) => void;
  onSaved: (saved: SavedWorkout) => void;
  discard: (question: string) => void;
}) {
  const { config } = timer;
  const outcome = timerOutcome(timer, now);
  const byDistance = config.kind === "sprints" && config.distance_m !== undefined;
  const suggested = byDistance && outcome ? (outcome.result.splits?.length ?? 0) * config.distance_m! : 0;
  const [distance, setDistance] = useState(() => (suggested ? String(suggested / 1000).replace(".", ",") : ""));
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const asksDistance = config.kind === "continuous" || config.kind === "sprints";

  if (!outcome) {
    return (
      <section className="card">
        <p>O treino foi encerrado antes de o esforço começar. Não há o que guardar.</p>
        <button type="button" className="button-primary mt-3" onClick={() => void changeTimer(() => null)}>
          Fechar
        </button>
      </section>
    );
  }
  const meters = asksDistance ? parseKilometers(distance) : undefined;
  const result = { ...outcome.result, ...(meters ? { distance_m: meters } : {}) };

  async function save() {
    if (saving) return;
    if (meters === null) return setError("Escreva a distância em quilômetros, como 5,2.");
    const log = {
      planId: null,
      name: TIMER_KINDS[config.kind].label,
      startedAt: outcome!.startedAt,
      finishedAt: outcome!.finishedAt,
      seconds: outcome!.seconds,
      exercises: [],
      timer: { config, result },
    };
    if (!workoutLogSchema.safeParse(log).success) {
      return setError("Não consegui montar o registro. Tente de novo.");
    }
    setSaving(true);
    if (await enqueue({ id: crypto.randomUUID(), itemId: timer.id, type: "logWorkout", log }, { timer: null })) {
      onSaved({ id: timer.id, ...log });
    } else {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Fim do treino" className="card flex flex-col gap-3">
      <h3 className="font-display text-3xl font-semibold">{result.completed ? "Fim!" : "Treino encerrado"}</h3>
      <p className="font-display text-lg">{timerSummary({ config, result }, outcome.seconds)}</p>
      {countsByHand(config.kind) && <Counter count={timer.count} act={act} />}
      {asksDistance && (
        <Field
          label="Distância em km (opcional)"
          inputMode="decimal"
          autoComplete="off"
          value={distance}
          onChange={(e) => setDistance(e.target.value)}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="button-primary" disabled={saving} onClick={() => void save()}>
          Guardar treino
        </button>
        <button
          type="button"
          className="min-h-11 font-semibold text-ink-muted"
          onClick={() => discard("Descartar este treino? Nada dele será guardado.")}
        >
          Descartar
        </button>
      </div>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
    </section>
  );
}

/** O cronômetro em tela grande. A fase vem do relógio, então nada se perde com o app fechado. */
export function TimerView({ timer, onSaved }: { timer: ActiveTimer; onSaved: (saved: SavedWorkout) => void }) {
  const now = useNow();
  const state = timerState(timer, now);
  const paused = Boolean(timer.pausedAt);
  const { config } = timer;
  useWakeLock(!paused && !state.finished);
  useCues(timer, state, now);

  // A mudança vale sobre o que está gravado, com a hora do toque.
  const act = (action: TimerAction) => {
    const at = Date.now();
    void changeTimer((current) => (current?.id === timer.id ? reduceTimer(current, action, at) : current));
  };
  const discard = (question: string) => {
    if (window.confirm(question)) void changeTimer((current) => (current?.id === timer.id ? null : current));
  };

  const phase = state.phase;
  const of = totalRounds(config);
  const next = state.next;
  // Quando é a pessoa quem encerra a fase, o relógio conta para cima.
  const countsUp = Boolean(phase?.open) || phase?.seconds === null;
  const finishLabel =
    config.kind === "sprints" && phase?.type === "work" ? "Terminei o tiro" : config.kind === "continuous" ? "Terminar" : "Terminei";
  const note = "note" in config ? config.note : undefined;

  return (
    <div onPointerDown={primeAlarm}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[26px] leading-8 font-semibold">{TIMER_KINDS[config.kind].label}</h2>
          <p className="text-[0.8125rem] text-ink-muted">{describeTimer(config)}</p>
        </div>
        <SoundButton />
      </div>
      {note && <p className="sticky-note mb-3 font-display text-xl break-words">{note}</p>}

      {state.finished || !phase ? (
        <Finished timer={timer} now={now} act={act} onSaved={onSaved} discard={discard} />
      ) : (
        <>
          <section aria-label="Cronômetro" className={`rounded-xl p-5 text-center shadow-md ${TONES[phase.type]}`}>
            <p role="status" className="font-display text-3xl font-semibold">
              {paused ? "Em pausa" : phaseName(config, phase)}
            </p>
            {phase.round !== undefined && of > 0 && (
              <p className="font-semibold">
                {roundName(config)} {phase.round} de {of}
              </p>
            )}
            <p
              role="timer"
              aria-label={countsUp ? "Tempo da fase" : "Tempo restante da fase"}
              className="my-2 font-display text-[clamp(4rem,24vw,7rem)] leading-none font-semibold tabular-nums"
            >
              {formatClock(countsUp ? state.inPhase : state.left!)}
            </p>
            {phase.open && phase.seconds !== null && <p>Limite em {formatClock(state.left!)}</p>}
            {config.kind === "continuous" && config.target_s && (
              <p>
                {state.inPhase >= config.target_s ? "Meta alcançada" : `Meta: ${formatClock(config.target_s)}`}
              </p>
            )}
            {next && (
              <p>
                A seguir: {phaseName(config, next)}
                {next.seconds !== null && ` · ${formatSeconds(next.seconds)}`}
              </p>
            )}
            {config.kind !== "continuous" && <p className="mt-1 text-[0.8125rem]">Tempo total {formatClock(state.elapsed)}</p>}
          </section>

          {countsByHand(config.kind) && phase.type === "work" && <Counter count={timer.count} act={act} />}

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              className={`button-ghost gap-2 ${canEndPhase(phase) ? "" : "col-span-2"}`}
              onClick={() => act({ type: paused ? "resume" : "pause" })}
            >
              {paused ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}
              {paused ? "Continuar" : "Pausar"}
            </button>
            {!canEndPhase(phase) ? null : phase.open && phase.type === "work" ? (
              <button type="button" className="button-primary" onClick={() => act({ type: "next", phase: state.index })}>
                {finishLabel}
              </button>
            ) : (
              <button type="button" className="button-ghost gap-2" onClick={() => act({ type: "next", phase: state.index })}>
                <SkipForward aria-hidden className="size-5" />
                Pular fase
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap justify-between gap-3">
            {config.kind !== "continuous" ? (
              <button
                type="button"
                className="min-h-11 font-semibold text-brand"
                onClick={() => {
                  if (window.confirm("Encerrar o treino agora?")) act({ type: "end" });
                }}
              >
                Encerrar treino
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="min-h-11 font-semibold text-ink-muted"
              onClick={() => discard("Descartar este treino? Nada dele será guardado.")}
            >
              Descartar
            </button>
          </div>
          <p className="mt-3 text-[0.8125rem] text-ink-muted">
            {timerPhases(config).length > 1
              ? "Deixe a tela acesa para ouvir os avisos."
              : "O tempo continua certo mesmo com a tela apagada."}
          </p>
        </>
      )}
    </div>
  );
}
