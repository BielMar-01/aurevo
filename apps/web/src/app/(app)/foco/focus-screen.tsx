"use client";

import { Heading } from "@/components/ui";
import { TaskTabs } from "../tarefas/task-tabs";
import {
  FOCUS_MAX_MINUTES,
  FOCUS_PRESETS,
  focusLeft,
  formatClock,
  inArea,
  pauseFocus,
  resumeFocus,
  startFocus,
  visibleTasks,
  type FocusRun,
} from "@aurevo/core";
import { Check, Pause, Play, Square, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { AreaChips } from "@/components/area-chips";
import { PageHeader } from "@/components/page-header";
import { cue, primeAlarm } from "@/lib/alarm";
import { useLocalValue } from "@/lib/local-value";
import { enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { useArea } from "@/lib/use-area";
import { useNow, useWakeLock, SoundButton } from "../treinos/treinar/timers";

const RUN_KEY = "aurevo-foco";
const DAY_KEY = "aurevo-foco-dia";
const clock = () => Date.now();

const parse = <T,>(text: string | null): T | null => {
  try {
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
};

/** Um cronômetro de foco ligado, se quiser, a uma tarefa. Fica só neste aparelho e sobrevive a recarregar a tela. */
export function FocusScreen({ userId }: { userId: string }) {
  const { view, today } = useOfflineData(userId);
  const [area] = useArea();
  const [runText, setRunText] = useLocalValue(RUN_KEY);
  const [dayText, setDayText] = useLocalValue(DAY_KEY);
  const run = parse<FocusRun>(runText);
  const total = parse<{ day: string; minutes: number; sessions: number }>(dayText);
  const doneToday = total?.day === today ? total : { day: today, minutes: 0, sessions: 0 };
  const now = useNow();
  const [custom, setCustom] = useState(30);
  const [taskId, setTaskId] = useState(() =>
    typeof window === "undefined" ? "" : (new URLSearchParams(window.location.search).get("tarefa") ?? ""),
  );
  const [finished, setFinished] = useState<{ minutes: number; taskId: string | null } | null>(null);

  const tasks = view ? inArea(visibleTasks(view.tasks, today), area).filter((task) => !task.doneAt) : [];
  const picked = view?.tasks.find((task) => task.id === (run?.taskId ?? taskId));
  const running = run !== null && run.endsAt !== null;
  const left = run ? focusLeft(run, now) : 0;
  useWakeLock(running);

  // Acabou: avisa uma vez e soma ao dia. A conferência roda de tempos em tempos, lendo o que está gravado.
  useEffect(() => {
    const id = window.setInterval(() => {
      let ended: FocusRun | null = null;
      try {
        ended = parse<FocusRun>(localStorage.getItem(RUN_KEY));
      } catch {
        return;
      }
      if (!ended || ended.endsAt === null || focusLeft(ended, clock()) > 0) return;
      const saved = parse<{ day: string; minutes: number; sessions: number }>(localStorage.getItem(DAY_KEY));
      const before = saved?.day === today ? saved : { day: today, minutes: 0, sessions: 0 };
      cue("end");
      setFinished({ minutes: ended.minutes, taskId: ended.taskId });
      setDayText(JSON.stringify({ day: today, minutes: before.minutes + ended.minutes, sessions: before.sessions + 1 }));
      setRunText(null);
    }, 400);
    return () => window.clearInterval(id);
  }, [today, setDayText, setRunText]);

  function begin(minutes: number) {
    primeAlarm();
    setFinished(null);
    setRunText(JSON.stringify(startFocus(minutes, taskId || null, clock())));
  }

  const taskNow = view?.tasks.find((task) => task.id === finished?.taskId);

  return (
    <>
      <TaskTabs current="/foco" />
      <PageHeader title="Foco" />
      <div className="mx-auto max-w-md">
        {run ? (
          <section aria-label="Foco em andamento" className="card text-center">
            {picked && <p className="font-semibold break-words">{picked.title}</p>}
            <p role="timer" aria-live="off" className="my-4 font-display text-[72px] leading-none font-semibold tabular-nums">
              {formatClock(Math.ceil(left / 1000))}
            </p>
            <p className="text-ink-muted">{running ? "Foco ligado. Deixe o resto para depois." : "Em pausa."}</p>
            <div className="mt-4 flex items-center justify-center gap-3">
              {running ? (
                <button type="button" className="button-primary min-h-14" onClick={() => setRunText(JSON.stringify(pauseFocus(run, clock())))}>
                  <Pause aria-hidden className="size-5" /> Pausar
                </button>
              ) : (
                <button type="button" className="button-primary min-h-14" onClick={() => setRunText(JSON.stringify(resumeFocus(run, clock())))}>
                  <Play aria-hidden className="size-5" /> Continuar
                </button>
              )}
              <button type="button" className="button-ghost min-h-14" onClick={() => setRunText(null)}>
                <Square aria-hidden className="size-5" /> Parar
              </button>
              <SoundButton />
            </div>
          </section>
        ) : finished ? (
          <section role="status" className="sticky-note text-center">
            <Heading level={2}>Foco concluído</Heading>
            <p className="font-display text-lg">{finished.minutes} minutos sem se distrair.</p>
            {taskNow && !taskNow.doneAt && (
              <button
                type="button"
                className="button-primary mt-3"
                onClick={() => {
                  void enqueue({
                    id: crypto.randomUUID(),
                    itemId: taskNow.id,
                    type: "setDone",
                    doneAt: new Date().toISOString(),
                    ...(taskNow.repeat ? { nextId: crypto.randomUUID() } : {}),
                  }).then(() => setFinished(null));
                }}
              >
                <Check aria-hidden className="size-4" /> Marcar “{taskNow.title}” como feita
              </button>
            )}
            <button type="button" className="button-ghost mt-2 w-full" onClick={() => setFinished(null)}>
              Nova sessão
            </button>
          </section>
        ) : (
          <section aria-label="Começar um foco" className="card">
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
              <Target aria-hidden className="size-6" /> No que você vai focar?
            </h2>
            <AreaChips />
            <label className="block">
              <span className="text-sm font-semibold text-ink">Tarefa (opcional)</span>
              <select
                className="mt-1 min-h-12 w-full rounded-md border border-line-strong bg-surface-100 px-3"
                value={taskId}
                onChange={(event) => setTaskId(event.target.value)}
              >
                <option value="">Sem tarefa, só o tempo</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>
            </label>
            <div role="group" aria-label="Quanto tempo" className="mt-4 grid grid-cols-3 gap-2">
              {FOCUS_PRESETS.map((minutes) => (
                <button key={minutes} type="button" className="button-primary min-h-14" onClick={() => begin(minutes)}>
                  {minutes} min
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-end gap-2">
              <label className="min-w-0 flex-1">
                <span className="text-sm font-semibold text-ink">Outro tempo (minutos)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={FOCUS_MAX_MINUTES}
                  value={custom}
                  onChange={(event) => setCustom(Number(event.target.value))}
                  className="mt-1 min-h-12 w-full rounded-md border border-line-strong bg-surface-100 px-3"
                />
              </label>
              <button type="button" className="button-ghost min-h-12" onClick={() => begin(custom)}>
                Começar
              </button>
            </div>
          </section>
        )}
        <p className="mt-4 text-center text-ink-muted">
          Hoje: {doneToday.sessions} {doneToday.sessions === 1 ? "sessão" : "sessões"}, {doneToday.minutes} min de foco.
        </p>
        <p className="mt-1 text-center text-[0.8125rem] text-ink-muted">
          O foco fica só neste aparelho. Com a tela apagada o aviso pode não tocar; o tempo continua certo ao voltar.
        </p>
      </div>
    </>
  );
}
