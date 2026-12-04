"use client";

import { isAreaFilter, type AreaFilter } from "@aurevo/core";
import { useSyncExternalStore } from "react";

const KEY = "aurevo-area";
const listeners = new Set<() => void>();

function read(): AreaFilter {
  try {
    const value = localStorage.getItem(KEY);
    return isAreaFilter(value) ? value : "all";
  } catch {
    return "all";
  }
}

/** A escolha vale para Hoje, Tarefas e Hábitos e fica só neste aparelho. */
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
  return [
    area,
    (next) => {
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // Sem espaço: a escolha vale até recarregar.
      }
      for (const listener of listeners) listener();
    },
  ];
}
