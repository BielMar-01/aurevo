"use client";

import { DEFAULT_SCHEDULE, type WorkSchedule } from "@aurevo/core";
import { useState } from "react";
import { saveSchedule, loadSchedule } from "@/lib/use-area";

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function WorkHoursForm() {
  const [schedule, setSchedule] = useState<WorkSchedule>(() => (typeof window === "undefined" ? DEFAULT_SCHEDULE : loadSchedule()));
  const [saved, setSaved] = useState(false);
  const change = (patch: Partial<WorkSchedule>) => {
    setSchedule({ ...schedule, ...patch });
    setSaved(false);
  };

  return (
    <form
      className="card flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (schedule.from >= schedule.to) return;
        saveSchedule(schedule);
        setSaved(true);
      }}
    >
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" className="size-5 accent-brand" checked={schedule.on} onChange={(e) => change({ on: e.target.checked })} />
        Abrir em Trabalho no meu expediente
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="text-sm font-semibold">Começa às</span>
          <input type="time" required value={schedule.from} onChange={(e) => change({ from: e.target.value })} className="mt-1 min-h-12 w-full rounded-md border border-line-strong bg-surface-100 px-3" />
        </label>
        <label>
          <span className="text-sm font-semibold">Termina às</span>
          <input type="time" required value={schedule.to} onChange={(e) => change({ to: e.target.value })} className="mt-1 min-h-12 w-full rounded-md border border-line-strong bg-surface-100 px-3" />
        </label>
      </div>
      {schedule.from >= schedule.to && <p role="alert" className="text-negative">O fim precisa ser depois do começo.</p>}
      <fieldset>
        <legend className="text-sm font-semibold">Em quais dias</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {DAYS.map((name, index) => {
            const on = schedule.days.includes(index);
            return (
              <button
                key={name}
                type="button"
                aria-pressed={on}
                onClick={() => change({ days: on ? schedule.days.filter((d) => d !== index) : [...schedule.days, index].sort() })}
                className={`min-h-11 min-w-12 rounded-full px-3 text-[0.8125rem] font-semibold ${on ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </fieldset>
      <button type="submit" className="button-primary self-start">Salvar</button>
      {saved && <p role="status" className="text-positive">Expediente salvo.</p>}
    </form>
  );
}
