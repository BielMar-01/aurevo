"use client";

import {
  markRecipeRung,
  readRecipeTimers,
  startRecipeTimer,
  stopRecipeTimer,
  type RecipeTimer,
} from "@aurevo/core";
import { useMemo, useSyncExternalStore } from "react";
import { primeAlarm } from "./alarm";

/**
 * Os cronômetros dos passos das receitas (RN-211) ficam só neste aparelho (localStorage), então
 * continuam certos ao trocar de tela e ao recarregar: o que vale é a hora em que acabam.
 */
const KEY = "aurevo-receita-cronometros";
const listeners = new Set<() => void>();

function raw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function save(timers: RecipeTimer[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(timers));
  } catch {
    // Sem armazenamento, o cronômetro vale só até fechar a tela.
  }
  for (const listener of listeners) listener();
}

const current = () => readRecipeTimers(raw());

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Outra aba mudou os cronômetros.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Os cronômetros em andamento; atualiza quando algum muda, aqui ou em outra aba. */
export function useRecipeTimers(): RecipeTimer[] {
  const text = useSyncExternalStore(subscribe, raw, () => null);
  return useMemo(() => readRecipeTimers(text), [text]);
}

/** Começa (ou reinicia) o cronômetro de um passo. Chamar num toque: o navegador só libera o som assim. */
export function startStepTimer(input: { id: string; title: string; seconds: number }) {
  primeAlarm();
  save(startRecipeTimer(current(), input, Date.now()));
}

export const stopStepTimer = (id: string) => save(stopRecipeTimer(current(), id));

/** Marca como tocados; devolve só os que ainda não tinham tocado (duas abas não tocam em dobro). */
export function claimRing(ids: string[]): string[] {
  const fresh = current().filter((timer) => ids.includes(timer.id) && !timer.rung).map((timer) => timer.id);
  if (fresh.length > 0) save(markRecipeRung(current(), fresh));
  return fresh;
}
