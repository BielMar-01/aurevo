"use client";

import { areaForNow, isAreaFilter, parseSchedule, todayInSaoPaulo, type AreaFilter, type WorkSchedule } from "@aurevo/core";
import { useCallback, useSyncExternalStore } from "react";

const KEY = "aurevo-area";
const SCHEDULE_KEY = "aurevo-expediente";
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};

const saoPaulo = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Sao_Paulo",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function nowParts() {
  const parts = Object.fromEntries(saoPaulo.formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { weekday: WEEKDAYS.indexOf(String(parts.weekday)), time: `${parts.hour}:${parts.minute}` };
}

function readSchedule(): WorkSchedule {
  try {
    return parseSchedule(localStorage.getItem(SCHEDULE_KEY));
  } catch {
    return parseSchedule(null);
  }
}

/**
 * A escolha vale para Hoje, Tarefas, Hábitos e o resumo, e fica só neste aparelho. Com o expediente ligado,
 * cada dia começa na área do momento (Trabalho no expediente, Pessoal fora); o que a pessoa tocar vale até o fim do dia.
 */
function read(): AreaFilter {
  try {
    const [value, day] = (localStorage.getItem(KEY) ?? "").split("@");
    const chosen = isAreaFilter(value) ? value : null;
    const schedule = readSchedule();
    if (schedule.on && (!chosen || day !== todayInSaoPaulo())) {
      const { weekday, time } = nowParts();
      return areaForNow(schedule, weekday, time);
    }
    return chosen ?? "all";
  } catch {
    return "all";
  }
}

export function saveSchedule(schedule: WorkSchedule) {
  try {
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
    // Quem mudou o expediente vê o resultado na hora, em vez da escolha de antes.
    localStorage.removeItem(KEY);
  } catch {
    // Sem espaço: vale até recarregar.
  }
  notify();
}

export const loadSchedule = readSchedule;

export function useArea(): [AreaFilter, (area: AreaFilter) => void] {
  const area = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    read,
    () => "all" as const,
  );
  const set = useCallback((next: AreaFilter) => {
    try {
      localStorage.setItem(KEY, `${next}@${todayInSaoPaulo()}`);
    } catch {
      // Sem espaço: a escolha vale até recarregar.
    }
    notify();
  }, []);
  return [area, set];
}
