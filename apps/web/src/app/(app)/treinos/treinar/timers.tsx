"use client";

import { elapsedSeconds, formatClock, restLeft, type ActiveWorkout, type WorkoutAction } from "@aurevo/core";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cue, primeAlarm, setSound, soundOn, watchSound } from "@/lib/alarm";

/** Depois disso, o aviso já perdeu a hora: voltar ao app não toca um alarme antigo. */
const LATE_MS = 5_000;

/** O relógio da tela. Os tempos saem da hora do aparelho, não da contagem de voltas. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

/** Tenta manter a tela acesa enquanto o treino corre. Nem todo aparelho permite. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await navigator.wakeLock.request("screen").catch(() => null);
      if (over) void next?.release().catch(() => {});
      else lock = next;
    };
    void ask();
    // O navegador solta a trava quando a tela some; ao voltar, pede de novo.
    document.addEventListener("visibilitychange", ask);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}

/** Liga e desliga o som dos cronômetros. onDark: sobre o fundo escuro. */
export function SoundButton({ onDark = false }: { onDark?: boolean }) {
  const sound = useSyncExternalStore(watchSound, soundOn, () => true);
  return (
    <button
      type="button"
      aria-label={sound ? "Desligar o som dos avisos" : "Ligar o som dos avisos"}
      onClick={() => {
        primeAlarm();
        setSound(!sound);
      }}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full border ${onDark ? "border-on-brand-deep-muted" : "border-line-strong"}`}
    >
      {sound ? <Volume2 aria-hidden className="size-5" /> : <VolumeX aria-hidden className="size-5" />}
    </button>
  );
}

interface Props {
  workout: ActiveWorkout;
  act: (action: WorkoutAction) => void;
}

/** O tempo do treino, no alto, e o descanso, preso embaixo enquanto corre. */
export function Timers({ workout, act }: Props) {
  const now = useNow();
  const paused = Boolean(workout.pausedAt);
  const left = restLeft(workout, now);
  const rang = useRef<string | null>(null);
  useWakeLock(!paused);

  const endsAt = workout.rest?.endsAt;
  useEffect(() => {
    if (left !== 0 || !endsAt || rang.current === endsAt) return;
    rang.current = endsAt;
    if (Date.now() - Date.parse(endsAt) < LATE_MS) cue("end");
  }, [left, endsAt]);

  return (
    <>
      <section
        aria-label="Tempo de treino"
        className="sticky top-0 z-[5] mb-3 flex items-center justify-between gap-3 rounded-xl bg-brand-deep px-4 py-3 text-on-brand-deep shadow-md"
      >
        <div className="min-w-0">
          <p className="text-[0.8125rem] text-on-brand-deep-muted">
            {paused ? "Treino em pausa" : "Tempo de treino"}
          </p>
          <p role="timer" aria-label="Tempo de treino" className="font-display text-4xl font-semibold tabular-nums">
            {formatClock(elapsedSeconds(workout, now))}
          </p>
        </div>
        <div className="flex gap-2">
          <SoundButton onDark />
          <button
            type="button"
            onClick={() => {
              primeAlarm();
              act({ type: paused ? "resume" : "pause" });
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-aura px-4 font-semibold text-on-aura"
          >
            {paused ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}
            {paused ? "Continuar" : "Pausar"}
          </button>
        </div>
      </section>

      {left !== null && (
        <section
          aria-label="Descanso"
          className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[9] mx-auto flex max-w-xl items-center justify-between gap-2 rounded-xl border-2 border-brand bg-surface-200 px-3 py-2 shadow-md nav:bottom-4 nav:left-[calc(var(--menu-width)+0.75rem)]"
        >
          <p className="flex min-w-0 flex-col leading-tight font-semibold">
            <span role="status" className="text-[0.8125rem]">
              {left === 0 ? "Descanso acabou" : "Descanso"}
            </span>
            {left > 0 && (
              <span role="timer" aria-label="Tempo de descanso" className="font-display text-3xl tabular-nums">
                {formatClock(left)}
              </span>
            )}
          </p>
          <div className="flex shrink-0 gap-1.5">
            {left > 0 && (
              <button type="button" className="button-ghost !px-2.5" onClick={() => act({ type: "adjustRest", by: -15 })}>
                −15 s
              </button>
            )}
            <button
              type="button"
              className="button-ghost !px-2.5"
              onClick={() => {
                // Depois de acabar, "+15 s" começa uma contagem nova.
                primeAlarm();
                act({ type: "adjustRest", by: 15 });
              }}
            >
              +15 s
            </button>
            <button type="button" className="button-ghost !px-2.5" onClick={() => act({ type: "skipRest" })}>
              {left === 0 ? "Fechar" : "Pular"}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
