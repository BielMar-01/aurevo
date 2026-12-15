"use client";

import { recipeTimerLeft, recipeTimersDue, timerClock } from "@aurevo/core";
import { BellRing, Timer, X } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { cue } from "@/lib/alarm";
import { claimRing, stopStepTimer, useRecipeTimers } from "@/lib/recipe-timers";

/** A hora em segundos inteiros; só tica enquanto há cronômetro correndo. */
const tickEverySecond = (onChange: () => void) => {
  const id = window.setInterval(onChange, 1000);
  return () => window.clearInterval(id);
};
const idle = () => () => {};
const nowInSeconds = () => Math.floor(Date.now() / 1000) * 1000;

/**
 * Os cronômetros das receitas em andamento, em qualquer tela do app (RN-211): quem cozinha costuma
 * sair da receita. Quando um acaba, toca o aviso e ele fica aqui até a pessoa dispensar. Com a tela
 * apagada ou o app em segundo plano, o navegador pode não tocar.
 */
export function RecipeTimerBar() {
  const timers = useRecipeTimers();
  const running = timers.length > 0;
  const now = useSyncExternalStore(running ? tickEverySecond : idle, nowInSeconds, () => 0);

  useEffect(() => {
    const due = recipeTimersDue(timers, now).map((timer) => timer.id);
    if (due.length > 0 && claimRing(due).length > 0) cue("end");
  }, [timers, now]);

  if (!running) return null;
  return (
    <section
      aria-label="Cronômetros da receita"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-40 flex flex-col gap-2 sm:left-auto sm:w-80"
    >
      {timers.map((timer) => {
        const left = recipeTimerLeft(timer, now);
        const done = left === 0;
        return (
          <div
            key={timer.id}
            role={done ? "alert" : undefined}
            className={`flex items-center gap-3 rounded-md border p-3 shadow-md ${done ? "border-l-4 border-brand border-l-aura bg-note" : "border-line-strong bg-surface-200"}`}
          >
            {done ? <BellRing aria-hidden className="size-6 shrink-0 text-brand" /> : <Timer aria-hidden className="size-6 shrink-0 text-brand" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.8125rem] text-ink-muted">{timer.title}</p>
              <p className="font-display text-2xl leading-7 font-semibold tabular-nums">
                {done ? "Acabou!" : timerClock(left)}
              </p>
            </div>
            <button
              type="button"
              aria-label={`${done ? "Dispensar" : "Parar"} o cronômetro: ${timer.title}`}
              onClick={() => stopStepTimer(timer.id)}
              className="flex size-11 shrink-0 items-center justify-center rounded-md text-brand"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
        );
      })}
    </section>
  );
}
